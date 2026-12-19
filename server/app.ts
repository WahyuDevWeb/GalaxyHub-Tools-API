import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  emailVerified: boolean;
  apiKey: string;
  createdAt: string;
  totalRequests: number;
}

interface StoredAccount extends SessionUser {
  passwordHash?: string; // salt:scryptHex
}

interface OtpRecord {
  email: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  sendCountHour: number;
  windowStart: number;
  verifiedTicket?: string;
  ticketExpiresAt?: number;
}

interface VerifiedSession {
  userId: string;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  emailVerified: boolean;
  expiresAt: number;
}

// Runtime secrets (falls back to cryptographically strong ephemeral memory key)
const RUNTIME_SECRET = crypto.randomBytes(32).toString('hex');
function getSigningSecret(): string {
  return process.env.SESSION_SECRET || process.env.OTP_SECRET || RUNTIME_SECRET;
}

// In-memory stores (kept clean, bounded, fast; Firestore mirrors profile for Firebase users)
const accountsByEmail = new Map<string, StoredAccount>();
const apiKeysToEmail = new Map<string, string>();
const revokedApiKeys = new Set<string>();
const otpByEmail = new Map<string, OtpRecord>();
const ipSendRate = new Map<string, { count: number; windowStart: number }>();
const responseCache = new Map<string, { data: unknown; expiresAt: number }>();
const firebaseTokenCache = new Map<
  string,
  { user: { uid: string; email: string; name: string; emailVerified: boolean }; expiresAt: number }
>();

// Load Firebase web config public API key for stateless ID token verification (no IAM needed)
function getFirebaseWebApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed && typeof parsed.apiKey === 'string') {
        return parsed.apiKey;
      }
    }
  } catch {
    // Ignore read error
  }
  return process.env.VITE_FIREBASE_API_KEY || null;
}

// Shared Gemini client factory
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Email provider check
function getEmailProvider(): 'resend' | 'smtp' | 'none' {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 5) {
    return 'resend';
  }
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  ) {
    return 'smtp';
  }
  return 'none';
}

function generateApiKey(email?: string): string {
  if (!email) {
    return `glx_${crypto.randomBytes(18).toString('base64url')}`;
  }
  const normalized = email.trim().toLowerCase();
  const nonce = crypto.randomBytes(4).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ e: normalized, n: nonce })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`apikey:${payload}`)
    .digest('base64url')
    .slice(0, 22);
  return `glx_${payload}.${sig}`;
}

function verifySignedApiKey(apiKey: string): string | null {
  if (!apiKey.startsWith('glx_') || revokedApiKeys.has(apiKey)) return null;
  const raw = apiKey.slice(4);
  const dot = raw.indexOf('.');
  if (dot === -1) return null;
  const payload = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!payload || !sig) return null;
  try {
    const expected = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`apikey:${payload}`)
      .digest('base64url')
      .slice(0, 22);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { e?: string };
    if (!parsed?.e || !isValidEmail(parsed.e)) return null;
    return parsed.e.toLowerCase();
  } catch {
    return null;
  }
}

function hashOtp(email: string, code: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`otp:${email.toLowerCase()}:${code}`)
    .digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return timingSafeHexEqual(derived, expectedHex);
}

function signSessionToken(payload: VerifiedSession): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): VerifiedSession | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as VerifiedSession;
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const SESSION_COOKIE_NAME = 'gh_session';
const SESSION_MAX_AGE_SEC = 7 * 24 * 60 * 60;

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function setSessionCookie(res: Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE_SEC}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function isSafeCookieMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

// Strict SSRF guard for user-supplied URLs
function isSafePublicUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return null;
    }
    // Block IPv4 loopback, private, link-local, metadata, unspecified
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224
      ) {
        return null;
      }
    }
    // Block IPv6 loopback/private literals
    if (host.startsWith('[') || host.includes(':')) {
      if (host === '[::1]' || host === '::1' || host.startsWith('[fe80:') || host.startsWith('[fc') || host.startsWith('[fd')) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

// Send real HTML OTP email via Resend or SMTP
async function sendVerificationEmail(toEmail: string, code: string, name?: string): Promise<void> {
  const provider = getEmailProvider();
  const safeName = (name || 'Developer').replace(/[<>]/g, '').slice(0, 60);
  const subject = `${code} — Kode Verifikasi GalaxyHub Tools`;
  const textBody = `Halo ${safeName},\n\nKode verifikasi email Anda untuk GalaxyHub Tools & API adalah: ${code}\n\nKode ini berlaku selama 10 menit dan jangan dibagikan ke siapa pun.\n\nSalam hangat,\nWahyu Ramadhan — GalaxyHub`;
  const htmlBody = `
    <div style="background:#050712;color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:36px 20px;">
      <div style="max-width:480px;margin:0 auto;background:#0d132b;border:1px solid rgba(139,92,246,0.32);border-radius:16px;padding:32px;">
        <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;margin-bottom:8px;">GalaxyHub Tools &amp; API</div>
        <p style="font-size:14px;color:#94a3b8;margin:0 0 24px 0;">Halo ${safeName}, masukkan kode 6 digit berikut untuk memverifikasi alamat email Anda.</p>
        <div style="background:#060918;border:1px solid rgba(34,211,238,0.45);border-radius:12px;padding:20px;text-align:center;margin-bottom:24px;">
          <span style="font-family:'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:0.28em;color:#22d3ee;">${code}</span>
        </div>
        <p style="font-size:13px;color:#94a3b8;line-height:1.5;margin:0 0 20px 0;">
          Kode berlaku selama <strong style="color:#e2e8f0;">10 menit</strong>. Abaikan email ini jika Anda tidak merasa mendaftar.
        </p>
        <div style="border-top:1px solid rgba(148,163,184,0.16);padding-top:16px;font-size:12px;color:#64748b;">
          Dikembangkan oleh Wahyu Ramadhan · wahyuramadhandev@gmail.com
        </div>
      </div>
    </div>
  `;

  if (provider === 'resend') {
    const from = process.env.EMAIL_FROM || 'GalaxyHub <onboarding@resend.dev>';
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => 'Resend error');
      throw new Error(`Gagal mengirim email via Resend: ${errText.slice(0, 180)}`);
    }
    return;
  }

  if (provider === 'smtp') {
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"GalaxyHub" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return;
  }

  throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
}

