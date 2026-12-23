import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const JWT_FORMAT_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;
let lastForcedCertFetchAt = 0;
let cachedProjectId: string | null = null;

export function isJwtFormat(token: string): boolean {
  return typeof token === 'string' && token.length <= 4096 && JWT_FORMAT_RE.test(token);
}

export function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  const envProjectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  if (envProjectId) {
    cachedProjectId = envProjectId;
    return cachedProjectId;
  }
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: unknown };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        cachedProjectId = parsed.projectId.trim();
        return cachedProjectId;
      }
    }
  } catch {
    // Ignore read errors on serverless cold starts and fall back to default project ID
  }
  cachedProjectId = 'forward-pivot-qm2sj';
  return cachedProjectId;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const raw = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const val = Number.parseInt(match[1], 10);
  if (!Number.isFinite(val) || val <= 0) return 3600;
  return Math.max(60, Math.min(val, 86400));
}

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string> | null> {
  const now = Date.now();
  const hasCached = Object.keys(cachedCerts).length > 0;
  if (!forceRefresh && hasCached && certsExpiresAt > now) {
    return cachedCerts;
  }
  if (forceRefresh && now - lastForcedCertFetchAt < 30_000) {
    return hasCached ? cachedCerts : null;
  }
  if (forceRefresh) {
    lastForcedCertFetchAt = now;
  }

  try {
    const resp = await fetch(GOOGLE_CERTS_URL, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) {
      return hasCached ? cachedCerts : null;
    }
    const data = (await resp.json()) as unknown;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return hasCached ? cachedCerts : null;
    }
    const certs: Record<string, string> = {};
    for (const [k, v] of Object.entries(data)) {
      if (typeof v === 'string' && v.includes('BEGIN CERTIFICATE')) {
        certs[k] = v;
      }
    }
    if (Object.keys(certs).length === 0) {
      return hasCached ? cachedCerts : null;
    }
    cachedCerts = certs;
    certsExpiresAt = now + parseMaxAgeSeconds(resp.headers.get('cache-control')) * 1000;
    return cachedCerts;
  } catch {
    return hasCached ? cachedCerts : null;
  }
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
}

interface FirebaseJwtPayload {
  aud?: unknown;
  iss?: unknown;
  sub?: unknown;
  user_id?: unknown;
  exp?: unknown;
  iat?: unknown;
  auth_time?: unknown;
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
  firebase?: {
    sign_in_provider?: unknown;
  };
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Node's built-in crypto module
 * against Google's official public x509 certificates for Firebase Auth.
 * Avoids firebase-admin / jwks-rsa / jose CJS-ESM incompatibilities in serverless runtimes.
 */
export async function verifyFirebaseIdTokenLocally(
  idToken: string
): Promise<VerifiedFirebaseToken | null> {
  if (!isJwtFormat(idToken)) return null;

  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  const header = decodeBase64UrlJson<JwtHeader>(headerB64);
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const payload = decodeBase64UrlJson<FirebaseJwtPayload>(payloadB64);
  if (!payload) return null;

  const projectId = getFirebaseProjectId();
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (typeof payload.sub !== 'string' || !payload.sub.trim() || payload.sub.length > 128) {
    return null;
  }
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec - 30) {
    return null;
  }
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) {
    return null;
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' ||
      !Number.isFinite(payload.auth_time) ||
      payload.auth_time > nowSec + 300)
  ) {
    return null;
  }

  let certs = await getGooglePublicCerts(false);
  let certPem = certs?.[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs?.[header.kid];
  }
  if (!certPem) return null;

  try {
    const signature = Buffer.from(sigB64, 'base64url');
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    if (!verifier.verify(certPem, signature)) {
      return null;
    }
  } catch {
    return null;
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!email) return null;

  const signInProvider = payload.firebase?.sign_in_provider;
  const emailVerified = Boolean(payload.email_verified || signInProvider === 'google.com');
  const name =
    typeof payload.name === 'string' && payload.name.trim()
      ? payload.name.trim()
      : email.split('@')[0];

  return {
    uid: payload.sub,
    email,
    name,
    emailVerified,
  };
}