function publicAccount(acc: StoredAccount): SessionUser {
  return {
    id: acc.id,
    email: acc.email,
    name: acc.name,
    provider: acc.provider,
    emailVerified: acc.emailVerified,
    apiKey: acc.apiKey,
    createdAt: acc.createdAt,
    totalRequests: acc.totalRequests,
  };
}

function getOrCreateAccount(email: string, name: string, provider: 'email-otp' | 'google'): StoredAccount {
  const key = email.toLowerCase();
  const existing = accountsByEmail.get(key);
  if (existing) {
    existing.emailVerified = true;
    if (name && (!existing.name || existing.name === key.split('@')[0])) {
      existing.name = name.slice(0, 64);
    }
    return existing;
  }
  const apiKey = generateApiKey(key);
  const created: StoredAccount = {
    id: `usr_${crypto.randomBytes(10).toString('hex')}`,
    email: key,
    name: (name || key.split('@')[0]).slice(0, 64),
    provider,
    emailVerified: true,
    apiKey,
    createdAt: new Date().toISOString(),
    totalRequests: 0,
  };
  accountsByEmail.set(key, created);
  apiKeysToEmail.set(apiKey, key);
  return created;
}

// Verify Firebase ID token via public Identity Toolkit REST lookup with bounded 5-min SHA-256 cache
async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email: string; name: string; emailVerified: boolean } | null> {
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey || !idToken) return null;
  const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex');
  const now = Date.now();
  const cached = firebaseTokenCache.get(tokenHash);
  if (cached && cached.expiresAt > now) {
    return cached.user;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(7000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; displayName?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || !u.email) return null;
    const verified = {
      uid: u.localId,
      email: u.email.toLowerCase(),
      name: u.displayName || u.email.split('@')[0],
      emailVerified: Boolean(u.emailVerified),
    };
    if (verified.emailVerified) {
      if (firebaseTokenCache.size > 500) {
        const firstKey = firebaseTokenCache.keys().next().value;
        if (firstKey) firebaseTokenCache.delete(firstKey);
      }
      firebaseTokenCache.set(tokenHash, { user: verified, expiresAt: now + 5 * 60 * 1000 });
    }
    return verified;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authedUser?: SessionUser;
}

// Middleware: requires verified session Bearer token, verified Firebase ID token, OR valid personal API key
async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    // 1. Check personal API key (header x-api-key or query apikey for WhatsApp/Telegram bot cURL calls)
    const queryApiKey = typeof req.query.apikey === 'string' ? req.query.apikey.trim() : '';
    const headerApiKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
    const providedApiKey = headerApiKey || queryApiKey;
    if (providedApiKey && providedApiKey.startsWith('glx_') && !revokedApiKeys.has(providedApiKey)) {
      const mappedEmail = apiKeysToEmail.get(providedApiKey) || verifySignedApiKey(providedApiKey);
      if (mappedEmail) {
        const acc = getOrCreateAccount(mappedEmail, mappedEmail.split('@')[0], 'email-otp');
        if (acc.emailVerified) {
          if (!apiKeysToEmail.has(providedApiKey)) {
            apiKeysToEmail.set(providedApiKey, mappedEmail);
            acc.apiKey = providedApiKey;
          }
          acc.totalRequests += 1;
          req.authedUser = publicAccount(acc);
          next();
          return;
        }
      }
    }

    // 2. Check HttpOnly signed session cookie FIRST for zero-latency local verification
    const cookieToken = readCookie(req, SESSION_COOKIE_NAME);
    if (cookieToken) {
      const cookieSession = verifySessionToken(cookieToken);
      if (cookieSession && cookieSession.emailVerified && isSafeCookieMutation(req)) {
        const acc = getOrCreateAccount(cookieSession.email, cookieSession.name, cookieSession.provider);
        acc.totalRequests += 1;
        req.authedUser = publicAccount(acc);
        next();
        return;
      }
    }

    // 3. Check Authorization: Bearer <token>
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (bearerToken) {
      // 3a. Server-signed OTP session token
      const otpSession = verifySessionToken(bearerToken);
      if (otpSession && otpSession.emailVerified) {
        const acc = getOrCreateAccount(otpSession.email, otpSession.name, otpSession.provider);
        acc.totalRequests += 1;
        req.authedUser = publicAccount(acc);
        next();
        return;
      }

      // 3b. Firebase Auth ID token (cached locally for 5 min)
      const fbUser = await verifyFirebaseIdToken(bearerToken);
      if (fbUser && fbUser.emailVerified) {
        const acc = getOrCreateAccount(fbUser.email, fbUser.name, 'google');
        acc.totalRequests += 1;
        req.authedUser = publicAccount(acc);
        next();
        return;
      }
    }

    if (!bearerToken && !cookieToken) {
      res.status(401).json({ error: 'Autentikasi diperlukan. Silakan daftar atau login dengan email terverifikasi.' });
      return;
    }

    res.status(401).json({ error: 'Sesi berakhir atau email belum terverifikasi. Silakan login kembali.' });
  } catch {
    res.status(401).json({ error: 'Gagal memverifikasi sesi pengguna.' });
  }
}

async function cachedFetchJson(url: string, ttlMs = 60_000, headers?: Record<string, string>): Promise<unknown> {
  const now = Date.now();
  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }
  const resp = await fetch(url, {
    headers: {
      'User-Agent': 'GalaxyHub-Tools/1.0 (+https://t.me/WahyuDevWeb)',
      Accept: 'application/json',
      ...headers,
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '');
    throw new Error(`HTTP ${resp.status}: ${errBody.slice(0, 120) || resp.statusText}`);
  }
  const data = await resp.json();
  // Keep cache bounded
  if (responseCache.size > 300) {
    const firstKey = responseCache.keys().next().value;
    if (firstKey) responseCache.delete(firstKey);
  }
  responseCache.set(url, { data, expiresAt: now + ttlMs });
  return data;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Minimal safe security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public status (reveals only boolean configuration flags, never secrets)
  app.get('/api/auth/status', (_req, res) => {
    const emailProvider = getEmailProvider();
    res.json({
      ok: true,
      emailProviderConfigured: emailProvider !== 'none',
      emailProvider,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      firebaseEnabled: Boolean(getFirebaseWebApiKey()),
    });
  });

  // Step 1: Send real 6-digit email OTP verification code
  app.post('/api/auth/send-otp', async (req: Request, res: Response) => {
    try {
      const { email, name, website } = req.body || {};
      // Honeypot anti-bot field
      if (typeof website === 'string' && website.trim().length > 0) {
        res.status(400).json({ error: 'Permintaan ditolak.' });
        return;
      }

      if (typeof email !== 'string' || !isValidEmail(email.trim())) {
        res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const provider = getEmailProvider();
      if (provider === 'none') {
        res.status(503).json({
          code: 'EMAIL_NOT_CONFIGURED',
          error:
            'Server email OTP belum dikonfigurasi. Tambahkan RESEND_API_KEY atau SMTP_HOST/SMTP_USER/SMTP_PASS di Secrets / Vercel Environment Variables untuk mengirim kode verifikasi asli ke email, atau gunakan tombol Masuk dengan Google yang sudah terverifikasi.',
        });
        return;
      }

      const clientIp = req.ip || 'unknown';
      const now = Date.now();
      const hourMs = 60 * 60 * 1000;

      // IP rate limit: max 20 OTP sends/hour
      const ipRec = ipSendRate.get(clientIp);
      if (ipRec && now - ipRec.windowStart < hourMs && ipRec.count >= 20) {
        res.status(429).json({ error: 'Terlalu banyak permintaan dari jaringan ini. Coba lagi nanti.' });
        return;
      }

      // Per-email cooldown (60s) & hourly cap (6)
      const prev = otpByEmail.get(normalizedEmail);
      if (prev) {
        const waitSec = Math.ceil((60_000 - (now - prev.lastSentAt)) / 1000);
        if (waitSec > 0) {
          res.status(429).json({ error: `Tunggu ${waitSec} detik sebelum mengirim ulang kode.` });
          return;
        }
        if (now - prev.windowStart < hourMs && prev.sendCountHour >= 6) {
          res.status(429).json({ error: 'Batas pengiriman kode per jam tercapai. Coba lagi nanti.' });
          return;
        }
      }

      const code = String(crypto.randomInt(100000, 1000000));
      await sendVerificationEmail(normalizedEmail, code, typeof name === 'string' ? name : undefined);

      otpByEmail.set(normalizedEmail, {
        email: normalizedEmail,
        codeHash: hashOtp(normalizedEmail, code),
        expiresAt: now + 10 * 60 * 1000,
        attempts: 0,
        lastSentAt: now,
        sendCountHour: prev && now - prev.windowStart < hourMs ? prev.sendCountHour + 1 : 1,
        windowStart: prev && now - prev.windowStart < hourMs ? prev.windowStart : now,
      });

      ipSendRate.set(clientIp, {
        count: ipRec && now - ipRec.windowStart < hourMs ? ipRec.count + 1 : 1,
        windowStart: ipRec && now - ipRec.windowStart < hourMs ? ipRec.windowStart : now,
      });

      res.json({
        ok: true,
        message: `Kode verifikasi 6 digit telah dikirim ke ${normalizedEmail}. Periksa kotak masuk atau folder spam.`,
        expiresInSeconds: 600,
        cooldownSeconds: 60,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengirim email verifikasi.',
      });
    }
  });

  // Step 2: Verify 6-digit email OTP code and create verified session (+ optional password setup)
  app.post('/api/auth/verify-otp', async (req: Request, res: Response) => {
    try {
      const { email, code, name, password, website } = req.body || {};
      if (typeof website === 'string' && website.trim().length > 0) {
        res.status(400).json({ error: 'Permintaan ditolak.' });
        return;
      }
      if (typeof email !== 'string' || !isValidEmail(email.trim())) {
        res.status(400).json({ error: 'Email tidak valid.' });
        return;
      }
      if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
        res.status(400).json({ error: 'Kode verifikasi harus berupa 6 digit angka.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      const record = otpByEmail.get(normalizedEmail);
      if (!record) {
        res.status(400).json({ error: 'Kode belum diminta atau sudah kedaluwarsa. Kirim ulang kode baru.' });
        return;
      }
      if (Date.now() > record.expiresAt) {
        otpByEmail.delete(normalizedEmail);
        res.status(400).json({ error: 'Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode baru.' });
        return;
      }
      if (record.attempts >= 5) {
        otpByEmail.delete(normalizedEmail);
        res.status(429).json({ error: 'Terlalu banyak percobaan salah. Silakan kirim ulang kode baru.' });
        return;
      }

      const candidateHash = hashOtp(normalizedEmail, code.trim());
      if (!timingSafeHexEqual(candidateHash, record.codeHash)) {
        record.attempts += 1;
        res.status(400).json({
          error: `Kode verifikasi salah. Sisa percobaan: ${Math.max(0, 5 - record.attempts)}.`,
        });
        return;
      }

      // Code matched! Remove OTP immediately so it cannot be replayed
      otpByEmail.delete(normalizedEmail);

      const account = getOrCreateAccount(
        normalizedEmail,
        typeof name === 'string' && name.trim() ? name.trim() : normalizedEmail.split('@')[0],
        'email-otp'
      );

      if (typeof password === 'string' && password.length >= 6) {
        account.passwordHash = hashPassword(password);
      }

      const sessionPayload: VerifiedSession = {
        userId: account.id,
        email: account.email,
        name: account.name,
        provider: 'email-otp',
        emailVerified: true,
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
      };
      const token = signSessionToken(sessionPayload);
      setSessionCookie(res, token);

      res.json({
        ok: true,
        token,
        user: publicAccount(account),
      });
    } catch {
      res.status(500).json({ error: 'Terjadi kesalahan saat memverifikasi kode.' });
    }
  });

  // Login with verified email + password (for returning email-OTP users)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !isValidEmail(email.trim()) || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Email atau password tidak valid.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const account = accountsByEmail.get(normalizedEmail);
    if (!account || !account.passwordHash || !verifyPassword(password, account.passwordHash)) {
      res.status(401).json({ error: 'Email atau password salah. Pastikan akun sudah diverifikasi lewat kode email.' });
      return;
    }
    const token = signSessionToken({
      userId: account.id,
      email: account.email,
      name: account.name,
      provider: account.provider,
      emailVerified: true,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    setSessionCookie(res, token);
    res.json({ ok: true, token, user: publicAccount(account) });
  });

  // Logout: clears persistent HttpOnly session cookie
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
      return;
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Get current authenticated user info & personal API key (also mints HttpOnly cookie for Google users)
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.authedUser && req.authedUser.emailVerified) {
      const token = signSessionToken({
        userId: req.authedUser.id,
        email: req.authedUser.email,
        name: req.authedUser.name,
        provider: req.authedUser.provider,
        emailVerified: true,
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      });
      setSessionCookie(res, token);
    }
    res.json({ ok: true, user: req.authedUser });
  });

  // Regenerate personal API key (HMAC-signed so bot keys survive restarts)
  app.post('/api/auth/regenerate-key', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const acc = accountsByEmail.get(req.authedUser.email);
    if (!acc) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    revokedApiKeys.add(acc.apiKey);
    apiKeysToEmail.delete(acc.apiKey);
    acc.apiKey = generateApiKey(acc.email);
    apiKeysToEmail.set(acc.apiKey, acc.email);
    res.json({ ok: true, user: publicAccount(acc) });
  });

  // Server-side Gemini AI Tools Endpoint (Interactions API)
  app.post('/api/ai/run', requireAuth, async (req: AuthedRequest, res: Response) => {
    const start = Date.now();
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY belum tersedia di server. Tambahkan pada Settings > Secrets atau Vercel Environment Variables.',
        });
        return;
      }

      const { mode, prompt, language, tone } = req.body || {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt tidak boleh kosong.' });
        return;
      }
      if (prompt.length > 6000) {
        res.status(400).json({ error: 'Prompt maksimal 6.000 karakter.' });
        return;
      }

      const instructions: Record<string, string> = {
        chat: 'Kamu adalah asisten AI GalaxyHub buatan Wahyu Ramadhan. Jawab dalam Bahasa Indonesia yang ramah, jelas, ringkas, dan akurat.',
        code: `Kamu adalah Senior Software Engineer. Buat atau perbaiki kode ${typeof language === 'string' ? language : 'TypeScript'} yang bersih, aman, siap pakai, dan jelaskan singkat poin pentingnya dalam Bahasa Indonesia.`,
        caption: `Kamu adalah Creative Social Media Strategist. Buat 3 opsi caption menarik beserta hashtag relevan dalam Bahasa Indonesia dengan gaya ${typeof tone === 'string' ? tone : 'santai modern'}.`,
        translate: `Terjemahkan teks berikut ke bahasa ${typeof language === 'string' ? language : 'Inggris'} dengan gaya ${typeof tone === 'string' ? tone : 'natural'}. Kembalikan hasil terjemahan yang rapi dan alternatif phrasing singkat jika perlu.`,
        summarize: 'Ringkas teks berikut menjadi inti utama dalam bentuk poin-poin singkat yang mudah dipindai menggunakan Bahasa Indonesia.',
        muslim: 'Kamu adalah asisten edukasi Islami yang sopan dan moderat. Jelaskan pertanyaan dengan referensi umum Al-Quran/Hadits secara bijak dalam Bahasa Indonesia dan sarankan merujuk ustadz/ulama untuk fatwa hukum spesifik.',
        prompt: 'Kamu adalah Prompt Engineer berpengalaman. Sempurnakan prompt pengguna menjadi prompt detail yang sangat efektif untuk AI text/image/video, jelaskan alasan peningkatan singkat.',
        regex: 'Jelaskan atau buatkan ekspresi Regex beserta penjelasan tiap token dan 3 contoh string yang cocok serta tidak cocok dalam Bahasa Indonesia.',
      };

      const selectedMode = typeof mode === 'string' && mode in instructions ? mode : 'chat';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt.trim(),
        system_instruction: instructions[selectedMode],
        store: false,
      });

      const outputText = interaction.output_text ?? 'Tidak ada respons teks dari model.';
      res.json({
        ok: true,
        mode: selectedMode,
        model: 'gemini-helium',
        result: outputText,
        latencyMs: Date.now() - start,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.',
      });
    }
  });

  // Unified Public Free API Proxy (Protected by auth or personal API key)
  app.get('/api/tools/proxy/:tool', requireAuth, async (req: AuthedRequest, res: Response) => {
    const start = Date.now();
    const tool = String(req.params.tool || '').toLowerCase();
    const q = (key: string) => (typeof req.query[key] === 'string' ? String(req.query[key]).trim() : '');

    try {
      let data: unknown;

      switch (tool) {
        case 'tiktok': {
          const url = q('url');
          const safe = isSafePublicUrl(url);
          if (!safe || (!safe.hostname.includes('tiktok.com') && !safe.hostname.includes('vm.tiktok.com'))) {
            res.status(400).json({ error: 'Masukkan tautan video TikTok yang valid.' });
            return;
          }
          try {
            data = await cachedFetchJson(
              `https://www.tikwm.com/api/?url=${encodeURIComponent(safe.toString())}&hd=1`,
              30_000
            );
          } catch {
            // Fallback to official TikTok oEmbed API
            const oembed = await cachedFetchJson(
              `https://www.tiktok.com/oembed?url=${encodeURIComponent(safe.toString())}`,
              60_000
            );
            const om = (oembed && typeof oembed === 'object' ? oembed : {}) as Record<string, unknown>;
            data = {
              code: 0,
              msg: 'success (metadata fallback)',
              data: {
                title: om.title,
                author: { nickname: om.author_name, unique_id: om.author_unique_id },
                cover: om.thumbnail_url,
                source: safe.toString(),
              },
            };
          }
          break;
        }

        case 'youtube-info': {
          const url = q('url');
          const safe = isSafePublicUrl(url);
          if (!safe || (!safe.hostname.includes('youtube.com') && !safe.hostname.includes('youtu.be'))) {
            res.status(400).json({ error: 'Masukkan tautan YouTube yang valid.' });
            return;
          }
          let videoId = safe.searchParams.get('v') || '';
          if (!videoId && safe.hostname.includes('youtu.be')) {
            videoId = safe.pathname.replace('/', '').split('/')[0];
          }
          if (!videoId && safe.pathname.includes('/shorts/')) {
            videoId = safe.pathname.split('/shorts/')[1]?.split('/')[0] || '';
          }
          const oembed = await cachedFetchJson(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(safe.toString())}&format=json`,
            120_000
          );
          data = {
            ...(typeof oembed === 'object' && oembed ? oembed : {}),
            videoId: /^[a-zA-Z0-9_-]{6,15}$/.test(videoId) ? videoId : null,
            thumbnails: /^[a-zA-Z0-9_-]{6,15}$/.test(videoId)
              ? {
                  maxres: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                  sd: `https://img.youtube.com/vi/${videoId}/sddefault.jpg`,
                  hq: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
                  mq: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
                }
              : null,
          };
          break;
        }

        case 'og-preview': {
          const url = q('url');
          const safe = isSafePublicUrl(url);
          if (!safe) {
            res.status(400).json({ error: 'URL publik tidak valid atau tidak diizinkan.' });
            return;
          }
          const resp = await fetch(safe.toString(), {
            headers: { 'User-Agent': 'Mozilla/5.0 GalaxyHub-MetaBot/1.0' },
            signal: AbortSignal.timeout(8000),
          });
          const html = (await resp.text()).slice(0, 150_000);
          const pick = (regex: RegExp) => html.match(regex)?.[1]?.replace(/\s+/g, ' ').trim() || null;
          data = {
            url: safe.toString(),
            status: resp.status,
            contentType: resp.headers.get('content-type'),
            title:
              pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
              pick(/<title[^>]*>([^<]+)<\/title>/i),
            description:
              pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
              pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i),
            image: pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i),
            siteName: pick(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i),
          };
          break;
        }

        case 'http-check': {
          const url = q('url');
          const safe = isSafePublicUrl(url);
          if (!safe) {
            res.status(400).json({ error: 'URL publik tidak valid atau tidak diizinkan.' });
            return;
          }
          const t0 = Date.now();
          const resp = await fetch(safe.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: { 'User-Agent': 'GalaxyHub-Inspector/1.0' },
            signal: AbortSignal.timeout(8000),
          });
          const headersObj: Record<string, string> = {};
          resp.headers.forEach((v, k) => {
            headersObj[k] = v;
          });
          data = {
            url: safe.toString(),
            status: resp.status,
            statusText: resp.statusText,
            responseTimeMs: Date.now() - t0,
            headers: headersObj,
          };
          break;
        }

        case 'github-user': {
          const user = q('username').replace(/[^a-zA-Z0-9-]/g, '');
          if (!user) {
            res.status(400).json({ error: 'Masukkan username GitHub.' });
            return;
          }
          const [profile, repos] = await Promise.all([
            cachedFetchJson(`https://api.github.com/users/${encodeURIComponent(user)}`, 120_000),
            cachedFetchJson(`https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=updated&per_page=8`, 120_000),
          ]);
          data = { profile, repos };
          break;
        }

        case 'github-repo': {
          const repo = q('repo').replace(/[^a-zA-Z0-9._/-]/g, '');
          if (!repo.includes('/')) {
            res.status(400).json({ error: 'Format harus owner/repo (contoh: vercel/next.js).' });
            return;
          }
          data = await cachedFetchJson(`https://api.github.com/repos/${repo}`, 120_000);
          break;
        }

        case 'npm': {
          const pkg = q('package').replace(/[^a-zA-Z0-9@._/-]/g, '');
          if (!pkg) {
            res.status(400).json({ error: 'Masukkan nama paket npm.' });
            return;
          }
          const raw = (await cachedFetchJson(`https://registry.npmjs.org/${encodeURIComponent(pkg)}`, 120_000)) as Record<string, unknown>;
          const distTags = (raw['dist-tags'] as Record<string, string>) || {};
          const latestVer = distTags.latest;
          const versions = (raw.versions as Record<string, Record<string, unknown>>) || {};
          const latestMeta = latestVer ? versions[latestVer] : undefined;
          data = {
            name: raw.name,
            description: raw.description,
            latest: latestVer,
            license: raw.license,
            homepage: raw.homepage,
            author: raw.author,
            maintainers: raw.maintainers,
            keywords: raw.keywords,
            dependencies: latestMeta?.dependencies,
            time: raw.time,
          };
          break;
        }

        case 'ip': {
          const ip = q('ip').replace(/[^a-fA-F0-9.:]/g, '');
          data = await cachedFetchJson(`https://ipwho.is/${encodeURIComponent(ip)}`, 180_000);
          break;
        }

        case 'dns': {
          const domain = q('domain').replace(/[^a-zA-Z0-9.-]/g, '');
          const type = q('type') || 'A';
          if (!domain) {
            res.status(400).json({ error: 'Masukkan nama domain.' });
            return;
          }
          data = await cachedFetchJson(
            `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${encodeURIComponent(type)}`,
            60_000
          );
          break;
        }

        case 'country': {
          const name = q('name') || 'indonesia';
          data = await cachedFetchJson(
            `https://restcountries.com/v3.1/name/${encodeURIComponent(name)}`,
            300_000
          );
          break;
        }

        case 'prayer': {
          const city = q('city') || 'Jakarta';
          const country = q('country') || 'Indonesia';
          data = await cachedFetchJson(
            `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=20`,
            300_000
          );
          break;
        }

        case 'quran-surah': {
          const num = Math.max(1, Math.min(114, Number(q('surah')) || 1));
          try {
            data = await cachedFetchJson(
              `https://api.alquran.cloud/v1/surah/${num}/editions/quran-uthmani,id.indonesian`,
              600_000
            );
          } catch {
            // Fallback to eQuran.id v2 API (Indonesian Kemenag)
            const eq = (await cachedFetchJson(`https://equran.id/api/v2/surat/${num}`, 600_000)) as {
              data?: {
                nomor?: number;
                nama?: string;
                namaLatin?: string;
                jumlahAyat?: number;
                ayat?: Array<{ nomorAyat: number; teksArab: string; teksIndonesia: string }>;
              };
            };
            const s = eq.data;
            data = {
              code: 200,
              status: 'OK (equran.id)',
              data: [
                {
                  number: s?.nomor || num,
                  name: s?.nama || '',
                  englishName: s?.namaLatin || `Surah ${num}`,
                  numberOfAyahs: s?.jumlahAyat || s?.ayat?.length || 0,
                  ayahs: (s?.ayat || []).map((a) => ({
                    number: a.nomorAyat,
                    numberInSurah: a.nomorAyat,
                    text: a.teksArab,
                  })),
                },
                {
                  ayahs: (s?.ayat || []).map((a) => ({
                    number: a.nomorAyat,
                    numberInSurah: a.nomorAyat,
                    text: a.teksIndonesia,
                  })),
                },
              ],
            };
          }
          break;
        }

        case 'quran-random': {
          const randomAyah = crypto.randomInt(1, 6237);
          data = await cachedFetchJson(
            `https://api.alquran.cloud/v1/ayah/${randomAyah}/editions/quran-uthmani,id.indonesian`,
            0
          );
          break;
        }

        case 'hijri': {
          const date = q('date'); // DD-MM-YYYY
          const nowDate = new Date();
          const formatted =
            /^\d{2}-\d{2}-\d{4}$/.test(date)
              ? date
              : `${String(nowDate.getDate()).padStart(2, '0')}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${nowDate.getFullYear()}`;
          data = await cachedFetchJson(
            `https://api.aladhan.com/v1/gToH?date=${encodeURIComponent(formatted)}`,
            300_000
          );
          break;
        }

        case 'anime-search': {
          const queryStr = q('q') || 'frieren';
          try {
            const kitsu = (await cachedFetchJson(
              `https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(queryStr)}&page[limit]=10`,
              180_000,
              { Accept: 'application/vnd.api+json' }
            )) as { data?: Array<{ id: string; attributes?: Record<string, any> }> };
            data = {
              source: 'kitsu.io',
              data: (kitsu.data || []).map((item) => {
                const a = item.attributes || {};
                const score10 = a.averageRating ? Number((Number(a.averageRating) / 10).toFixed(2)) : null;
                return {
                  mal_id: item.id,
                  title: a.canonicalTitle || a.titles?.en || a.titles?.en_jp || 'Untitled',
                  score: score10,
                  type: a.subtype || 'TV',
                  episodes: a.episodeCount,
                  status: a.status,
                  synopsis: a.synopsis || '',
                  url: `https://kitsu.io/anime/${a.slug || item.id}`,
                  images: {
                    jpg: {
                      image_url: a.posterImage?.medium || a.posterImage?.small || a.posterImage?.original || '',
                    },
                  },
                };
              }),
            };
          } catch {
            data = await cachedFetchJson(
              `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(queryStr)}&limit=10`,
              120_000
            );
          }
          break;
        }

        case 'anime-top': {
          try {
            const kitsu = (await cachedFetchJson(
              'https://kitsu.io/api/edge/anime?sort=popularityRank&page[limit]=12',
              300_000,
              { Accept: 'application/vnd.api+json' }
            )) as { data?: Array<{ id: string; attributes?: Record<string, any> }> };
            data = {
              source: 'kitsu.io',
              data: (kitsu.data || []).map((item) => {
                const a = item.attributes || {};
                const score10 = a.averageRating ? Number((Number(a.averageRating) / 10).toFixed(2)) : null;
                return {
                  mal_id: item.id,
                  title: a.canonicalTitle || a.titles?.en || a.titles?.en_jp || 'Untitled',
                  score: score10,
                  type: a.subtype || 'TV',
                  episodes: a.episodeCount,
                  status: a.status,
                  synopsis: a.synopsis || '',
                  url: `https://kitsu.io/anime/${a.slug || item.id}`,
                  images: {
                    jpg: {
                      image_url: a.posterImage?.medium || a.posterImage?.small || a.posterImage?.original || '',
                    },
                  },
                };
              }),
            };
          } catch {
            data = await cachedFetchJson('https://api.jikan.moe/v4/top/anime?limit=12', 300_000);
          }
          break;
        }

        case 'manga-search': {
          const queryStr = q('q') || 'one piece';
          try {
            const kitsu = (await cachedFetchJson(
              `https://kitsu.io/api/edge/manga?filter[text]=${encodeURIComponent(queryStr)}&page[limit]=10`,
              180_000,
              { Accept: 'application/vnd.api+json' }
            )) as { data?: Array<{ id: string; attributes?: Record<string, any> }> };
            data = {
              source: 'kitsu.io',
              data: (kitsu.data || []).map((item) => {
                const a = item.attributes || {};
                const score10 = a.averageRating ? Number((Number(a.averageRating) / 10).toFixed(2)) : null;
                return {
                  mal_id: item.id,
                  title: a.canonicalTitle || a.titles?.en || a.titles?.en_jp || 'Untitled',
                  score: score10,
                  type: a.subtype || 'Manga',
                  chapters: a.chapterCount,
                  status: a.status,
                  synopsis: a.synopsis || '',
                  url: `https://kitsu.io/manga/${a.slug || item.id}`,
                  images: {
                    jpg: {
                      image_url: a.posterImage?.medium || a.posterImage?.small || a.posterImage?.original || '',
                    },
                  },
                };
              }),
            };
          } catch {
            data = await cachedFetchJson(
              `https://api.jikan.moe/v4/manga?q=${encodeURIComponent(queryStr)}&limit=10`,
              120_000
            );
          }
          break;
        }

        case 'character-search': {
          const queryStr = q('q') || 'luffy';
          try {
            const kitsu = (await cachedFetchJson(
              `https://kitsu.io/api/edge/characters?filter[name]=${encodeURIComponent(queryStr)}&page[limit]=8`,
              180_000,
              { Accept: 'application/vnd.api+json' }
            )) as { data?: Array<{ id: string; attributes?: Record<string, any> }> };
            data = {
              source: 'kitsu.io',
              data: (kitsu.data || []).map((item) => {
                const a = item.attributes || {};
                return {
                  mal_id: item.id,
                  name: a.canonicalName || a.name || 'Character',
                  name_kanji: a.names?.ja_jp || '',
                  about: a.description || '',
                  url: `https://kitsu.io/characters/${a.slug || item.id}`,
                  images: {
                    jpg: {
                      image_url: a.image?.original || a.image?.medium || '',
                    },
                  },
                };
              }),
            };
          } catch {
            data = await cachedFetchJson(
              `https://api.jikan.moe/v4/characters?q=${encodeURIComponent(queryStr)}&limit=8`,
              120_000
            );
          }
          break;
        }

        case 'waifu': {
          const category = q('category') || 'waifu';
          const allowed = ['waifu', 'neko', 'shinobu', 'megumin', 'smile', 'wave', 'wink', 'dance', 'kitsune', 'husbando'];
          const safeCat = allowed.includes(category) ? category : 'waifu';
          const nekosCat = ['shinobu', 'megumin'].includes(safeCat) ? 'waifu' : safeCat;
          try {
            const nb = (await cachedFetchJson(
              `https://nekos.best/api/v2/${nekosCat}`,
              0
            )) as { results?: Array<{ url?: string; artist_name?: string; source_url?: string }> };
            const first = nb.results?.[0];
            if (!first?.url) throw new Error('Empty nekos.best response');
            data = {
              url: first.url,
              artist_name: first.artist_name,
              source_url: first.source_url,
              provider: 'nekos.best',
            };
          } catch {
            try {
              const na = (await cachedFetchJson(
                'https://api.nekosapi.com/v4/images/random?rating=safe&limit=1',
                0
              )) as Array<{ url?: string; source_url?: string }>;
              if (!na?.[0]?.url) throw new Error('Empty nekosapi response');
              data = { url: na[0].url, source_url: na[0].source_url, provider: 'nekosapi.com' };
            } catch {
              data = await cachedFetchJson(`https://api.waifu.pics/sfw/${safeCat}`, 0);
            }
          }
          break;
        }

        case 'itunes': {
          const term = q('q') || 'tulus';
          data = await cachedFetchJson(
            `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&limit=10`,
            120_000
          );
          break;
        }

        case 'cat': {
          try {
            data = await cachedFetchJson('https://api.thecatapi.com/v1/images/search?limit=1', 0);
          } catch {
            const dog = (await cachedFetchJson('https://dog.ceo/api/breeds/image/random', 0)) as { message?: string };
            data = [{ id: 'fallback', url: dog.message || '' }];
          }
          break;
        }

        case 'dog': {
          data = await cachedFetchJson('https://dog.ceo/api/breeds/image/random', 0);
          break;
        }

        case 'advice': {
          data = await cachedFetchJson('https://api.adviceslip.com/advice', 0);
          break;
        }

        case 'joke': {
          try {
            const jk = (await cachedFetchJson(
              'https://v2.jokeapi.dev/joke/Any?safe-mode',
              0
            )) as { category?: string; type?: string; setup?: string; delivery?: string; joke?: string };
            data = {
              type: jk.type || 'single',
              category: jk.category || 'General',
              setup: jk.setup || jk.joke || '',
              punchline: jk.delivery || '',
              provider: 'jokeapi.dev',
            };
          } catch {
            try {
              const dad = (await cachedFetchJson('https://icanhazdadjoke.com/', 0)) as { id?: string; joke?: string };
              data = {
                type: 'single',
                category: 'DadJoke',
                setup: dad.joke || '',
                punchline: '',
                provider: 'icanhazdadjoke.com',
              };
            } catch {
              data = await cachedFetchJson('https://official-joke-api.appspot.com/random_joke', 0);
            }
          }
          break;
        }

        case 'wiki': {
          const term = q('q') || 'Indonesia';
          const lang = q('lang') === 'en' ? 'en' : 'id';
          data = await cachedFetchJson(
            `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(term.replace(/\s+/g, '_'))}`,
            180_000
          );
          break;
        }

        case 'weather': {
          const city = q('city') || 'Jakarta';
          const geo = (await cachedFetchJson(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=id&format=json`,
            300_000
          )) as { results?: Array<{ latitude: number; longitude: number; name: string; country: string; timezone: string }> };
          const loc = geo.results?.[0];
          if (!loc) {
            res.status(404).json({ error: `Kota "${city}" tidak ditemukan.` });
            return;
          }
          const forecast = await cachedFetchJson(
            `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`,
            120_000
          );
          data = { location: loc, forecast };
          break;
        }

        case 'currency': {
          const base = (q('base') || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
          data = await cachedFetchJson(`https://open.er-api.com/v6/latest/${base}`, 300_000);
          break;
        }

        case 'dictionary': {
          const word = q('word') || 'galaxy';
          data = await cachedFetchJson(
            `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
            300_000
          );
          break;
        }

        case 'recipe': {
          const queryStr = q('q') || 'nasi';
          data = await cachedFetchJson(
            `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(queryStr)}`,
            180_000
          );
          break;
        }

        case 'iss': {
          data = await cachedFetchJson('https://api.wheretheiss.at/v1/satellites/25544', 5_000);
          break;
        }

        default:
          res.status(404).json({ error: `Endpoint tool "${tool}" tidak ditemukan.` });
          return;
      }

      res.json({
        ok: true,
        tool,
        developer: 'Wahyu Ramadhan',
        latencyMs: Date.now() - start,
        data,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        tool,
        error: err instanceof Error ? err.message : 'Gagal mengambil data dari sumber publik.',
      });
    }
  });

  // Catch-all for unknown /api/* routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route tidak ditemukan.' });
  });

  return app;
}
