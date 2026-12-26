import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import {
  NEXA_API_BASE,
  NEXA_DASHBOARD_URL,
  NEXA_ENDPOINTS,
  NEXA_FOLDERS,
  type NexaEndpointDef,
} from '../src/data/nexaEndpoints.ts';
import { isJwtFormat, verifyFirebaseIdTokenLocally } from '../src/lib/firebase-admin.ts';
import { getDatabaseProvider, isSqlConfigured } from '../src/db/index.ts';
import {
  deleteAllDbNotifications,
  deleteAtomicUserLimit,
  deleteDbNotificationById,
  deleteDbUserByEmail,
  getAppSetting,
  getAtomicUserLimit,
  getDbUserByEmail,
  insertDbChatMessage,
  insertDbNotification,
  listAtomicUserLimits,
  listDbChatMessages,
  listDbNotifications,
  listDbUserAccountsSummary,
  listDbUsers,
  markDbChatThreadRead,
  markDbNotificationRead,
  mutateAtomicUserLimit,
  setAppSetting,
  upsertDbUser,
} from '../src/db/users.ts';
import { generateWebsiteAiReply } from './aiReply.ts';
import { TOPUP_PACKAGES } from '../src/data/topupPackages.ts';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  emailVerified: boolean;
  role: 'admin' | 'user';
  isAdmin: boolean;
  apiKey: string;
  nexaApiKey: string;
  channelJoined: boolean;
  limitBalance: number;
  totalLimitUsed: number;
  limitVersion?: number;
  limitUpdatedAt?: number;
  createdAt: string;
  totalRequests: number;
  globalKeyReady?: boolean;
  adminOnline24h?: boolean;
  aiAutoReplyEnabled?: boolean;
}

interface StoredAccount extends SessionUser {
  passwordHash?: string; // salt:scryptHex
  lastSeenAt?: number;
}

interface GlobalConfig {
  globalApiKey: string;
  upstreamLimitTotal: number;
  upstreamLimitUsed: number;
  upstreamLimitRemaining?: number;
  upstreamLimitSyncedAt?: string;
  nexaSessionCookie?: string;
  nexaHomeUsername?: string;
  nexaHomePasswordEnc?: string;
  defaultSignupLimit: number;
  adminOnline24h: boolean;
  aiAutoReplyEnabled: boolean;
  updatedAt: string;
}

interface TopUpOrder {
  id: string;
  email: string;
  name: string;
  packageId: 'plus' | 'pro' | 'max';
  packageName: string;
  limitAmount: number;
  priceIdr: number;
  paymentMethod: 'seabank' | 'qris';
  senderName: string;
  note: string;
  proofImage?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  processedAt?: string;
}

interface ChatMessage {
  id: string;
  threadEmail: string; // lowercase email of the non-admin user
  senderRole: 'admin' | 'user' | 'ai';
  senderEmail: string;
  senderName: string;
  text: string;
  createdAt: string;
  readByAdmin: boolean;
  readByUser: boolean;
}

interface AppNotification {
  id: string;
  recipient: string; // lowercase email OR 'admin'
  title: string;
  body: string;
  type: 'topup' | 'chat' | 'purchase_request' | 'system';
  read: boolean;
  createdAt: string;
}

interface OtpRecord {
  jti: string;
  email: string;
  purpose: 'register' | 'reset' | 'google-register';
  codeHash: string;
  otpToken: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  sendCountHour: number;
  windowStart: number;
}

interface OtpChallengePayload {
  jti: string;
  email: string;
  purpose: 'register' | 'reset' | 'google-register';
  codeHash: string;
  exp: number;
}

interface VerifiedSession {
  userId: string;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  emailVerified: boolean;
  expiresAt: number;
}

interface PersistedDbSnapshot {
  version: number;
  accounts: StoredAccount[];
  revokedApiKeys: string[];
  globalConfig?: GlobalConfig;
  chatMessages?: ChatMessage[];
  notifications?: AppNotification[];
  topupOrders?: TopUpOrder[];
}

// Runtime secrets (prefers SESSION_SECRET env var, otherwise shares generated secret via PostgreSQL across serverless instances)
const RUNTIME_SECRET = crypto.randomBytes(32).toString('hex');
let sharedSigningSecret: string | null = null;
function getSigningSecret(): string {
  return (process.env.SESSION_SECRET || '').trim() || sharedSigningSecret || RUNTIME_SECRET;
}

function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || 'wahyuramadhandev@gmail.com').trim().toLowerCase();
}

function isAdminEmail(email: string): boolean {
  const target = email.trim().toLowerCase();
  const admin = getAdminEmail();
  if (target === admin) return true;
  if (target.endsWith('@gmail.com') && admin.endsWith('@gmail.com')) {
    return canonicalizeEmail(target) === canonicalizeEmail(admin);
  }
  return false;
}

class DbUnavailableError extends Error {
  constructor(message = 'Database sedang sibuk. Silakan coba sesaat lagi.') {
    super(message);
    this.name = 'DbUnavailableError';
  }
}

// Dynamic allowlisted Nexa endpoints (strict SSRF allowlist — baseline + live synced updates)
let dynamicEndpoints: NexaEndpointDef[] = [...NEXA_ENDPOINTS];
let dynamicFolders: string[] = [...NEXA_FOLDERS];
let lastCatalogSyncAt = '';
const NEXA_ENDPOINT_MAP = new Map<string, NexaEndpointDef>();

function rebuildEndpointCatalog(next: NexaEndpointDef[]): void {
  dynamicEndpoints = next;
  NEXA_ENDPOINT_MAP.clear();
  const folders: string[] = [];
  const seen = new Set<string>();
  for (const ep of next) {
    NEXA_ENDPOINT_MAP.set(ep.id, ep);
    const f = (ep.folder || 'Tools').trim();
    if (f && !seen.has(f.toLowerCase())) {
      seen.add(f.toLowerCase());
      folders.push(f);
    }
  }
  dynamicFolders = folders.length > 0 ? folders : [...NEXA_FOLDERS];
}
rebuildEndpointCatalog(NEXA_ENDPOINTS);

// Persistent account storage path (uses ./data/accounts.json locally, /tmp on read-only serverless)
function resolveStorePath(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return '/tmp/galaxyhub-accounts.json';
  }
  return path.resolve(process.cwd(), 'data', 'accounts.json');
}

const STORE_PATH = resolveStorePath();

// In-memory mirrors synced atomically to STORE_PATH
const accountsByEmail = new Map<string, StoredAccount>();
const apiKeysToEmail = new Map<string, string>();
const revokedApiKeys = new Set<string>();
const deletedEmails = new Set<string>();
const otpByEmail = new Map<string, OtpRecord>();
const otpAttemptsByJti = new Map<string, number>();
const consumedOtpJtis = new Map<string, number>();
const ipSendRate = new Map<string, { count: number; windowStart: number }>();
const ipVerifyRate = new Map<string, { count: number; windowStart: number }>();
const loginFailRate = new Map<string, { count: number; windowStart: number }>();
const limitVersionByEmail = new Map<string, number>();
const responseCache = new Map<string, { data: unknown; expiresAt: number }>();
const firebaseTokenCache = new Map<
  string,
  { user: { uid: string; email: string; name: string; emailVerified: boolean }; expiresAt: number }
>();

const ONLINE_WINDOW_MS = 75_000;
const onlinePresenceByEmail = new Map<string, number>();

function markUserOnline(email: string): void {
  const key = email.toLowerCase();
  const now = Date.now();
  onlinePresenceByEmail.set(key, now);
  const acc = accountsByEmail.get(key);
  if (acc) acc.lastSeenAt = now;
}

function markUserOffline(email: string): void {
  const key = email.toLowerCase();
  onlinePresenceByEmail.delete(key);
  const acc = accountsByEmail.get(key);
  if (acc) acc.lastSeenAt = 0;
}

interface PresenceSnapshot {
  onlineCount: number;
  userCount: number;
  adminCount: number;
  totalRegistered: number;
  activeTabCount: number;
  updatedAt: number;
}

let lastVerifiedPresence: PresenceSnapshot | null = null;
let lastPresenceFetchMs = 0;
let presenceFetchPromise: Promise<PresenceSnapshot | null> | null = null;
const PRESENCE_DB_CACHE_TTL_MS = 2000;

function invalidatePresenceCache(): void {
  lastPresenceFetchMs = 0;
  lastVerifiedPresence = null;
}

function buildPresenceFromRows(
  rows: Array<{ email: string; isAdmin?: boolean; emailVerified?: boolean }>
): PresenceSnapshot {
  // Deduplicate by canonical Gmail/email address so dot-aliases never double count
  const byCanonical = new Map<string, boolean>();
  for (const row of rows) {
    const rawEmail = String(row.email || '').trim().toLowerCase();
    if (!rawEmail) continue;
    const isAdmin = isAdminEmail(rawEmail) || Boolean(row.isAdmin);
    if (!isAdmin && row.emailVerified === false) continue;
    const key = canonicalizeEmail(rawEmail);
    const prev = byCanonical.get(key);
    byCanonical.set(key, Boolean(prev || isAdmin));
  }

  let adminCount = 0;
  let userCount = 0;
  for (const isAdmin of byCanonical.values()) {
    if (isAdmin) adminCount += 1;
    else userCount += 1;
  }
  const totalCombined = userCount + adminCount;
  // Registered users & admin remain counted as Online together (User + Admin = 1 total) until permanent deletion.
  return {
    onlineCount: totalCombined,
    userCount,
    adminCount,
    totalRegistered: totalCombined,
    activeTabCount: totalCombined,
    updatedAt: Date.now(),
  };
}

function getPresenceSnapshot(): PresenceSnapshot {
  const memRows = Array.from(accountsByEmail.values()).map((acc) => ({
    email: acc.email,
    isAdmin: Boolean(acc.isAdmin || isAdminEmail(acc.email)),
    emailVerified: Boolean(acc.emailVerified),
  }));
  return buildPresenceFromRows(memRows);
}

async function computeExactPresenceSnapshot(force = false): Promise<PresenceSnapshot | null> {
  if (!isSqlConfigured()) {
    const snap = getPresenceSnapshot();
    lastVerifiedPresence = snap;
    return snap;
  }
  if (!force && lastVerifiedPresence && Date.now() - lastPresenceFetchMs < PRESENCE_DB_CACHE_TTL_MS) {
    return lastVerifiedPresence;
  }
  if (!force && presenceFetchPromise) return presenceFetchPromise;

  const p = (async (): Promise<PresenceSnapshot | null> => {
    try {
      const dbRows = await listDbUserAccountsSummary();
      const combinedRows: Array<{ email: string; isAdmin?: boolean; emailVerified?: boolean }> = [...dbRows];
      // Ensure active Admin account is always included & synced if not yet written to PostgreSQL
      const adminEmail = getAdminEmail();
      const adminCanonical = canonicalizeEmail(adminEmail);
      const hasAdminInDb = dbRows.some(
        (r) => canonicalizeEmail(r.email) === adminCanonical || isAdminEmail(r.email) || Boolean(r.isAdmin)
      );
      if (!hasAdminInDb) {
        const memAdmin = accountsByEmail.get(adminEmail);
        if (memAdmin) {
          combinedRows.push({ email: memAdmin.email, isAdmin: true, emailVerified: true });
          syncAccountToDb(memAdmin);
        }
      }
      const snap = buildPresenceFromRows(combinedRows);
      lastVerifiedPresence = snap;
      lastPresenceFetchMs = Date.now();
      return snap;
    } catch {
      // Never return a partial/unhydrated in-memory count on transient DB errors (prevents flickering)
      return lastVerifiedPresence;
    } finally {
      presenceFetchPromise = null;
    }
  })();

  presenceFetchPromise = p;
  return p;
}

let persistTimer: NodeJS.Timeout | null = null;

// Global shared config, chat messages, notifications, and TopUp orders (persisted atomically)
const globalConfig: GlobalConfig = {
  globalApiKey: (process.env.NEXA_API_KEY || '').trim(),
  upstreamLimitTotal: 10000,
  upstreamLimitUsed: 0,
  defaultSignupLimit: 0,
  adminOnline24h: true,
  aiAutoReplyEnabled: false,
  updatedAt: new Date().toISOString(),
};
const chatMessages: ChatMessage[] = [];
const notifications: AppNotification[] = [];
const topupOrders: TopUpOrder[] = [];

type UserLimitRecord = { limitBalance: number; totalLimitUsed: number; version?: number; updatedAt?: number };

function applyLimitSnapshotIfNewer(
  acc: StoredAccount,
  incoming: { limitBalance: number; totalLimitUsed: number; version?: number; updatedAt?: number } | null | undefined,
  force = false
): void {
  if (!incoming || isAdminEmail(acc.email)) return;
  const email = acc.email.trim().toLowerCase();
  const knownVer = Math.max(limitVersionByEmail.get(email) ?? 0, acc.limitVersion ?? 0);
  const incVer = Math.max(0, Math.floor(Number(incoming.version ?? 0)));
  if (!force && incVer < knownVer) {
    return;
  }
  const safeBal = Math.max(0, Math.floor(Number(incoming.limitBalance ?? 0)));
  const safeUsed = Math.max(0, Math.floor(Number(incoming.totalLimitUsed ?? 0)));
  const nextVer = Math.max(knownVer, incVer);
  const nextUpd = Number.isFinite(Number(incoming.updatedAt)) ? Number(incoming.updatedAt) : Date.now();
  acc.limitBalance = safeBal;
  acc.totalLimitUsed = safeUsed;
  acc.limitVersion = nextVer;
  acc.limitUpdatedAt = nextUpd;
  limitVersionByEmail.set(email, nextVer);
}

async function readLimitsMapFromDb(): Promise<Record<string, UserLimitRecord>> {
  if (!isSqlConfigured()) return {};
  try {
    return await listAtomicUserLimits();
  } catch {
    return {};
  }
}

async function persistLimitsToDb(options?: {
  overrideEmails?: string[];
  deleteEmail?: string;
}): Promise<void> {
  if (!isSqlConfigured()) return;
  try {
    if (options?.deleteEmail) {
      const delEmail = options.deleteEmail.trim().toLowerCase();
      limitVersionByEmail.delete(delEmail);
      await deleteAtomicUserLimit(delEmail);
      const raw = await getAppSetting('user_limits_map');
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (parsed && typeof parsed === 'object' && delEmail in parsed) {
            delete parsed[delEmail];
            await setAppSetting('user_limits_map', JSON.stringify(parsed));
          }
        } catch {
          // Ignore malformed legacy map
        }
      }
      return;
    }

    const targets = options?.overrideEmails?.map((e) => e.trim().toLowerCase()).filter(Boolean) || [];
    for (const email of targets) {
      if (isAdminEmail(email)) continue;
      const acc = accountsByEmail.get(email);
      if (!acc) continue;
      const saved = await mutateAtomicUserLimit(email, () => ({
        limitBalance: Math.max(0, Math.floor(acc.limitBalance ?? 0)),
        totalLimitUsed: Math.max(0, Math.floor(acc.totalLimitUsed ?? 0)),
      }));
      if (saved) applyLimitSnapshotIfNewer(acc, saved, true);
    }
  } catch (err) {
    console.error('Failed to persist user limit:', err);
  }
}

async function mutateUserLimitAtomically(
  email: string,
  acc: StoredAccount | undefined,
  updater: (current: { limitBalance: number; totalLimitUsed: number }) => { limitBalance: number; totalLimitUsed: number } | null
): Promise<{ limitBalance: number; totalLimitUsed: number; version: number; updatedAt: number } | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || isAdminEmail(normalized)) return null;

  if (isSqlConfigured()) {
    const saved = await mutateAtomicUserLimit(normalized, (curr) => updater(curr));
    if (!saved) return null;
    if (acc) applyLimitSnapshotIfNewer(acc, saved, true);
    else limitVersionByEmail.set(normalized, saved.version);
    return saved;
  }

  const currentBal = Math.max(0, Math.floor(acc?.limitBalance ?? 0));
  const currentUsed = Math.max(0, Math.floor(acc?.totalLimitUsed ?? 0));
  const nextVals = updater({ limitBalance: currentBal, totalLimitUsed: currentUsed });
  if (!nextVals) return null;
  const nextVer = (limitVersionByEmail.get(normalized) ?? acc?.limitVersion ?? 0) + 1;
  const rec = {
    limitBalance: Math.max(0, Math.floor(nextVals.limitBalance)),
    totalLimitUsed: Math.max(0, Math.floor(nextVals.totalLimitUsed)),
    version: nextVer,
    updatedAt: Date.now(),
  };
  if (acc) applyLimitSnapshotIfNewer(acc, rec, true);
  else limitVersionByEmail.set(normalized, nextVer);
  return rec;
}

async function persistOrdersToDb(mergedOrder?: TopUpOrder): Promise<void> {
  if (!isSqlConfigured()) return;
  try {
    const raw = await getAppSetting('topup_orders');
    const byId = new Map<string, TopUpOrder>();
    if (raw) {
      try {
        const existing = JSON.parse(raw) as TopUpOrder[];
        if (Array.isArray(existing)) {
          for (const o of existing) {
            if (o && typeof o.id === 'string') byId.set(o.id, o);
          }
        }
      } catch {
        // Ignore malformed existing snapshot
      }
    }
    for (const o of topupOrders) {
      if (!byId.has(o.id)) byId.set(o.id, o);
    }
    if (mergedOrder) {
      byId.set(mergedOrder.id, mergedOrder);
    }
    const mergedList = Array.from(byId.values())
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
      .slice(-300);
    topupOrders.splice(0, topupOrders.length, ...mergedList);
    await setAppSetting('topup_orders', JSON.stringify(mergedList));
  } catch (err) {
    console.error('Failed to persist topup_orders:', err);
  }
}

async function purgeUserTopUpOrders(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;
  for (let i = topupOrders.length - 1; i >= 0; i -= 1) {
    if (String(topupOrders[i]?.email || '').trim().toLowerCase() === cleanEmail) {
      topupOrders.splice(i, 1);
    }
  }
  if (!isSqlConfigured()) return;
  try {
    const raw = await getAppSetting('topup_orders');
    if (!raw) return;
    const existing = JSON.parse(raw) as TopUpOrder[];
    if (!Array.isArray(existing)) return;
    const filtered = existing.filter(
      (o) => o && String(o.email || '').trim().toLowerCase() !== cleanEmail
    );
    if (filtered.length !== existing.length) {
      await setAppSetting('topup_orders', JSON.stringify(filtered.slice(-300)));
    }
  } catch (err) {
    console.error('Failed to purge user topup_orders:', err);
  }
}

async function purgeAllUserData(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;
  markUserOffline(cleanEmail);
  deletedEmails.add(cleanEmail);
  const acc = accountsByEmail.get(cleanEmail);
  if (acc) {
    if (acc.apiKey) {
      revokedApiKeys.add(acc.apiKey);
      apiKeysToEmail.delete(acc.apiKey);
    }
    accountsByEmail.delete(cleanEmail);
  }
  otpByEmail.delete(cleanEmail);
  limitVersionByEmail.delete(cleanEmail);
  for (let i = chatMessages.length - 1; i >= 0; i -= 1) {
    const m = chatMessages[i];
    if (
      String(m?.threadEmail || '').trim().toLowerCase() === cleanEmail ||
      String(m?.senderEmail || '').trim().toLowerCase() === cleanEmail
    ) {
      chatMessages.splice(i, 1);
    }
  }
  for (let i = notifications.length - 1; i >= 0; i -= 1) {
    if (String(notifications[i]?.recipient || '').trim().toLowerCase() === cleanEmail) {
      notifications.splice(i, 1);
    }
  }
  await purgeUserTopUpOrders(cleanEmail);
  await persistLimitsToDb({ deleteEmail: cleanEmail });
  flushStoreSync();
  await deleteDbUserByEmail(cleanEmail).catch(() => {});
  invalidatePresenceCache();
}

const ephemeralNexaKeySeed = crypto.randomBytes(32);

function getNexaCipherKey(): Buffer {
  const envSeed =
    (process.env.SESSION_SECRET || '').trim() ||
    (process.env.CLOUDFLARE_API_TOKEN || '').trim() ||
    (process.env.SQL_PASSWORD || '').trim();
  if (envSeed) {
    return crypto.createHash('sha256').update(`gh_nexa_v1:${envSeed}`).digest();
  }
  return ephemeralNexaKeySeed;
}

function encryptNexaSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getNexaCipherKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

function decryptNexaSecret(encoded?: string): string {
  if (!encoded || !encoded.startsWith('v1:')) return '';
  try {
    const parts = encoded.split(':');
    if (parts.length !== 4) return '';
    const iv = Buffer.from(parts[1], 'base64');
    const tag = Buffer.from(parts[2], 'base64');
    const data = Buffer.from(parts[3], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getNexaCipherKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

function normalizePhpSessIdCookie(raw: string): string {
  const clean = raw.trim().replace(/^["']|["']$/g, '').replace(/;\s*.*$/, '').trim().slice(0, 400);
  if (!clean) return '';
  if (/^PHPSESSID=/i.test(clean)) {
    const val = clean.slice('PHPSESSID='.length).trim();
    return val ? `PHPSESSID=${val}` : '';
  }
  return `PHPSESSID=${clean}`;
}

async function persistAdminLiveConfigToDb(): Promise<void> {
  if (!isSqlConfigured()) return;
  try {
    await setAppSetting(
      'admin_live_config',
      JSON.stringify({
        adminOnline24h: globalConfig.adminOnline24h,
        aiAutoReplyEnabled: globalConfig.aiAutoReplyEnabled,
        upstreamLimitTotal: globalConfig.upstreamLimitTotal,
        upstreamLimitUsed: globalConfig.upstreamLimitUsed,
        upstreamLimitRemaining:
          typeof globalConfig.upstreamLimitRemaining === 'number'
            ? globalConfig.upstreamLimitRemaining
            : null,
        upstreamLimitSyncedAt: globalConfig.upstreamLimitSyncedAt || '',
        nexaSessionCookie: globalConfig.nexaSessionCookie || '',
        nexaHomeUsername: globalConfig.nexaHomeUsername || '',
        nexaHomePasswordEnc: globalConfig.nexaHomePasswordEnc || '',
      })
    );
  } catch (err) {
    console.error('Failed to persist admin_live_config:', err);
  }
}

const VALID_IMAGE_DATA_URL = /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i;
const CHAT_IMG_PREFIX = '[[GH_IMG:';
const CHAT_IMG_SUFFIX = ']]';

function sanitizeImageDataUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1_600_000) return '';
  if (!VALID_IMAGE_DATA_URL.test(trimmed)) return '';
  return trimmed;
}

function encodeChatTextWithImage(text: string, imageUrl: string): string {
  const cleanText = text.trim().slice(0, 1400);
  if (!imageUrl) return cleanText;
  return `${CHAT_IMG_PREFIX}${imageUrl}${CHAT_IMG_SUFFIX}${cleanText ? `\n${cleanText}` : ''}`;
}

function decodeChatMessageForClient(m: ChatMessage): ChatMessage & { imageUrl?: string } {
  const raw = m.text || '';
  if (raw.startsWith(CHAT_IMG_PREFIX)) {
    const endIdx = raw.indexOf(CHAT_IMG_SUFFIX);
    if (endIdx > CHAT_IMG_PREFIX.length) {
      const img = raw.slice(CHAT_IMG_PREFIX.length, endIdx);
      const caption = raw.slice(endIdx + CHAT_IMG_SUFFIX.length).replace(/^\n/, '');
      return { ...m, text: caption, imageUrl: VALID_IMAGE_DATA_URL.test(img) ? img : undefined };
    }
  }
  return m;
}

function getEffectiveGlobalApiKey(): string {
  return (globalConfig.globalApiKey || process.env.NEXA_API_KEY || '').trim();
}

function addNotification(
  recipient: string,
  title: string,
  body: string,
  type: AppNotification['type'],
  customId?: string
): AppNotification {
  const notif: AppNotification = {
    id: customId || `ntf_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    recipient: recipient === 'admin' ? 'admin' : recipient.trim().toLowerCase(),
    title: title.slice(0, 120),
    body: body.slice(0, 500),
    type,
    read: false,
    createdAt: new Date().toISOString(),
  };
  notifications.push(notif);
  if (notifications.length > 600) {
    notifications.splice(0, notifications.length - 600);
  }
  schedulePersist();
  void insertDbNotification(notif).catch(() => {});
  return notif;
}

function addChatMessage(
  threadEmail: string,
  senderRole: 'admin' | 'user' | 'ai',
  senderEmail: string,
  senderName: string,
  text: string,
  imageUrl?: string
): ChatMessage {
  const storedText = imageUrl
    ? encodeChatTextWithImage(text, imageUrl)
    : text.trim().slice(0, 1600);
  const msg: ChatMessage = {
    id: `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    threadEmail: threadEmail.trim().toLowerCase(),
    senderRole,
    senderEmail: senderEmail.trim().toLowerCase(),
    senderName: senderName.slice(0, 64),
    text: storedText,
    createdAt: new Date().toISOString(),
    readByAdmin: senderRole === 'admin' || senderRole === 'ai',
    readByUser: senderRole === 'user',
  };
  chatMessages.push(msg);
  if (chatMessages.length > 600) {
    chatMessages.splice(0, chatMessages.length - 600);
  }
  schedulePersist();
  void insertDbChatMessage(msg).catch(() => {});
  return msg;
}

function loadStoreFromDisk(): void {
  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedDbSnapshot>;
    if (Array.isArray(parsed.revokedApiKeys)) {
      for (const k of parsed.revokedApiKeys) {
        if (typeof k === 'string') revokedApiKeys.add(k);
      }
    }
    if (parsed.globalConfig && typeof parsed.globalConfig === 'object') {
      const gc = parsed.globalConfig;
      if (typeof gc.globalApiKey === 'string') {
        globalConfig.globalApiKey = gc.globalApiKey.trim().slice(0, 160);
      }
      if (Number.isFinite(gc.upstreamLimitTotal) && gc.upstreamLimitTotal >= 0) {
        globalConfig.upstreamLimitTotal = Math.floor(gc.upstreamLimitTotal);
      }
      if (Number.isFinite(gc.upstreamLimitUsed) && gc.upstreamLimitUsed >= 0) {
        globalConfig.upstreamLimitUsed = Math.floor(gc.upstreamLimitUsed);
      }
      if (typeof gc.upstreamLimitRemaining === 'number' && Number.isFinite(gc.upstreamLimitRemaining) && gc.upstreamLimitRemaining >= 0) {
        globalConfig.upstreamLimitRemaining = Math.floor(gc.upstreamLimitRemaining);
      }
      globalConfig.defaultSignupLimit = 0;
      if (typeof gc.adminOnline24h === 'boolean') {
        globalConfig.adminOnline24h = gc.adminOnline24h;
      }
      globalConfig.aiAutoReplyEnabled = !globalConfig.adminOnline24h;
      if (typeof gc.upstreamLimitSyncedAt === 'string') {
        globalConfig.upstreamLimitSyncedAt = gc.upstreamLimitSyncedAt;
      }
      if (typeof gc.nexaSessionCookie === 'string') {
        globalConfig.nexaSessionCookie = gc.nexaSessionCookie;
      }
      if (typeof gc.nexaHomeUsername === 'string') {
        globalConfig.nexaHomeUsername = gc.nexaHomeUsername;
      }
      if (typeof gc.nexaHomePasswordEnc === 'string') {
        globalConfig.nexaHomePasswordEnc = gc.nexaHomePasswordEnc;
      }
      if (typeof gc.updatedAt === 'string') {
        globalConfig.updatedAt = gc.updatedAt;
      }
    }
    if (Array.isArray(parsed.chatMessages)) {
      chatMessages.splice(0, chatMessages.length, ...parsed.chatMessages.slice(-600));
    }
    if (Array.isArray(parsed.notifications)) {
      notifications.splice(0, notifications.length, ...parsed.notifications.slice(-600));
    }
    if (Array.isArray(parsed.topupOrders)) {
      topupOrders.splice(0, topupOrders.length, ...parsed.topupOrders.slice(-300));
    }
    if (Array.isArray(parsed.accounts)) {
      for (const acc of parsed.accounts) {
        if (acc && typeof acc.email === 'string' && isValidEmail(acc.email)) {
          const email = acc.email.toLowerCase();
          const admin = isAdminEmail(email);
          const hydrated: StoredAccount = {
            id: typeof acc.id === 'string' ? acc.id : `usr_${crypto.randomBytes(10).toString('hex')}`,
            email,
            name: typeof acc.name === 'string' ? acc.name.slice(0, 64) : email.split('@')[0],
            provider: acc.provider === 'google' ? 'google' : 'email-otp',
            emailVerified: Boolean(acc.emailVerified),
            role: admin ? 'admin' : 'user',
            isAdmin: admin,
            apiKey: typeof acc.apiKey === 'string' ? acc.apiKey : generateApiKey(email),
            nexaApiKey: typeof acc.nexaApiKey === 'string' ? acc.nexaApiKey.slice(0, 160) : '',
            channelJoined: admin ? true : Boolean(acc.channelJoined),
            limitBalance: admin
              ? 999999
              : Number.isFinite(acc.limitBalance)
              ? Math.max(0, Math.floor(Number(acc.limitBalance)))
              : globalConfig.defaultSignupLimit,
            totalLimitUsed: Number.isFinite(acc.totalLimitUsed)
              ? Math.max(0, Math.floor(Number(acc.totalLimitUsed)))
              : 0,
            createdAt: typeof acc.createdAt === 'string' ? acc.createdAt : new Date().toISOString(),
            totalRequests: Number.isFinite(acc.totalRequests) ? Number(acc.totalRequests) : 0,
            passwordHash: typeof acc.passwordHash === 'string' ? acc.passwordHash : undefined,
            lastSeenAt: typeof acc.lastSeenAt === 'number' ? acc.lastSeenAt : 0,
          };
          accountsByEmail.set(email, hydrated);
          if (hydrated.lastSeenAt && Date.now() - hydrated.lastSeenAt <= ONLINE_WINDOW_MS) {
            onlinePresenceByEmail.set(email, hydrated.lastSeenAt);
          }
          if (hydrated.apiKey && !revokedApiKeys.has(hydrated.apiKey)) {
            apiKeysToEmail.set(hydrated.apiKey, email);
          }
        }
      }
    }
  } catch {
    // Ignore corrupt/missing file on initial boot
  }
}

function flushStoreSync(): void {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const payload: PersistedDbSnapshot = {
      version: 3,
      accounts: Array.from(accountsByEmail.values()),
      revokedApiKeys: Array.from(revokedApiKeys).slice(-500),
      globalConfig,
      chatMessages: chatMessages.slice(-600),
      notifications: notifications.slice(-600),
      topupOrders: topupOrders.slice(-300),
    };
    const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf-8', mode: 0o600 });
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // Read-only filesystem fallback — silently keep in-memory store
  }
}

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushStoreSync();
  }, 1500);
}

// Hydrate local disk mirror immediately (zero network/DB calls on startup)
loadStoreFromDisk();

// Lazy Cloud SQL PostgreSQL hydration state (runs once on first incoming request)
let dbHydrated = false;
let dbHydrationPromise: Promise<void> | null = null;
let claimedAdminPasswordHash: string | null = null;

async function ensureDbHydrated(): Promise<void> {
  if (dbHydrated || !isSqlConfigured()) return;
  if (dbHydrationPromise) return dbHydrationPromise;
  dbHydrationPromise = (async () => {
    try {
      const [
        dbUsers,
        dbChats,
        dbNotifs,
        adminHash,
        dbGlobalKey,
        dbEndpointsRaw,
        dbLastSync,
        dbLimitsRaw,
        dbOrdersRaw,
        dbLiveCfgRaw,
        dbSigningSecret,
      ] = await Promise.all([
        listDbUsers(),
        listDbChatMessages(),
        listDbNotifications(),
        getAppSetting('admin_password_hash'),
        getAppSetting('global_nexa_api_key'),
        getAppSetting('synced_nexa_endpoints'),
        getAppSetting('last_catalog_sync_at'),
        listAtomicUserLimits(),
        getAppSetting('topup_orders'),
        getAppSetting('admin_live_config'),
        getAppSetting('server_signing_secret'),
      ]);

      if (!(process.env.SESSION_SECRET || '').trim()) {
        if (dbSigningSecret && dbSigningSecret.length >= 32) {
          sharedSigningSecret = dbSigningSecret.trim();
        } else {
          const generated = crypto.randomBytes(32).toString('hex');
          sharedSigningSecret = generated;
          await setAppSetting('server_signing_secret', generated).catch(() => {});
        }
      }

      const limitsMap = dbLimitsRaw || {};
      if (dbOrdersRaw) {
        try {
          const parsed = JSON.parse(dbOrdersRaw) as TopUpOrder[];
          if (Array.isArray(parsed)) {
            topupOrders.splice(0, topupOrders.length, ...parsed.slice(-300));
          }
        } catch {
          // Ignore malformed orders snapshot
        }
      }
      if (dbLiveCfgRaw) {
        try {
          const parsed = JSON.parse(dbLiveCfgRaw) as {
            adminOnline24h?: boolean;
            aiAutoReplyEnabled?: boolean;
            upstreamLimitTotal?: number;
            upstreamLimitUsed?: number;
            upstreamLimitRemaining?: number | null;
            upstreamLimitSyncedAt?: string;
            nexaSessionCookie?: string;
            nexaHomeUsername?: string;
            nexaHomePasswordEnc?: string;
          };
          if (typeof parsed.adminOnline24h === 'boolean') {
            globalConfig.adminOnline24h = parsed.adminOnline24h;
          }
          globalConfig.aiAutoReplyEnabled = !globalConfig.adminOnline24h;
          if (Number.isFinite(parsed.upstreamLimitTotal) && Number(parsed.upstreamLimitTotal) >= 0) {
            globalConfig.upstreamLimitTotal = Math.floor(Number(parsed.upstreamLimitTotal));
          }
          if (Number.isFinite(parsed.upstreamLimitUsed) && Number(parsed.upstreamLimitUsed) >= 0) {
            globalConfig.upstreamLimitUsed = Math.floor(Number(parsed.upstreamLimitUsed));
          }
          if (typeof parsed.upstreamLimitRemaining === 'number' && Number.isFinite(parsed.upstreamLimitRemaining) && parsed.upstreamLimitRemaining >= 0) {
            globalConfig.upstreamLimitRemaining = Math.floor(parsed.upstreamLimitRemaining);
          }
          if (typeof parsed.upstreamLimitSyncedAt === 'string') {
            globalConfig.upstreamLimitSyncedAt = parsed.upstreamLimitSyncedAt;
          }
          if (typeof parsed.nexaSessionCookie === 'string') {
            globalConfig.nexaSessionCookie = parsed.nexaSessionCookie;
          }
          if (typeof parsed.nexaHomeUsername === 'string') {
            globalConfig.nexaHomeUsername = parsed.nexaHomeUsername;
          }
          if (typeof parsed.nexaHomePasswordEnc === 'string') {
            globalConfig.nexaHomePasswordEnc = parsed.nexaHomePasswordEnc;
          }
        } catch {
          // Ignore malformed live config
        }
      }

      if (adminHash) {
        claimedAdminPasswordHash = adminHash;
      }
      if (dbGlobalKey && dbGlobalKey.trim()) {
        globalConfig.globalApiKey = dbGlobalKey.trim().slice(0, 160);
      }
      if (dbEndpointsRaw) {
        try {
          const parsedEps = JSON.parse(dbEndpointsRaw) as NexaEndpointDef[];
          if (Array.isArray(parsedEps) && parsedEps.length > 0) {
            const byId = new Map<string, NexaEndpointDef>();
            for (const ep of NEXA_ENDPOINTS) byId.set(ep.id, ep);
            for (const ep of parsedEps) {
              if (ep && typeof ep.id === 'string' && typeof ep.path === 'string') {
                byId.set(ep.id, ep);
              }
            }
            rebuildEndpointCatalog(Array.from(byId.values()));
          }
        } catch {
          // Ignore invalid JSON snapshot
        }
      }
      if (dbLastSync) {
        lastCatalogSyncAt = dbLastSync;
      }

      for (const row of dbUsers) {
        const email = row.email.trim().toLowerCase();
        const admin = isAdminEmail(email);
        const existingLocal = accountsByEmail.get(email);
        const lim = limitsMap[email];
        const hydrated: StoredAccount = {
          id: row.userId,
          email,
          name: row.name,
          provider: row.provider === 'google' ? 'google' : 'email-otp',
          emailVerified: Boolean(row.emailVerified),
          role: admin ? 'admin' : 'user',
          isAdmin: admin,
          apiKey: row.apiKey,
          nexaApiKey: '',
          channelJoined: admin ? true : Boolean(row.channelJoined),
          limitBalance: admin
            ? 999999
            : lim
            ? lim.limitBalance
            : existingLocal
            ? existingLocal.limitBalance
            : globalConfig.defaultSignupLimit,
          totalLimitUsed: admin
            ? 0
            : lim
            ? lim.totalLimitUsed
            : existingLocal
            ? existingLocal.totalLimitUsed
            : 0,
          limitVersion: admin ? 0 : lim ? lim.version : existingLocal?.limitVersion ?? 0,
          limitUpdatedAt: admin ? 0 : lim ? lim.updatedAt : existingLocal?.limitUpdatedAt ?? 0,
          createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
          totalRequests: Number(row.totalRequests || 0),
          passwordHash: row.passwordHash || undefined,
          lastSeenAt: Number(row.lastSeenAt || 0),
        };
        if (!admin && lim) {
          applyLimitSnapshotIfNewer(hydrated, lim, false);
        }
        accountsByEmail.set(email, hydrated);
        if (hydrated.apiKey && !revokedApiKeys.has(hydrated.apiKey)) {
          apiKeysToEmail.set(hydrated.apiKey, email);
        }
        if (hydrated.lastSeenAt && Date.now() - hydrated.lastSeenAt <= ONLINE_WINDOW_MS) {
          onlinePresenceByEmail.set(email, hydrated.lastSeenAt);
        }
      }

      if (dbChats.length > 0) {
        chatMessages.splice(
          0,
          chatMessages.length,
          ...dbChats.slice(-600).map((m) => ({
            id: m.id,
            threadEmail: m.threadEmail,
            senderRole:
              m.senderRole === 'admin'
                ? ('admin' as const)
                : m.senderRole === 'ai'
                ? ('ai' as const)
                : ('user' as const),
            senderEmail: m.senderEmail,
            senderName: m.senderName,
            text: m.text,
            createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
            readByAdmin: Boolean(m.readByAdmin),
            readByUser: Boolean(m.readByUser),
          }))
        );
      }

      if (dbNotifs.length > 0) {
        notifications.splice(
          0,
          notifications.length,
          ...dbNotifs.slice(-600).map((n): AppNotification => ({
            id: n.id,
            recipient: n.recipient,
            title: n.title,
            body: n.body,
            type:
              n.type === 'chat' || n.type === 'topup' || n.type === 'purchase_request'
                ? n.type
                : 'system',
            read: Boolean(n.read),
            createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : new Date().toISOString(),
          }))
        );
      }
      dbHydrated = true;
      lastSharedConfigSyncMs = Date.now();
    } catch (err) {
      console.error('Lazy DB hydration skipped:', err);
    } finally {
      dbHydrationPromise = null;
    }
  })();
  return dbHydrationPromise;
}

// Keep global API key, Admin Online/AI status, limit tracker, and catalog synced across ALL serverless instances
const SHARED_CONFIG_SYNC_TTL_MS = 3000;
const USER_ROSTER_SYNC_TTL_MS = 10_000;
let lastSharedConfigSyncMs = 0;
let lastUserRosterSyncMs = 0;
let sharedConfigSyncPromise: Promise<void> | null = null;
let userRosterSyncPromise: Promise<void> | null = null;

async function refreshUserRosterIfStale(force = false): Promise<void> {
  if (!isSqlConfigured()) return;
  if (!force && Date.now() - lastUserRosterSyncMs < USER_ROSTER_SYNC_TTL_MS) return;
  if (userRosterSyncPromise) return userRosterSyncPromise;

  userRosterSyncPromise = (async () => {
    try {
      const [dbUsers, limitsMap] = await Promise.all([listDbUsers(), readLimitsMapFromDb()]);
      const dbEmailSet = new Set<string>();
      for (const row of dbUsers) {
        const email = row.email.trim().toLowerCase();
        if (!email) continue;
        dbEmailSet.add(email);
        deletedEmails.delete(email);
        const existing = accountsByEmail.get(email);
        const admin = isAdminEmail(email);
        const lim = limitsMap[email];
        if (!existing) {
          const hydrated: StoredAccount = {
            id: row.userId,
            email,
            name: row.name,
            provider: row.provider === 'google' ? 'google' : 'email-otp',
            emailVerified: Boolean(row.emailVerified),
            role: admin ? 'admin' : 'user',
            isAdmin: admin,
            apiKey: row.apiKey,
            nexaApiKey: '',
            channelJoined: admin ? true : Boolean(row.channelJoined),
            limitBalance: admin ? 999999 : lim ? lim.limitBalance : globalConfig.defaultSignupLimit,
            totalLimitUsed: admin ? 0 : lim ? lim.totalLimitUsed : 0,
            limitVersion: admin ? 0 : lim ? lim.version : 0,
            limitUpdatedAt: admin ? 0 : lim ? lim.updatedAt : 0,
            createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
            totalRequests: Number(row.totalRequests || 0),
            passwordHash: row.passwordHash || undefined,
            lastSeenAt: Number(row.lastSeenAt || 0),
          };
          if (!admin && lim) {
            limitVersionByEmail.set(email, lim.version ?? 0);
          }
          accountsByEmail.set(email, hydrated);
          if (hydrated.apiKey && !revokedApiKeys.has(hydrated.apiKey)) {
            apiKeysToEmail.set(hydrated.apiKey, email);
          }
        } else {
          existing.name = row.name || existing.name;
          existing.channelJoined = admin ? true : Boolean(row.channelJoined);
          existing.totalRequests = Math.max(existing.totalRequests || 0, Number(row.totalRequests || 0));
          if (!admin && lim) {
            applyLimitSnapshotIfNewer(existing, lim, false);
          }
          if (row.apiKey && existing.apiKey !== row.apiKey) {
            apiKeysToEmail.delete(existing.apiKey);
            existing.apiKey = row.apiKey;
            apiKeysToEmail.set(row.apiKey, email);
          }
        }
      }
      // Remove accounts that were permanently deleted from PostgreSQL on another serverless instance
      for (const [email, acc] of Array.from(accountsByEmail.entries())) {
        if (!dbEmailSet.has(email) && !isAdminEmail(email)) {
          const ageMs = Date.now() - Date.parse(acc.createdAt || '');
          if (!Number.isFinite(ageMs) || ageMs > 5000) {
            onlinePresenceByEmail.delete(email);
            apiKeysToEmail.delete(acc.apiKey);
            accountsByEmail.delete(email);
          }
        }
      }
      lastUserRosterSyncMs = Date.now();
    } catch {
      // Keep cached user roster on transient DB errors
    } finally {
      userRosterSyncPromise = null;
    }
  })();

  return userRosterSyncPromise;
}

function setNoStoreHeaders(res: Response): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

async function refreshSharedServerConfigIfStale(force = false): Promise<void> {
  if (!isSqlConfigured()) return;
  if (!force && Date.now() - lastSharedConfigSyncMs < SHARED_CONFIG_SYNC_TTL_MS) return;
  if (sharedConfigSyncPromise) return sharedConfigSyncPromise;

  sharedConfigSyncPromise = (async () => {
    try {
      const [dbGlobalKey, dbLiveCfgRaw, dbLastSync, dbLimitsMap, dbOrdersRaw] = await Promise.all([
        getAppSetting('global_nexa_api_key'),
        getAppSetting('admin_live_config'),
        getAppSetting('last_catalog_sync_at'),
        listAtomicUserLimits().catch(() => null),
        getAppSetting('topup_orders'),
      ]);

      if (dbGlobalKey !== null) {
        globalConfig.globalApiKey = dbGlobalKey.trim().slice(0, 160);
      }

      if (dbLimitsMap && typeof dbLimitsMap === 'object') {
        for (const [rawEmail, v] of Object.entries(dbLimitsMap)) {
          const email = rawEmail.trim().toLowerCase();
          if (!email || isAdminEmail(email) || !v || typeof v !== 'object') continue;
          const acc = accountsByEmail.get(email);
          if (acc) {
            applyLimitSnapshotIfNewer(acc, v, false);
          }
        }
      }

      if (dbOrdersRaw) {
        try {
          const parsedOrders = JSON.parse(dbOrdersRaw) as TopUpOrder[];
          if (Array.isArray(parsedOrders)) {
            topupOrders.splice(0, topupOrders.length, ...parsedOrders.slice(-300));
          }
        } catch {
          // Ignore malformed orders snapshot
        }
      }

      if (dbLiveCfgRaw) {
        try {
          const parsed = JSON.parse(dbLiveCfgRaw) as {
            adminOnline24h?: boolean;
            upstreamLimitTotal?: number;
            upstreamLimitUsed?: number;
            upstreamLimitRemaining?: number | null;
            upstreamLimitSyncedAt?: string;
            nexaSessionCookie?: string;
            nexaHomeUsername?: string;
            nexaHomePasswordEnc?: string;
          };
          if (typeof parsed.adminOnline24h === 'boolean') {
            globalConfig.adminOnline24h = parsed.adminOnline24h;
            globalConfig.aiAutoReplyEnabled = !parsed.adminOnline24h;
          }
          if (Number.isFinite(parsed.upstreamLimitTotal) && Number(parsed.upstreamLimitTotal) >= 0) {
            globalConfig.upstreamLimitTotal = Math.floor(Number(parsed.upstreamLimitTotal));
          }
          if (Number.isFinite(parsed.upstreamLimitUsed) && Number(parsed.upstreamLimitUsed) >= 0) {
            globalConfig.upstreamLimitUsed = Math.floor(Number(parsed.upstreamLimitUsed));
          }
          if (
            typeof parsed.upstreamLimitRemaining === 'number' &&
            Number.isFinite(parsed.upstreamLimitRemaining) &&
            parsed.upstreamLimitRemaining >= 0
          ) {
            globalConfig.upstreamLimitRemaining = Math.floor(parsed.upstreamLimitRemaining);
          }
          if (typeof parsed.upstreamLimitSyncedAt === 'string') {
            globalConfig.upstreamLimitSyncedAt = parsed.upstreamLimitSyncedAt;
          }
          if (typeof parsed.nexaSessionCookie === 'string') {
            globalConfig.nexaSessionCookie = parsed.nexaSessionCookie;
          }
          if (typeof parsed.nexaHomeUsername === 'string') {
            globalConfig.nexaHomeUsername = parsed.nexaHomeUsername;
          }
          if (typeof parsed.nexaHomePasswordEnc === 'string') {
            globalConfig.nexaHomePasswordEnc = parsed.nexaHomePasswordEnc;
          }
        } catch {
          // Ignore malformed live config
        }
      }

      if (dbLastSync && dbLastSync !== lastCatalogSyncAt) {
        const dbEndpointsRaw = await getAppSetting('synced_nexa_endpoints');
        if (dbEndpointsRaw) {
          try {
            const parsedEps = JSON.parse(dbEndpointsRaw) as NexaEndpointDef[];
            if (Array.isArray(parsedEps) && parsedEps.length > 0) {
              const byId = new Map<string, NexaEndpointDef>();
              for (const ep of NEXA_ENDPOINTS) byId.set(ep.id, ep);
              for (const ep of parsedEps) {
                if (ep && typeof ep.id === 'string' && typeof ep.path === 'string') {
                  byId.set(ep.id, ep);
                }
              }
              rebuildEndpointCatalog(Array.from(byId.values()));
              responseCache.clear();
            }
          } catch {
            // Ignore malformed endpoints snapshot
          }
        }
        lastCatalogSyncAt = dbLastSync;
      }

      lastSharedConfigSyncMs = Date.now();
    } catch {
      // Keep last known good in-memory config on transient DB errors
    } finally {
      sharedConfigSyncPromise = null;
    }
  })();

  return sharedConfigSyncPromise;
}

const CHAT_NOTIF_SYNC_TTL_MS = 4000;
let lastChatNotifSyncMs = 0;
let chatNotifSyncPromise: Promise<void> | null = null;

async function refreshChatsAndNotifsIfStale(force = false): Promise<void> {
  if (!isSqlConfigured()) return;
  if (!force && Date.now() - lastChatNotifSyncMs < CHAT_NOTIF_SYNC_TTL_MS) return;
  if (chatNotifSyncPromise) return chatNotifSyncPromise;

  chatNotifSyncPromise = (async () => {
    try {
      const [dbChats, dbNotifs] = await Promise.all([listDbChatMessages(), listDbNotifications()]);
      chatMessages.splice(
        0,
        chatMessages.length,
        ...dbChats.slice(-600).map((m) => ({
          id: m.id,
          threadEmail: m.threadEmail,
          senderRole:
            m.senderRole === 'admin'
              ? ('admin' as const)
              : m.senderRole === 'ai'
              ? ('ai' as const)
              : ('user' as const),
          senderEmail: m.senderEmail,
          senderName: m.senderName,
          text: m.text,
          createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
          readByAdmin: Boolean(m.readByAdmin),
          readByUser: Boolean(m.readByUser),
        }))
      );
      notifications.splice(
        0,
        notifications.length,
        ...dbNotifs.slice(-600).map((n): AppNotification => ({
          id: n.id,
          recipient: n.recipient,
          title: n.title,
          body: n.body,
          type:
            n.type === 'chat' || n.type === 'topup' || n.type === 'purchase_request'
              ? n.type
              : 'system',
          read: Boolean(n.read),
          createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : new Date().toISOString(),
        }))
      );
      lastChatNotifSyncMs = Date.now();
    } catch {
      // Keep last cached chats/notifications on transient DB error
    } finally {
      chatNotifSyncPromise = null;
    }
  })();

  return chatNotifSyncPromise;
}

function syncAccountToDb(acc: StoredAccount): void {
  if (!isSqlConfigured()) return;
  void upsertDbUser({
    id: acc.id,
    email: acc.email,
    name: acc.name,
    provider: acc.provider,
    emailVerified: acc.emailVerified,
    role: acc.role,
    isAdmin: acc.isAdmin,
    apiKey: acc.apiKey,
    channelJoined: acc.channelJoined,
    totalRequests: acc.totalRequests,
    passwordHash: acc.passwordHash,
    lastSeenAt: acc.lastSeenAt,
  }).catch(() => {});
}

// Load Firebase web config public API key for stateless ID token verification (no IAM needed)
function getFirebaseWebApiKey(): string | null {
  const envKey = (
    process.env.FIREBASE_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    ''
  ).trim();
  if (envKey) return envKey;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed && typeof parsed.apiKey === 'string' && parsed.apiKey.trim()) {
        return parsed.apiKey.trim();
      }
    }
  } catch {
    // Ignore read error
  }
  return null;
}

function cleanEnvSecret(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .replace(/^(['"])(.*)\1$/, '$2')
    .trim();
}

function getGmailSmtpConfig(): {
  user: string;
  appPassword: string;
  senderName: string;
} | null {
  const rawUser = cleanEnvSecret(process.env.GMAIL_USER || process.env.ADMIN_EMAIL)
    .replace(/[\r\n]/g, '')
    .trim()
    .toLowerCase();
  // Strip spaces because Google displays 16-char App Passwords in groups of 4
  const appPassword = cleanEnvSecret(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');
  if (!rawUser || !isValidEmail(rawUser) || appPassword.length < 12) return null;
  const senderName = (cleanEnvSecret(process.env.GMAIL_SENDER_NAME) || 'GalaxyHub Tools')
    .replace(/[\r\n<>"]/g, '')
    .trim()
    .slice(0, 60);
  return { user: rawUser, appPassword, senderName: senderName || 'GalaxyHub Tools' };
}

// Email provider check (Gmail SMTP via Google App Password — no custom domain required)
function getEmailProvider(): 'gmail-smtp' | 'none' {
  return getGmailSmtpConfig() ? 'gmail-smtp' : 'none';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

// Strict Gmail validation for new registrations: exact @gmail.com ASCII domain, no + aliases, valid Gmail username
function isStrictGmailEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (clean.length > 120) return false;
  const parts = clean.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (domain !== 'gmail.com') return false;
  if (local.includes('+') || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return false;
  }
  if (!/^[a-z0-9.]+$/.test(local)) return false;
  const stripped = local.replace(/\./g, '');
  return stripped.length >= 6 && stripped.length <= 30;
}

function canonicalizeEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  const parts = clean.split('@');
  if (parts.length !== 2) return clean;
  const [local, domain] = parts;
  if (domain === 'gmail.com') {
    const base = local.split('+')[0].replace(/\./g, '');
    return `${base}@gmail.com`;
  }
  return clean;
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

function hashOtp(email: string, code: string, jti = ''): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`otp:${email.toLowerCase()}:${jti}:${code}`)
    .digest('hex');
}

function signOtpChallengeToken(payload: OtpChallengePayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`otp-challenge:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyOtpChallengeToken(token: string): OtpChallengePayload | null {
  try {
    const dot = token.indexOf('.');
    if (dot === -1) return null;
    const encoded = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`otp-challenge:${encoded}`)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as OtpChallengePayload;
    if (
      !parsed ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.purpose !== 'string' ||
      typeof parsed.codeHash !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface MediaTokenPayload {
  e: string;
  id: string;
  pq: string;
  exp: number;
}

function buildMediaParamsDigest(endpointId: string, paramsObj: Record<string, string>): string {
  const keys = Object.keys(paramsObj).sort();
  const canonical = keys.map((k) => `${k}=${paramsObj[k]}`).join('&');
  return crypto.createHash('sha256').update(`${endpointId}:${canonical}`).digest('base64url').slice(0, 16);
}

function signMediaToken(email: string, endpointId: string, paramsObj: Record<string, string>): string {
  const payload: MediaTokenPayload = {
    e: email.trim().toLowerCase(),
    id: endpointId,
    pq: buildMediaParamsDigest(endpointId, paramsObj),
    exp: Date.now() + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`media:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyMediaToken(
  token: string,
  endpointId: string,
  paramsObj: Record<string, string>
): string | null {
  try {
    const dot = token.indexOf('.');
    if (dot === -1) return null;
    const encoded = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`media:${encoded}`)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as MediaTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    if (parsed.id !== endpointId) return null;
    if (parsed.pq !== buildMediaParamsDigest(endpointId, paramsObj)) return null;
    if (!parsed.e || !isValidEmail(parsed.e)) return null;
    return parsed.e.toLowerCase();
  } catch {
    return null;
  }
}

// (Visual OTP removed: all OTP verification codes are sent strictly via email)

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
const VAULT_COOKIE_NAME = 'gh_vault';
const VAULT_MAX_AGE_SEC = 365 * 24 * 60 * 60;

interface VaultEntry {
  id: string;
  email: string;
  name: string;
  ph: string; // scrypt passwordHash
  ak: string; // galaxyhub bot apiKey
  nk?: string; // external endpoint apiKey
  cj?: boolean; // channelJoined
  ca: string; // createdAt ISO
  tr: number; // totalRequests
}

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
  res.append(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE_SEC}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.append(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function readVaultEntries(req: Request): VaultEntry[] {
  try {
    const token = readCookie(req, VAULT_COOKIE_NAME);
    if (!token) return [];
    const dot = token.indexOf('.');
    if (dot === -1) return [];
    const encoded = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`vault:${encoded}`)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return [];
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VaultEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as VaultEntry).email === 'string' &&
        typeof (item as VaultEntry).ph === 'string' &&
        isValidEmail((item as VaultEntry).email)
    );
  } catch {
    return [];
  }
}

function writeVaultEntries(res: Response, entries: VaultEntry[]): void {
  const trimmed = entries.slice(-5);
  if (trimmed.length === 0) {
    res.append(
      'Set-Cookie',
      `${VAULT_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
    return;
  }
  const encoded = Buffer.from(JSON.stringify(trimmed)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`vault:${encoded}`)
    .digest('base64url');
  const value = `${encoded}.${sig}`;
  if (value.length > 3800) {
    // Keep only the most recent entries to stay safely under 4KB cookie limit
    writeVaultEntries(res, trimmed.slice(1));
    return;
  }
  res.append(
    'Set-Cookie',
    `${VAULT_COOKIE_NAME}=${encodeURIComponent(value)}; Path=/; Max-Age=${VAULT_MAX_AGE_SEC}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function hydrateAccountFromVault(req: Request, email: string): StoredAccount | undefined {
  const normalized = email.trim().toLowerCase();
  if (deletedEmails.has(normalized)) return undefined;
  const existing = accountsByEmail.get(normalized);
  if (existing) return existing;
  const entries = readVaultEntries(req);
  const found = entries.find((e) => e.email.toLowerCase() === normalized);
  if (!found) return undefined;
  const admin = isAdminEmail(normalized);
  const restored: StoredAccount = {
    id: found.id || `usr_${crypto.randomBytes(10).toString('hex')}`,
    email: normalized,
    name: (found.name || normalized.split('@')[0]).slice(0, 64),
    provider: 'email-otp',
    emailVerified: true,
    role: admin ? 'admin' : 'user',
    isAdmin: admin,
    apiKey: found.ak || generateApiKey(normalized),
    nexaApiKey: typeof found.nk === 'string' ? found.nk.slice(0, 160) : '',
    channelJoined: admin ? true : Boolean(found.cj),
    limitBalance: admin ? 999999 : globalConfig.defaultSignupLimit,
    totalLimitUsed: 0,
    createdAt: typeof found.ca === 'string' ? found.ca : new Date().toISOString(),
    totalRequests: Number.isFinite(found.tr) ? Number(found.tr) : 0,
    passwordHash: found.ph,
  };
  accountsByEmail.set(normalized, restored);
  if (restored.apiKey && !revokedApiKeys.has(restored.apiKey)) {
    apiKeysToEmail.set(restored.apiKey, normalized);
  }
  flushStoreSync();
  return restored;
}

function persistAccountToVault(req: Request, res: Response, acc: StoredAccount): void {
  if (acc.provider !== 'email-otp' || !acc.passwordHash) return;
  const current = readVaultEntries(req).filter((e) => e.email.toLowerCase() !== acc.email.toLowerCase());
  current.push({
    id: acc.id,
    email: acc.email.toLowerCase(),
    name: acc.name.slice(0, 64),
    ph: acc.passwordHash,
    ak: acc.apiKey,
    nk: acc.nexaApiKey ? acc.nexaApiKey.slice(0, 160) : undefined,
    cj: Boolean(acc.channelJoined),
    ca: acc.createdAt,
    tr: acc.totalRequests || 0,
  });
  writeVaultEntries(res, current);
}

function removeAccountFromVault(req: Request, res: Response, email: string): void {
  const normalized = email.trim().toLowerCase();
  const next = readVaultEntries(req).filter((e) => e.email.toLowerCase() !== normalized);
  writeVaultEntries(res, next);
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

// Send real HTML OTP email strictly to the user's inbox via Gmail SMTP (App Password)
async function sendVerificationEmail(
  toEmail: string,
  code: string,
  name?: string,
  purpose: 'register' | 'reset' = 'register'
): Promise<void> {
  const safeName = (name || 'Developer')
    .replace(/[\r\n]/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .slice(0, 60);
  const titleText =
    purpose === 'reset' ? 'Reset Password Akun GalaxyHub' : 'Kode Verifikasi GalaxyHub Tools';
  const subject = `${code} — ${titleText}`;
  const intro =
    purpose === 'reset'
      ? `Halo ${safeName}, masukkan kode 6 digit ini untuk membuat password baru akun GalaxyHub Anda.`
      : `Halo ${safeName}, masukkan kode 6 digit berikut untuk memverifikasi alamat email Anda.`;
  const textBody = `${intro}\n\nKode: ${code}\n\nBerlaku selama 10 menit. Jangan bagikan kode ini ke siapa pun.\n\nSalam hangat,\nWahyu Ramadhan — GalaxyHub`;
  const htmlBody = `
    <div style="background:#FAF8F3;color:#0A0A0A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:36px 20px;">
      <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:3px solid #0A0A0A;box-shadow:6px 6px 0 #0A0A0A;padding:32px;">
        <div style="display:inline-block;background:#0A0A0A;color:#FAF8F3;padding:6px 12px;font-size:16px;font-weight:800;margin-bottom:16px;">GALAXYHUB</div>
        <h2 style="font-size:20px;margin:0 0 10px 0;">${titleText}</h2>
        <p style="font-size:14px;color:#35332E;margin:0 0 24px 0;">${intro}</p>
        <div style="background:#FAF8F3;border:2px solid #0A0A0A;padding:20px;text-align:center;margin-bottom:24px;">
          <span style="font-family:'Courier New',monospace;font-size:34px;font-weight:800;letter-spacing:0.28em;color:#D61F26;">${code}</span>
        </div>
        <p style="font-size:13px;color:#52504A;line-height:1.5;margin:0 0 20px 0;">
          Kode berlaku selama <strong>10 menit</strong>. Abaikan email ini jika Anda tidak merasa memintanya.
        </p>
        <div style="border-top:2px solid #0A0A0A;padding-top:16px;font-size:12px;color:#52504A;">
          Dikembangkan oleh Wahyu Ramadhan · wahyuramadhandev@gmail.com
        </div>
      </div>
    </div>
  `;

  const gmail = getGmailSmtpConfig();
  if (!gmail) {
    throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmail.user,
      pass: gmail.appPassword,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 12000,
  });

  try {
    await transporter.sendMail({
      from: { name: gmail.senderName, address: gmail.user },
      to: toEmail,
      subject: subject.replace(/[\r\n]/g, ' '),
      text: textBody,
      html: htmlBody,
    });
  } catch (err) {
    const smtpErr = err as Error & { code?: string; responseCode?: number; response?: string };
    const rawMsg = String(smtpErr?.response || smtpErr?.message || 'Gmail SMTP error');
    const code = String(smtpErr?.code || '');
    const respCode = Number(smtpErr?.responseCode || 0);

    if (
      code === 'EAUTH' ||
      respCode === 535 ||
      respCode === 534 ||
      /invalid login|username and password not accepted|badcredentials|application-specific password/i.test(
        rawMsg
      )
    ) {
      throw new Error(
        'GMAIL_USER atau GMAIL_APP_PASSWORD tidak valid. Pastikan Verifikasi 2 Langkah aktif dan gunakan Sandi Aplikasi (App Password) 16 karakter dari myaccount.google.com/apppasswords, lalu Redeploy.'
      );
    }
    if (
      respCode === 454 ||
      respCode === 550 ||
      /daily user sending limit|sending limit exceeded|too many login attempts|try again later/i.test(
        rawMsg
      )
    ) {
      throw new Error(
        'Batas kirim harian Gmail SMTP (500 email/hari) sementara tercapai. Silakan coba lagi beberapa saat.'
      );
    }
    if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET') {
      throw new Error('Koneksi ke server email Gmail SMTP timeout. Silakan coba kirim ulang.');
    }
    throw new Error(`Gagal mengirim email OTP via Gmail SMTP: ${rawMsg.slice(0, 150)}`);
  } finally {
    transporter.close();
  }
}

function publicAccount(acc: StoredAccount): SessionUser {
  const admin = isAdminEmail(acc.email);
  return {
    id: acc.id,
    email: acc.email,
    name: acc.name,
    provider: acc.provider,
    emailVerified: acc.emailVerified,
    role: admin ? 'admin' : 'user',
    isAdmin: admin,
    apiKey: acc.apiKey,
    nexaApiKey: admin ? getEffectiveGlobalApiKey() || acc.nexaApiKey || '' : '',
    channelJoined: admin ? true : Boolean(acc.channelJoined),
    limitBalance: admin ? 999999 : Math.max(0, Math.floor(acc.limitBalance ?? globalConfig.defaultSignupLimit)),
    totalLimitUsed: Math.max(0, Math.floor(acc.totalLimitUsed ?? 0)),
    limitVersion: admin ? 0 : Math.max(0, Math.floor(acc.limitVersion ?? limitVersionByEmail.get(acc.email.toLowerCase()) ?? 0)),
    limitUpdatedAt: admin ? 0 : Number(acc.limitUpdatedAt ?? 0),
    createdAt: acc.createdAt,
    totalRequests: acc.totalRequests,
    globalKeyReady: Boolean(getEffectiveGlobalApiKey()),
    adminOnline24h: globalConfig.adminOnline24h,
    aiAutoReplyEnabled: globalConfig.aiAutoReplyEnabled,
  };
}

function getOrCreateAccount(
  email: string,
  name: string,
  provider: 'email-otp' | 'google',
  persistNow = false,
  options?: { skipDbSync?: boolean; passwordHash?: string }
): StoredAccount {
  const key = email.toLowerCase();
  deletedEmails.delete(key);
  const admin = isAdminEmail(key);
  const existing = accountsByEmail.get(key);
  if (existing) {
    existing.emailVerified = true;
    existing.role = admin ? 'admin' : 'user';
    existing.isAdmin = admin;
    if (options?.passwordHash) {
      existing.passwordHash = options.passwordHash;
    }
    if (admin) {
      existing.channelJoined = true;
      existing.limitBalance = 999999;
    }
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
    role: admin ? 'admin' : 'user',
    isAdmin: admin,
    apiKey,
    nexaApiKey: '',
    channelJoined: admin,
    limitBalance: admin ? 999999 : globalConfig.defaultSignupLimit,
    totalLimitUsed: 0,
    createdAt: new Date().toISOString(),
    totalRequests: 0,
    passwordHash: options?.passwordHash,
  };
  accountsByEmail.set(key, created);
  apiKeysToEmail.set(apiKey, key);
  if (persistNow) flushStoreSync();
  else schedulePersist();
  if (!options?.skipDbSync) {
    syncAccountToDb(created);
  }
  return created;
}

// Verify Firebase ID token cryptographically via Node crypto RS256 (Google x509 certs) with Identity Toolkit REST fallback
async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string; name: string; emailVerified: boolean } | null> {
  if (!isJwtFormat(idToken)) return null;
  const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex');
  const now = Date.now();
  const cached = firebaseTokenCache.get(tokenHash);
  if (cached && cached.expiresAt > now) {
    return cached.user;
  }

  let verified = await verifyFirebaseIdTokenLocally(idToken);

  if (!verified) {
    const apiKey = getFirebaseWebApiKey();
    if (apiKey) {
      try {
        const lookupResp = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          }
        );
        if (lookupResp.ok) {
          const payload = (await lookupResp.json()) as {
            users?: Array<{
              localId?: string;
              email?: string;
              displayName?: string;
              emailVerified?: boolean;
              disabled?: boolean;
              providerUserInfo?: Array<{ providerId?: string }>;
            }>;
          };
          const fbRecord = payload.users?.[0];
          if (fbRecord && !fbRecord.disabled && fbRecord.localId && fbRecord.email) {
            const hasGoogle = Array.isArray(fbRecord.providerUserInfo)
              ? fbRecord.providerUserInfo.some((p) => p.providerId === 'google.com')
              : false;
            verified = {
              uid: fbRecord.localId,
              email: fbRecord.email.toLowerCase(),
              name: fbRecord.displayName || fbRecord.email.split('@')[0],
              emailVerified: Boolean(fbRecord.emailVerified || hasGoogle),
            };
          }
        }
      } catch (lookupErr) {
        console.error('Identity Toolkit lookup fallback failed:', lookupErr);
      }
    }
  }

  if (verified && verified.emailVerified) {
    if (firebaseTokenCache.size > 500) {
      const firstKey = firebaseTokenCache.keys().next().value;
      if (firstKey) firebaseTokenCache.delete(firstKey);
    }
    firebaseTokenCache.set(tokenHash, { user: verified, expiresAt: now + 5 * 60 * 1000 });
  }

  return verified;
}

interface AuthedRequest extends Request {
  authedUser?: SessionUser;
  verifiedMediaPlayback?: boolean;
}

// Shared helper: find existing verified account across memory, vault cookie, and PostgreSQL (including atomic limits)
async function resolveExistingAccount(req: Request | undefined, email: string): Promise<StoredAccount | undefined> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || deletedEmails.has(normalized)) return undefined;
  const canonicalTarget = canonicalizeEmail(normalized);

  if (isSqlConfigured()) {
    let dbRow: Awaited<ReturnType<typeof getDbUserByEmail>> = null;
    try {
      dbRow = await getDbUserByEmail(normalized);
      // Fallback: detect dot-alias duplicates for Gmail accounts (e.g. b.u.d.i@gmail.com vs budi@gmail.com)
      if (!dbRow && normalized.endsWith('@gmail.com') && canonicalTarget !== normalized) {
        dbRow = await getDbUserByEmail(canonicalTarget);
      }
      if (!dbRow && normalized.endsWith('@gmail.com')) {
        const allUsers = await listDbUsers();
        dbRow = allUsers.find((u) => canonicalizeEmail(u.email) === canonicalTarget) || null;
      }
    } catch {
      // Transient DB error: preserve cached account if present, otherwise signal 503 instead of false 401 logout!
      const cached = accountsByEmail.get(normalized);
      if (cached) return cached;
      throw new DbUnavailableError();
    }

    if (dbRow) {
      const actualEmail = dbRow.email.trim().toLowerCase();
      const admin = isAdminEmail(actualEmail);
      const lim = admin ? null : await getAtomicUserLimit(actualEmail).catch(() => null);
      const existing = accountsByEmail.get(actualEmail);
      if (existing) {
        existing.name = dbRow.name || existing.name;
        existing.channelJoined = admin ? true : Boolean(dbRow.channelJoined || existing.channelJoined);
        existing.totalRequests = Math.max(existing.totalRequests || 0, Number(dbRow.totalRequests || 0));
        if (!existing.passwordHash && dbRow.passwordHash) {
          existing.passwordHash = dbRow.passwordHash;
        }
        if (!admin && lim) {
          applyLimitSnapshotIfNewer(existing, lim, false);
        }
        return existing;
      }
      const restored: StoredAccount = {
        id: dbRow.userId,
        email: actualEmail,
        name: dbRow.name || actualEmail.split('@')[0],
        provider: dbRow.provider === 'google' ? 'google' : 'email-otp',
        emailVerified: Boolean(dbRow.emailVerified),
        role: admin ? 'admin' : 'user',
        isAdmin: admin,
        apiKey: dbRow.apiKey || generateApiKey(actualEmail),
        nexaApiKey: '',
        channelJoined: admin ? true : Boolean(dbRow.channelJoined),
        limitBalance: admin ? 999999 : lim ? lim.limitBalance : globalConfig.defaultSignupLimit,
        totalLimitUsed: admin ? 0 : lim ? lim.totalLimitUsed : 0,
        limitVersion: admin ? 0 : lim ? lim.version : 0,
        limitUpdatedAt: admin ? 0 : lim ? lim.updatedAt : 0,
        createdAt: dbRow.createdAt ? new Date(dbRow.createdAt).toISOString() : new Date().toISOString(),
        totalRequests: Number(dbRow.totalRequests || 0),
        passwordHash: dbRow.passwordHash || undefined,
        lastSeenAt: Number(dbRow.lastSeenAt || 0),
      };
      if (!admin && lim) {
        limitVersionByEmail.set(actualEmail, lim.version);
      }
      accountsByEmail.set(actualEmail, restored);
      if (restored.apiKey && !revokedApiKeys.has(restored.apiKey)) {
        apiKeysToEmail.set(restored.apiKey, actualEmail);
      }
      return restored;
    }
    return undefined;
  }

  for (const [k, v] of accountsByEmail.entries()) {
    if (canonicalizeEmail(k) === canonicalTarget) return v;
  }
  return req ? hydrateAccountFromVault(req, normalized) : undefined;
}

// Middleware: requires valid personal API key, verified HttpOnly cookie, verified Bearer token, or short-lived raw media token
async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    // 0. Check signed short-lived raw media playback token (mt) strictly for GET /proxy?id=...&raw=1
    if (req.method === 'GET' && req.query.raw === '1' && typeof req.query.mt === 'string' && typeof req.query.id === 'string') {
      const ep = NEXA_ENDPOINT_MAP.get(String(req.query.id).trim());
      if (ep) {
        const paramsObj: Record<string, string> = {};
        for (const p of ep.params) {
          if (req.query[p.name] !== undefined) {
            const v = String(req.query[p.name]).trim().slice(0, 2000);
            if (v !== '') paramsObj[p.name] = v;
          }
        }
        const mediaEmail = verifyMediaToken(req.query.mt.trim(), ep.id, paramsObj);
        if (mediaEmail) {
          const mediaAcc = await resolveExistingAccount(req, mediaEmail);
          if (mediaAcc && mediaAcc.emailVerified) {
            req.verifiedMediaPlayback = true;
            req.authedUser = publicAccount(mediaAcc);
            next();
            return;
          }
        }
      }
    }

    // 1. Check personal API key (header x-api-key or query apikey for WhatsApp/Telegram bots)
    const queryApiKey = typeof req.query.apikey === 'string' ? req.query.apikey.trim() : '';
    const headerApiKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
    const providedApiKey = headerApiKey || queryApiKey;
    if (providedApiKey && providedApiKey.length >= 8 && !revokedApiKeys.has(providedApiKey)) {
      const mappedEmail =
        apiKeysToEmail.get(providedApiKey) ||
        (providedApiKey.startsWith('glx_') ? verifySignedApiKey(providedApiKey) : null);
      if (mappedEmail && !deletedEmails.has(mappedEmail.toLowerCase())) {
        const existingAcc = await resolveExistingAccount(req, mappedEmail);
        if (existingAcc && existingAcc.emailVerified) {
          existingAcc.totalRequests += 1;
          schedulePersist();
          req.authedUser = publicAccount(existingAcc);
          next();
          return;
        }
        // Only recreate if key passed cryptographic HMAC verification AND PostgreSQL is not configured (or admin)
        if (!existingAcc && (!isSqlConfigured() || isAdminEmail(mappedEmail)) && verifySignedApiKey(providedApiKey)) {
          const acc = getOrCreateAccount(mappedEmail, mappedEmail.split('@')[0], 'email-otp', true);
          acc.apiKey = providedApiKey;
          apiKeysToEmail.set(providedApiKey, mappedEmail);
          acc.totalRequests += 1;
          req.authedUser = publicAccount(acc);
          next();
          return;
        }
      }
    }

    // 2. Check HttpOnly signed session cookie
    const cookieToken = readCookie(req, SESSION_COOKIE_NAME);
    if (cookieToken) {
      const cookieSession = verifySessionToken(cookieToken);
      if (cookieSession && cookieSession.emailVerified && isSafeCookieMutation(req)) {
        const emailLower = cookieSession.email.toLowerCase();
        const acc = await resolveExistingAccount(req, emailLower);
        if (acc) {
          markUserOnline(acc.email);
          req.authedUser = publicAccount(acc);
          next();
          return;
        }
        // Admin or non-SQL fallback (never resurrect permanently deleted regular users when SQL is active)
        if ((isAdminEmail(emailLower) || (!isSqlConfigured() && cookieSession.provider === 'google')) && !deletedEmails.has(emailLower)) {
          const hydrated = getOrCreateAccount(cookieSession.email, cookieSession.name, cookieSession.provider);
          markUserOnline(hydrated.email);
          req.authedUser = publicAccount(hydrated);
          next();
          return;
        }
      }
    }

    // 3. Check Authorization: Bearer <token>
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (bearerToken) {
      const otpSession = verifySessionToken(bearerToken);
      if (otpSession && otpSession.emailVerified) {
        const emailLower = otpSession.email.toLowerCase();
        let acc = await resolveExistingAccount(req, emailLower);
        if (!acc && (isAdminEmail(emailLower) || !isSqlConfigured()) && !deletedEmails.has(emailLower)) {
          acc = getOrCreateAccount(otpSession.email, otpSession.name, otpSession.provider);
        }
        if (acc) {
          markUserOnline(acc.email);
          req.authedUser = publicAccount(acc);
          next();
          return;
        }
      }

      if (isJwtFormat(bearerToken)) {
        const fbUser = await verifyFirebaseIdToken(bearerToken);
        if (fbUser && fbUser.emailVerified) {
          const fbEmail = fbUser.email.toLowerCase();
          const acc = await resolveExistingAccount(req, fbEmail);
          if (acc && acc.emailVerified) {
            markUserOnline(acc.email);
            req.authedUser = publicAccount(acc);
            next();
            return;
          }
          // Block unverified direct-API Firebase logins until OTP registration completes via /api/auth/google
        }
      }
    }

    if (!bearerToken && !cookieToken && !providedApiKey) {
      res.status(401).json({
        error: 'Autentikasi diperlukan. Silakan daftar atau login dengan email terverifikasi.',
      });
      return;
    }

    res.status(401).json({
      error: 'Sesi berakhir atau akun tidak ditemukan. Silakan login kembali.',
    });
  } catch (err) {
    if (err instanceof DbUnavailableError) {
      res.status(503).json({
        code: 'DB_UNAVAILABLE',
        error: 'Database sedang sibuk. Sesi Anda tetap aman, silakan coba lagi sebentar.',
      });
      return;
    }
    res.status(401).json({ error: 'Gagal memverifikasi sesi pengguna.' });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authedUser || !isAdminEmail(req.authedUser.email)) {
    res.status(403).json({ error: 'Akses ditolak. Khusus Admin/Pemilik website.' });
    return;
  }
  next();
}

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  // Minimal safe security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Lazily hydrate accounts, chats, notifications, and settings from PostgreSQL on first API hit
  app.use('/api', async (_req, _res, next) => {
    await ensureDbHydrated();
    next();
  });

  // Public status (reveals only boolean configuration flags, never secrets)
  app.get('/api/auth/status', async (_req, res) => {
    await refreshSharedServerConfigIfStale();
    setNoStoreHeaders(res);
    const emailProvider = getEmailProvider();
    const envAdminSet = (process.env.ADMIN_PASSWORD || '').trim().length >= 6;
    res.json({
      ok: true,
      emailProviderConfigured: emailProvider !== 'none',
      emailProvider,
      firebaseEnabled: Boolean(getFirebaseWebApiKey()),
      totalEndpoints: dynamicEndpoints.length,
      totalCategories: dynamicFolders.length,
      globalKeyReady: Boolean(getEffectiveGlobalApiKey()),
      adminOnline24h: globalConfig.adminOnline24h,
      aiAutoReplyEnabled: globalConfig.aiAutoReplyEnabled,
      adminEmail: getAdminEmail(),
      adminPasswordConfigured: envAdminSet || Boolean(claimedAdminPasswordHash),
      databaseConnected: isSqlConfigured(),
      databaseProvider: getDatabaseProvider(),
      lastSyncAt: lastCatalogSyncAt || null,
    });
  });

  // Real-time Admin Online 24H, AI Auto-Reply, Global Server Key readiness, & Catalog version
  app.get('/api/status/admin-live', async (_req, res) => {
    await refreshSharedServerConfigIfStale();
    setNoStoreHeaders(res);
    res.json({
      ok: true,
      adminOnline24h: globalConfig.adminOnline24h,
      aiAutoReplyEnabled: globalConfig.aiAutoReplyEnabled,
      globalKeyReady: Boolean(getEffectiveGlobalApiKey()),
      totalEndpoints: dynamicEndpoints.length,
      totalCategories: dynamicFolders.length,
      lastSyncAt: lastCatalogSyncAt || null,
    });
  });

  // Helper: find existing verified account across in-memory cache, vault cookie, and PostgreSQL (with saved limits)
  async function findExistingAccount(req: Request, email: string): Promise<StoredAccount | undefined> {
    return resolveExistingAccount(req, email);
  }

  function pruneOtpCaches(now: number): void {
    for (const [jti, exp] of consumedOtpJtis.entries()) {
      if (now > exp) {
        consumedOtpJtis.delete(jti);
        otpAttemptsByJti.delete(jti);
      }
    }
  }

  async function issueOtpChallenge(
    req: Request,
    normalizedEmail: string,
    otpPurpose: 'register' | 'reset' | 'google-register',
    displayName?: string,
    allowReuseWithinCooldown = false
  ): Promise<
    | {
        ok: true;
        otpToken: string;
        message: string;
        expiresInSeconds: number;
        cooldownSeconds: number;
      }
    | { ok: false; status: number; error: string; code?: string; cooldownSeconds?: number }
  > {
    const now = Date.now();
    const hourMs = 60 * 60 * 1000;
    pruneOtpCaches(now);

    const prev = otpByEmail.get(normalizedEmail);
    if (prev) {
      const waitSec = Math.ceil((60_000 - (now - prev.lastSentAt)) / 1000);
      if (waitSec > 0) {
        if (
          allowReuseWithinCooldown &&
          prev.purpose === otpPurpose &&
          now < prev.expiresAt &&
          !consumedOtpJtis.has(prev.jti)
        ) {
          return {
            ok: true,
            otpToken: prev.otpToken,
            expiresInSeconds: Math.max(30, Math.ceil((prev.expiresAt - now) / 1000)),
            cooldownSeconds: waitSec,
            message: `Kode verifikasi 6 digit telah dikirim ke ${normalizedEmail}. Cek inbox atau folder spam.`,
          };
        }
        return {
          ok: false,
          status: 429,
          cooldownSeconds: waitSec,
          error: `Tunggu ${waitSec} detik sebelum mengirim ulang kode.`,
        };
      }
      if (now - prev.windowStart < hourMs && prev.sendCountHour >= 6) {
        return {
          ok: false,
          status: 429,
          error: 'Batas maksimal permintaan kode per jam tercapai demi keamanan akun. Silakan tunggu beberapa saat.',
        };
      }
    }

    const provider = getEmailProvider();
    if (provider === 'none') {
      return {
        ok: false,
        status: 503,
        code: 'EMAIL_NOT_CONFIGURED',
        error:
          'Server email OTP belum dikonfigurasi. Isi GMAIL_USER dan GMAIL_APP_PASSWORD (Sandi Aplikasi 16 karakter dari myaccount.google.com/apppasswords) di Environment Variables Vercel agar kode OTP dikirim ke semua user.',
      };
    }

    const clientIp = req.ip || 'unknown';
    const ipRec = ipSendRate.get(clientIp);
    if (ipRec && now - ipRec.windowStart < hourMs && ipRec.count >= 20) {
      return {
        ok: false,
        status: 429,
        error: 'Terlalu banyak permintaan kode dari jaringan ini. Coba lagi nanti.',
      };
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const jti = crypto.randomBytes(10).toString('hex');
    const exp = now + 10 * 60 * 1000;
    const codeHash = hashOtp(normalizedEmail, code, jti);
    const otpToken = signOtpChallengeToken({
      jti,
      email: normalizedEmail,
      purpose: otpPurpose,
      codeHash,
      exp,
    });

    try {
      await sendVerificationEmail(
        normalizedEmail,
        code,
        displayName,
        otpPurpose === 'reset' ? 'reset' : 'register'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      return {
        ok: false,
        status: 502,
        code: 'EMAIL_DELIVERY_FAILED',
        error: msg || 'Gagal mengirim kode OTP ke email. Periksa konfigurasi email server.',
      };
    }

    otpByEmail.set(normalizedEmail, {
      jti,
      email: normalizedEmail,
      purpose: otpPurpose,
      codeHash,
      otpToken,
      expiresAt: exp,
      attempts: 0,
      lastSentAt: now,
      sendCountHour: prev && now - prev.windowStart < hourMs ? prev.sendCountHour + 1 : 1,
      windowStart: prev && now - prev.windowStart < hourMs ? prev.windowStart : now,
    });

    ipSendRate.set(clientIp, {
      count: ipRec && now - ipRec.windowStart < hourMs ? ipRec.count + 1 : 1,
      windowStart: ipRec && now - ipRec.windowStart < hourMs ? ipRec.windowStart : now,
    });

    return {
      ok: true,
      otpToken,
      expiresInSeconds: 600,
      cooldownSeconds: 60,
      message: `Kode verifikasi 6 digit telah dikirim ke email ${normalizedEmail}. Cek inbox atau folder spam.`,
    };
  }

  function verifyOtpChallenge(params: {
    req: Request;
    email: string;
    code: string;
    otpToken?: string;
    expectedPurpose: 'register' | 'reset' | 'google-register';
  }): { ok: true } | { ok: false; status: number; error: string } {
    const now = Date.now();
    pruneOtpCaches(now);

    const clientIp = params.req.ip || 'unknown';
    const verifyWindowMs = 15 * 60 * 1000;
    const ipRec = ipVerifyRate.get(clientIp);
    if (ipRec && now - ipRec.windowStart < verifyWindowMs && ipRec.count >= 25) {
      return {
        ok: false,
        status: 429,
        error: 'Terlalu banyak percobaan verifikasi dari jaringan ini. Tunggu beberapa menit.',
      };
    }

    const cleanCode = params.code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      return { ok: false, status: 400, error: 'Kode verifikasi harus berupa 6 digit angka.' };
    }

    const normalizedEmail = params.email.trim().toLowerCase();
    const rawToken = typeof params.otpToken === 'string' ? params.otpToken.trim() : '';

    if (rawToken) {
      const payload = verifyOtpChallengeToken(rawToken);
      if (!payload || payload.email !== normalizedEmail || payload.purpose !== params.expectedPurpose) {
        return { ok: false, status: 400, error: 'Token kode verifikasi tidak valid. Silakan kirim ulang kode baru.' };
      }
      if (now > payload.exp) {
        otpByEmail.delete(normalizedEmail);
        return { ok: false, status: 400, error: 'Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode baru.' };
      }
      if (consumedOtpJtis.has(payload.jti)) {
        return { ok: false, status: 400, error: 'Kode verifikasi sudah pernah digunakan. Silakan minta kode baru.' };
      }
      const attempts = otpAttemptsByJti.get(payload.jti) || 0;
      if (attempts >= 5) {
        return { ok: false, status: 429, error: 'Terlalu banyak percobaan salah. Silakan kirim ulang kode baru.' };
      }

      const candidateHash = hashOtp(normalizedEmail, cleanCode, payload.jti);
      if (!timingSafeHexEqual(candidateHash, payload.codeHash)) {
        const nextAttempts = attempts + 1;
        otpAttemptsByJti.set(payload.jti, nextAttempts);
        ipVerifyRate.set(clientIp, {
          count: ipRec && now - ipRec.windowStart < verifyWindowMs ? ipRec.count + 1 : 1,
          windowStart: ipRec && now - ipRec.windowStart < verifyWindowMs ? ipRec.windowStart : now,
        });
        return {
          ok: false,
          status: 400,
          error: `Kode verifikasi salah. Sisa percobaan: ${Math.max(0, 5 - nextAttempts)}.`,
        };
      }

      consumedOtpJtis.set(payload.jti, payload.exp);
      otpAttemptsByJti.delete(payload.jti);
      otpByEmail.delete(normalizedEmail);
      return { ok: true };
    }

    // Legacy single-instance memory fallback
    const record = otpByEmail.get(normalizedEmail);
    if (!record || record.purpose !== params.expectedPurpose) {
      return { ok: false, status: 400, error: 'Kode belum diminta atau sudah kedaluwarsa. Kirim ulang kode baru.' };
    }
    if (now > record.expiresAt) {
      otpByEmail.delete(normalizedEmail);
      return { ok: false, status: 400, error: 'Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode baru.' };
    }
    if (record.attempts >= 5) {
      otpByEmail.delete(normalizedEmail);
      return { ok: false, status: 429, error: 'Terlalu banyak percobaan salah. Silakan kirim ulang kode baru.' };
    }
    const candidateHash = hashOtp(normalizedEmail, cleanCode, record.jti);
    if (!timingSafeHexEqual(candidateHash, record.codeHash)) {
      record.attempts += 1;
      return {
        ok: false,
        status: 400,
        error: `Kode verifikasi salah. Sisa percobaan: ${Math.max(0, 5 - record.attempts)}.`,
      };
    }
    otpByEmail.delete(normalizedEmail);
    return { ok: true };
  }

  // Step 1: Send/Issue mandatory 6-digit OTP verification code (email or anti-bot visual fallback)
  app.post('/api/auth/send-otp', async (req: Request, res: Response) => {
    try {
      const { email, name, website, purpose, idToken } = req.body || {};
      const otpPurpose: 'register' | 'reset' | 'google-register' =
        purpose === 'reset'
          ? 'reset'
          : purpose === 'google-register'
          ? 'google-register'
          : 'register';

      if (typeof website === 'string' && website.trim().length > 0) {
        res.status(400).json({ error: 'Permintaan ditolak.' });
        return;
      }

      if (otpPurpose === 'google-register') {
        const rawToken = typeof idToken === 'string' ? idToken.trim() : '';
        if (!rawToken || !isJwtFormat(rawToken)) {
          res.status(400).json({ error: 'Sesi Google tidak valid. Silakan klik ulang tombol Google.' });
          return;
        }
        const fbUser = await verifyFirebaseIdToken(rawToken);
        if (!fbUser || !fbUser.email || !fbUser.emailVerified) {
          res.status(401).json({ error: 'Verifikasi akun Google gagal atau kedaluwarsa. Silakan ulangi login Google.' });
          return;
        }
        if (!isStrictGmailEmail(fbUser.email)) {
          res.status(400).json({
            code: 'GMAIL_ONLY',
            error: 'Pendaftaran wajib menggunakan akun Google asli berdomain @gmail.com (tanpa alias +).',
          });
          return;
        }
        const existingGoogle = await findExistingAccount(req, fbUser.email);
        if (existingGoogle) {
          res.status(409).json({
            code: 'ACCOUNT_EXISTS',
            error: 'Akun Google ini sudah terdaftar. Silakan langsung masuk.',
          });
          return;
        }
        const challenge = await issueOtpChallenge(req, fbUser.email.toLowerCase(), 'google-register', fbUser.name);
        if (!challenge.ok) {
          res.status(challenge.status).json({
            error: challenge.error,
            code: challenge.code,
            ...(challenge.cooldownSeconds ? { cooldownSeconds: challenge.cooldownSeconds } : {}),
          });
          return;
        }
        res.json({
          ok: true,
          purpose: 'google-register',
          email: fbUser.email.toLowerCase(),
          otpToken: challenge.otpToken,
          message: challenge.message,
          expiresInSeconds: challenge.expiresInSeconds,
          cooldownSeconds: challenge.cooldownSeconds,
        });
        return;
      }

      if (typeof email !== 'string' || !isValidEmail(email.trim())) {
        res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (otpPurpose === 'register' && !isStrictGmailEmail(normalizedEmail)) {
        res.status(400).json({
          code: 'GMAIL_ONLY',
          error: 'Pendaftaran wajib menggunakan akun Google asli @gmail.com (bukan domain lain atau alias +).',
        });
        return;
      }
      if (otpPurpose === 'register' && isAdminEmail(normalizedEmail)) {
        res.status(403).json({
          code: 'ADMIN_EMAIL_RESERVED',
          error:
            'Email ini adalah email Admin/Pemilik. Silakan masuk lewat Login Khusus Admin atau Google.',
        });
        return;
      }

      const existingAcc = await findExistingAccount(req, normalizedEmail);

      // Block duplicate re-registration when account already exists!
      if (otpPurpose === 'register' && existingAcc) {
        res.status(409).json({
          code: 'ACCOUNT_EXISTS',
          error: existingAcc.passwordHash
            ? 'Email ini sudah terdaftar dan data akun Anda aman. Silakan langsung masuk di halaman Login.'
            : 'Email ini sudah terdaftar lewat Google. Silakan gunakan tombol Lanjutkan dengan Google.',
        });
        return;
      }

      if (otpPurpose === 'reset' && !existingAcc) {
        res.status(404).json({
          code: 'ACCOUNT_NOT_FOUND',
          error: 'Email ini belum terdaftar. Silakan daftar akun baru terlebih dahulu.',
        });
        return;
      }

      const challenge = await issueOtpChallenge(
        req,
        normalizedEmail,
        otpPurpose,
        typeof name === 'string' ? name : existingAcc?.name
      );
      if (!challenge.ok) {
        res.status(challenge.status).json({
          error: challenge.error,
          code: challenge.code,
          ...(challenge.cooldownSeconds ? { cooldownSeconds: challenge.cooldownSeconds } : {}),
        });
        return;
      }

      res.json({
        ok: true,
        purpose: otpPurpose,
        otpToken: challenge.otpToken,
        message: challenge.message,
        expiresInSeconds: challenge.expiresInSeconds,
        cooldownSeconds: challenge.cooldownSeconds,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menyiapkan kode verifikasi.',
      });
    }
  });

  // Step 2: Verify 6-digit OTP code, require password (>=6 chars), and persist account permanently
  app.post('/api/auth/verify-otp', async (req: Request, res: Response) => {
    try {
      if (!isSafeCookieMutation(req)) {
        res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
        return;
      }
      const { email, code, otpToken, name, password, website, purpose } = req.body || {};
      const expectedPurpose: 'register' | 'reset' = purpose === 'reset' ? 'reset' : 'register';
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
      if (typeof password !== 'string' || password.length < 6 || password.length > 200) {
        res.status(400).json({
          error: 'Password wajib diisi 6 sampai 200 karakter agar Anda bisa login kembali tanpa minta kode lagi.',
        });
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (expectedPurpose === 'register' && !isStrictGmailEmail(normalizedEmail)) {
        res.status(400).json({
          code: 'GMAIL_ONLY',
          error: 'Pendaftaran wajib menggunakan akun Google asli @gmail.com (bukan domain lain atau alias +).',
        });
        return;
      }
      if (expectedPurpose === 'register' && isAdminEmail(normalizedEmail)) {
        res.status(403).json({
          error: 'Email ini adalah email Admin/Pemilik. Gunakan Login Khusus Admin.',
        });
        return;
      }

      const existingAcc = await findExistingAccount(req, normalizedEmail);
      if (expectedPurpose === 'register' && existingAcc) {
        res.status(409).json({
          code: 'ACCOUNT_EXISTS',
          error: 'Email ini sudah terdaftar. Silakan masuk melalui halaman Login.',
        });
        return;
      }
      if (expectedPurpose === 'reset' && !existingAcc) {
        res.status(404).json({
          error: 'Akun tidak ditemukan.',
        });
        return;
      }

      const check = verifyOtpChallenge({
        req,
        email: normalizedEmail,
        code,
        otpToken: typeof otpToken === 'string' ? otpToken : undefined,
        expectedPurpose,
      });
      if (!check.ok) {
        res.status(check.status).json({ error: check.error });
        return;
      }

      const cleanDisplayName =
        typeof name === 'string' && name.trim()
          ? name.trim().slice(0, 64)
          : normalizedEmail.split('@')[0];
      const hashedPassword = hashPassword(password);
      const account =
        existingAcc ||
        getOrCreateAccount(normalizedEmail, cleanDisplayName, 'email-otp', false, {
          skipDbSync: true,
          passwordHash: hashedPassword,
        });

      account.passwordHash = hashedPassword;
      account.emailVerified = true;
      try {
        if (isSqlConfigured()) {
          await upsertDbUser({
            id: account.id,
            email: account.email,
            name: account.name,
            provider: account.provider,
            emailVerified: true,
            role: account.role,
            isAdmin: account.isAdmin,
            apiKey: account.apiKey,
            channelJoined: account.channelJoined,
            totalRequests: account.totalRequests,
            passwordHash: account.passwordHash,
            lastSeenAt: Date.now(),
          });
        }
      } catch {
        res.status(503).json({
          error: 'Gagal menyimpan akun & password ke database. Silakan coba lagi sebentar.',
        });
        return;
      }
      flushStoreSync();
      persistAccountToVault(req, res, account);

      const sessionPayload: VerifiedSession = {
        userId: account.id,
        email: account.email,
        name: account.name,
        provider: account.provider,
        emailVerified: true,
        expiresAt: Date.now() + SESSION_MAX_AGE_SEC * 1000,
      };
      const token = signSessionToken(sessionPayload);
      markUserOnline(account.email);
      setSessionCookie(res, token);

      res.json({
        ok: true,
        token,
        user: publicAccount(account),
      });
    } catch (err) {
      console.error('Verify OTP failed:', err);
      res.status(err instanceof DbUnavailableError ? 503 : 500).json({
        error: 'Gagal menyimpan akun ke database. Silakan coba lagi sebentar.',
      });
    }
  });

  // One-time Admin Owner password bootstrap (ONLY active if ADMIN_PASSWORD env is unset & not yet claimed)
  app.post('/api/auth/admin-claim', async (req: Request, res: Response) => {
    try {
      const envAdminPass = (process.env.ADMIN_PASSWORD || '').trim();
      if (isSqlConfigured()) {
        const dbAdminHash = await getAppSetting('admin_password_hash').catch(() => null);
        if (dbAdminHash) claimedAdminPasswordHash = dbAdminHash;
      }
      if (envAdminPass.length >= 6 || claimedAdminPasswordHash) {
        res.status(409).json({
          error: 'Password Admin sudah dikonfigurasi dan terkunci. Silakan masuk melalui form Login.',
        });
        return;
      }
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || !isAdminEmail(email)) {
        res.status(403).json({
          error: 'Aktivasi satu kali ini hanya berlaku untuk email pemilik website yang terdaftar.',
        });
        return;
      }
      if (typeof password !== 'string' || password.length < 6) {
        res.status(400).json({ error: 'Password Admin minimal 6 karakter.' });
        return;
      }
      const normalizedEmail = email.trim().toLowerCase();
      const hashed = hashPassword(password);
      claimedAdminPasswordHash = hashed;
      await setAppSetting('admin_password_hash', hashed);

      const adminAcc = getOrCreateAccount(normalizedEmail, 'Wahyu Ramadhan', 'email-otp', true, {
        skipDbSync: true,
        passwordHash: hashed,
      });
      adminAcc.role = 'admin';
      adminAcc.isAdmin = true;
      adminAcc.channelJoined = true;
      adminAcc.passwordHash = hashed;
      adminAcc.lastSeenAt = Date.now();
      flushStoreSync();
      await upsertDbUser({
        id: adminAcc.id,
        email: adminAcc.email,
        name: adminAcc.name,
        provider: adminAcc.provider,
        emailVerified: true,
        role: 'admin',
        isAdmin: true,
        apiKey: adminAcc.apiKey,
        channelJoined: true,
        totalRequests: adminAcc.totalRequests,
        passwordHash: hashed,
        lastSeenAt: Date.now(),
      });

      const token = signSessionToken({
        userId: adminAcc.id,
        email: adminAcc.email,
        name: adminAcc.name,
        provider: adminAcc.provider,
        emailVerified: true,
        expiresAt: Date.now() + SESSION_MAX_AGE_SEC * 1000,
      });
      markUserOnline(adminAcc.email);
      setSessionCookie(res, token);
      res.json({ ok: true, token, user: publicAccount(adminAcc) });
    } catch (err) {
      console.error('Admin claim failed:', err);
      res.status(500).json({ error: 'Gagal menyimpan konfigurasi Admin. Silakan coba lagi.' });
    }
  });

  // Registration endpoint: STRICTLY requires verified 6-digit OTP challenge (no unverified direct signup)
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
      return;
    }
    const { email, name, password, code, otpToken, website } = req.body || {};

    if (typeof website === 'string' && website.trim().length > 0) {
      res.status(400).json({ error: 'Permintaan ditolak.' });
      return;
    }
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim()) || typeof otpToken !== 'string' || !otpToken.trim()) {
      res.status(403).json({
        code: 'OTP_REQUIRED',
        error: 'Pendaftaran wajib menggunakan verifikasi kode OTP 6 digit terlebih dahulu.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isStrictGmailEmail(normalizedEmail)) {
      res.status(400).json({
        code: 'GMAIL_ONLY',
        error: 'Pendaftaran wajib menggunakan akun Google asli @gmail.com (bukan domain lain atau alias +).',
      });
      return;
    }
    if (isAdminEmail(normalizedEmail)) {
      res.status(403).json({
        code: 'ADMIN_EMAIL_RESERVED',
        error:
          'Email ini adalah email Admin/Pemilik. Silakan masuk lewat halaman Login, tombol Aktivasi Admin Pertama Kali, atau Masuk dengan Google.',
      });
      return;
    }

    const existing = await findExistingAccount(req, normalizedEmail);
    if (existing) {
      if (existing.passwordHash) {
        res.status(409).json({
          code: 'ACCOUNT_EXISTS',
          error: 'Email ini sudah terdaftar. Silakan pindah ke halaman Login untuk masuk.',
        });
        return;
      }
      res.status(409).json({
        code: 'ACCOUNT_EXISTS_GOOGLE',
        error: 'Email ini sudah terdaftar lewat Google. Silakan gunakan tombol Lanjutkan dengan Google.',
      });
      return;
    }

    const otpCheck = verifyOtpChallenge({
      req,
      email: normalizedEmail,
      code,
      otpToken,
      expectedPurpose: 'register',
    });
    if (!otpCheck.ok) {
      res.status(otpCheck.status).json({ error: otpCheck.error });
      return;
    }

    const cleanName =
      typeof name === 'string' && name.trim().length > 0
        ? name.trim().slice(0, 64)
        : normalizedEmail.split('@')[0];

    const hashedPassword = hashPassword(password);
    const account = getOrCreateAccount(normalizedEmail, cleanName, 'email-otp', false, {
      skipDbSync: true,
      passwordHash: hashedPassword,
    });
    account.name = cleanName;
    account.passwordHash = hashedPassword;
    account.emailVerified = true;
    try {
      if (isSqlConfigured()) {
        await upsertDbUser({
          id: account.id,
          email: account.email,
          name: account.name,
          provider: account.provider,
          emailVerified: true,
          role: account.role,
          isAdmin: account.isAdmin,
          apiKey: account.apiKey,
          channelJoined: account.channelJoined,
          totalRequests: account.totalRequests,
          passwordHash: account.passwordHash,
          lastSeenAt: Date.now(),
        });
      }
    } catch {
      res.status(503).json({ error: 'Gagal menyimpan akun ke database. Silakan coba lagi.' });
      return;
    }
    flushStoreSync();

    const token = signSessionToken({
      userId: account.id,
      email: account.email,
      name: account.name,
      provider: account.provider,
      emailVerified: true,
      expiresAt: Date.now() + SESSION_MAX_AGE_SEC * 1000,
    });
    markUserOnline(account.email);
    persistAccountToVault(req, res, account);
    setSessionCookie(res, token);
    res.status(201).json({ ok: true, token, user: publicAccount(account) });
  });

  // Login with persisted verified email + password
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const { email, password, requireAdmin: requireAdminLogin } = req.body || {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Masukkan alamat email yang valid.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 200) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const loginKey = `${req.ip || 'unknown'}:${normalizedEmail}`;
    const loginWindowMs = 15 * 60 * 1000;
    const nowLogin = Date.now();
    const failRec = loginFailRate.get(loginKey);
    if (failRec && nowLogin - failRec.windowStart < loginWindowMs && failRec.count >= 12) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login gagal. Tunggu 15 menit demi keamanan akun.',
      });
      return;
    }

    // Direct Admin/Owner login via ADMIN_PASSWORD env var OR one-time claimed scrypt hash (NEVER hardcoded!)
    if (isAdminEmail(normalizedEmail)) {
      const envAdminPass = (process.env.ADMIN_PASSWORD || '').trim();
      const adminPasswordConfigured = envAdminPass.length >= 6 || Boolean(claimedAdminPasswordHash);
      let okAdmin = false;
      if (envAdminPass.length >= 6) {
        const a = Buffer.from(password);
        const b = Buffer.from(envAdminPass);
        okAdmin = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (claimedAdminPasswordHash) {
        okAdmin = verifyPassword(password, claimedAdminPasswordHash);
      }
      if (adminPasswordConfigured && !okAdmin) {
        loginFailRate.set(loginKey, {
          count: failRec && nowLogin - failRec.windowStart < loginWindowMs ? failRec.count + 1 : 1,
          windowStart: failRec && nowLogin - failRec.windowStart < loginWindowMs ? failRec.windowStart : nowLogin,
        });
        res.status(401).json({
          error: 'Password Admin salah. Periksa kembali password Anda.',
        });
        return;
      }
      if (okAdmin) {
        loginFailRate.delete(loginKey);
        const adminAcc = getOrCreateAccount(normalizedEmail, 'Wahyu Ramadhan', 'email-otp', true, {
          skipDbSync: true,
        });
        adminAcc.role = 'admin';
        adminAcc.isAdmin = true;
        adminAcc.channelJoined = true;
        adminAcc.limitBalance = 999999;
        adminAcc.lastSeenAt = Date.now();
        try {
          await upsertDbUser({
            id: adminAcc.id,
            email: adminAcc.email,
            name: adminAcc.name,
            provider: adminAcc.provider,
            emailVerified: true,
            role: 'admin',
            isAdmin: true,
            apiKey: adminAcc.apiKey,
            channelJoined: true,
            totalRequests: adminAcc.totalRequests,
            passwordHash: adminAcc.passwordHash,
            lastSeenAt: adminAcc.lastSeenAt,
          });
        } catch {
          // Keep login working if DB is transiently unavailable; next presence query will retry sync
        }
        invalidatePresenceCache();
        const token = signSessionToken({
          userId: adminAcc.id,
          email: adminAcc.email,
          name: adminAcc.name,
          provider: adminAcc.provider,
          emailVerified: true,
          expiresAt: Date.now() + SESSION_MAX_AGE_SEC * 1000,
        });
        markUserOnline(adminAcc.email);
        setSessionCookie(res, token);
        res.json({ ok: true, token, user: publicAccount(adminAcc) });
        return;
      }
    }

    if (requireAdminLogin === true) {
      res.status(403).json({
        error: 'Akses ditolak! Halaman ini khusus untuk Admin / Pemilik Website.',
      });
      return;
    }

    const account = await findExistingAccount(req, normalizedEmail);
    if (!account) {
      res.status(404).json({
        code: 'ACCOUNT_NOT_FOUND',
        error: isAdminEmail(normalizedEmail)
          ? 'Password Admin belum diaktifkan. Gunakan tombol Aktivasi Admin Pertama Kali atau masuk dengan Google.'
          : 'Akun dengan email ini belum terdaftar atau sudah dihapus permanen. Silakan daftar akun baru.',
      });
      return;
    }
    if (!account.passwordHash && account.provider === 'email-otp') {
      // Self-heal accounts whose DB password_hash was wiped by the old signup race condition
      const vaultMatch = readVaultEntries(req).find(
        (e) => e.email.toLowerCase() === account.email.toLowerCase() && Boolean(e.ph)
      );
      if (vaultMatch?.ph) {
        account.passwordHash = vaultMatch.ph;
        flushStoreSync();
        if (isSqlConfigured()) {
          await upsertDbUser({
            id: account.id,
            email: account.email,
            name: account.name,
            provider: account.provider,
            emailVerified: account.emailVerified,
            role: account.role,
            isAdmin: account.isAdmin,
            apiKey: account.apiKey,
            channelJoined: account.channelJoined,
            totalRequests: account.totalRequests,
            passwordHash: vaultMatch.ph,
            lastSeenAt: Date.now(),
          }).catch(() => {});
        }
      }
    }
    if (!account.passwordHash) {
      res.status(400).json({
        code: 'NO_PASSWORD',
        error:
          account.provider === 'google'
            ? 'Akun ini terdaftar lewat Google. Silakan gunakan tombol Masuk dengan Google.'
            : 'Akun ini belum mengatur password. Gunakan fitur Lupa Password untuk membuat password.',
      });
      return;
    }
    if (!verifyPassword(password, account.passwordHash)) {
      loginFailRate.set(loginKey, {
        count: failRec && nowLogin - failRec.windowStart < loginWindowMs ? failRec.count + 1 : 1,
        windowStart: failRec && nowLogin - failRec.windowStart < loginWindowMs ? failRec.windowStart : nowLogin,
      });
      res.status(401).json({
        error: 'Password salah. Periksa kembali password Anda atau gunakan Lupa Password.',
      });
      return;
    }
    loginFailRate.delete(loginKey);

    const token = signSessionToken({
      userId: account.id,
      email: account.email,
      name: account.name,
      provider: account.provider,
      emailVerified: true,
      expiresAt: Date.now() + SESSION_MAX_AGE_SEC * 1000,
    });
    markUserOnline(account.email);
    persistAccountToVault(req, res, account);
    setSessionCookie(res, token);
    res.json({ ok: true, token, user: publicAccount(account) });
  });

  // Google Sign-In / Sign-Up exchange: existing users sign in directly; ALL brand-new registrations require OTP verification
  app.post('/api/auth/google', async (req: Request, res: Response) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
      return;
    }
    const rawToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const otpCode = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const otpToken = typeof req.body?.otpToken === 'string' ? req.body.otpToken.trim() : '';
    const website = typeof req.body?.website === 'string' ? req.body.website.trim() : '';

    if (website.length > 0) {
      res.status(400).json({ error: 'Permintaan ditolak.' });
      return;
    }
    if (!rawToken || !isJwtFormat(rawToken)) {
      res.status(400).json({ error: 'Token login Google tidak valid atau tidak ditemukan. Silakan coba lagi.' });
      return;
    }

    const fbUser = await verifyFirebaseIdToken(rawToken);
    if (!fbUser || !fbUser.email) {
      res.status(401).json({
        error: 'Verifikasi akun Google gagal atau sesi Google kedaluwarsa. Silakan ulangi login Google.',
      });
      return;
    }
    if (!fbUser.emailVerified) {
      res.status(403).json({
        error: 'Alamat email Google Anda belum terverifikasi.',
      });
      return;
    }

    const normalizedEmail = fbUser.email.toLowerCase();
    const requireAdminLogin = req.body?.requireAdmin === true;
    if (requireAdminLogin && !isAdminEmail(normalizedEmail)) {
      res.status(403).json({
        error: 'Akun Google ini bukan akun Admin / Pemilik Website. Gunakan email pemilik resmi.',
      });
      return;
    }
    let existingAccount: StoredAccount | undefined;
    try {
      existingAccount = await findExistingAccount(req, normalizedEmail);
    } catch {
      res.status(503).json({ error: 'Database sedang sibuk. Silakan coba lagi sebentar.' });
      return;
    }

    // Brand-new (or unverified) Google registrations MUST be @gmail.com AND MUST complete 6-digit email OTP verification (no direct bypass)
    if (!existingAccount || !existingAccount.emailVerified) {
      if (!isStrictGmailEmail(normalizedEmail)) {
        res.status(400).json({
          code: 'GMAIL_ONLY',
          error: 'Pendaftaran wajib menggunakan akun Google asli berdomain @gmail.com (tanpa alias +).',
        });
        return;
      }
      if (!otpCode || !otpToken) {
        const challenge = await issueOtpChallenge(
          req,
          normalizedEmail,
          'google-register',
          fbUser.name,
          true
        );
        if (!challenge.ok) {
          res.status(challenge.status).json({
            ok: false,
            requiresOtp: true,
            email: normalizedEmail,
            name: fbUser.name,
            code: challenge.code,
            ...(challenge.cooldownSeconds ? { cooldownSeconds: challenge.cooldownSeconds } : {}),
            error: challenge.error,
          });
          return;
        }
        res.status(200).json({
          ok: false,
          requiresOtp: true,
          code: 'OTP_REQUIRED',
          email: normalizedEmail,
          name: fbUser.name,
          otpToken: challenge.otpToken,
          cooldownSeconds: challenge.cooldownSeconds,
          expiresInSeconds: challenge.expiresInSeconds,
          message: challenge.message,
        });
        return;
      }

      const otpCheck = verifyOtpChallenge({
        req,
        email: normalizedEmail,
        code: otpCode,
        otpToken,
        expectedPurpose: 'google-register',
      });
      if (!otpCheck.ok) {
        res.status(otpCheck.status).json({
          ok: false,
          requiresOtp: true,
          code: 'OTP_INVALID',
          email: normalizedEmail,
          name: fbUser.name,
          error: otpCheck.error,
        });
        return;
      }
    }

    const account = existingAccount || getOrCreateAccount(normalizedEmail, fbUser.name, 'google', true);
    account.emailVerified = true;
    try {
      if (isSqlConfigured()) {
        await upsertDbUser({
          id: account.id,
          uid: fbUser.uid,
          email: account.email,
          name: account.name,
          provider: 'google',
          emailVerified: true,
          role: account.role,
          isAdmin: account.isAdmin,
          apiKey: account.apiKey,
          channelJoined: account.channelJoined,
          totalRequests: account.totalRequests,
          passwordHash: account.passwordHash,
          lastSeenAt: Date.now(),
        });
      }
    } catch {
      res.status(503).json({ error: 'Gagal menyimpan akun Google ke database. Silakan coba lagi.' });
      return;
    }

    const token = signSessionToken({
      userId: account.id,
      email: account.email,
      name: account.name,
      provider: 'google',
      emailVerified: true,
      expiresAt: Date.now() + SESSION_MAX_AGE_SEC * 1000,
    });
    markUserOnline(account.email);
    persistAccountToVault(req, res, account);
    setSessionCookie(res, token);
    res.json({ ok: true, token, user: publicAccount(account) });
  });

  // Logout: ONLY clears session cookie & online presence. Account data ALWAYS stays safe & persisted!
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isSafeCookieMutation(req)) {
      res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
      return;
    }
    const cookieToken = readCookie(req, SESSION_COOKIE_NAME);
    if (cookieToken) {
      const session = verifySessionToken(cookieToken);
      if (session?.email) markUserOffline(session.email);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Get current authenticated user info, live atomic limit balance, & personal API keys
  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res: Response) => {
    setNoStoreHeaders(res);
    let currentUser = req.authedUser;
    if (currentUser?.email) {
      try {
        const freshAcc = await resolveExistingAccount(req, currentUser.email);
        if (freshAcc) {
          currentUser = publicAccount(freshAcc);
        }
      } catch {
        // Keep authenticated snapshot on transient DB error
      }
    }
    if (currentUser && currentUser.emailVerified) {
      markUserOnline(currentUser.email);
      const token = signSessionToken({
        userId: currentUser.id,
        email: currentUser.email,
        name: currentUser.name,
        provider: currentUser.provider,
        emailVerified: true,
        expiresAt: Date.now() + SESSION_MAX_AGE_SEC * 1000,
      });
      setSessionCookie(res, token);
    }
    const presence = await computeExactPresenceSnapshot();
    res.json({
      ok: true,
      user: currentUser,
      ...(presence ? { presence } : {}),
    });
  });

  // Accurate combined online presence (Users + Admin = 1 total) backed directly by PostgreSQL
  app.post('/api/presence/heartbeat', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (req.authedUser?.email) {
      markUserOnline(req.authedUser.email);
    }
    setNoStoreHeaders(res);
    const presence = await computeExactPresenceSnapshot();
    if (!presence) {
      res.json({ ok: true, presenceUnavailable: true });
      return;
    }
    res.json({ ok: true, ...presence });
  });

  // Tab-close beacon: users remain Online until permanent account deletion
  app.post('/api/presence/offline', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/presence/stats', requireAuth, async (_req: AuthedRequest, res: Response) => {
    setNoStoreHeaders(res);
    const presence = await computeExactPresenceSnapshot();
    if (!presence) {
      res.json({ ok: true, presenceUnavailable: true });
      return;
    }
    res.json({ ok: true, ...presence });
  });

  // Persist WhatsApp Channel Join confirmation
  app.post('/api/auth/channel-joined', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { joined } = req.body || {};
    if (joined !== true) {
      res.status(400).json({ error: 'Konfirmasi bergabung ke saluran WhatsApp diperlukan.' });
      return;
    }
    const acc =
      (await resolveExistingAccount(req, req.authedUser.email)) ||
      getOrCreateAccount(req.authedUser.email, req.authedUser.name, req.authedUser.provider);
    acc.channelJoined = true;
    try {
      if (isSqlConfigured()) {
        await upsertDbUser({
          id: acc.id,
          email: acc.email,
          name: acc.name,
          provider: acc.provider,
          emailVerified: acc.emailVerified,
          role: acc.role,
          isAdmin: acc.isAdmin,
          apiKey: acc.apiKey,
          channelJoined: true,
          totalRequests: acc.totalRequests,
          passwordHash: acc.passwordHash,
          lastSeenAt: Date.now(),
        });
      }
    } catch {
      res.status(503).json({ error: 'Gagal menyimpan konfirmasi saluran ke database. Silakan coba lagi.' });
      return;
    }
    flushStoreSync();
    persistAccountToVault(req, res, acc);
    res.json({ ok: true, user: publicAccount(acc) });
  });

  // Regenerate personal GalaxyHub API key (for WhatsApp/Telegram bots)
  app.post('/api/auth/regenerate-key', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const acc =
      (await resolveExistingAccount(req, req.authedUser.email)) ||
      getOrCreateAccount(req.authedUser.email, req.authedUser.name, req.authedUser.provider);
    revokedApiKeys.add(acc.apiKey);
    apiKeysToEmail.delete(acc.apiKey);
    acc.apiKey = generateApiKey(acc.email);
    apiKeysToEmail.set(acc.apiKey, acc.email);
    flushStoreSync();
    if (isSqlConfigured()) {
      await upsertDbUser({
        id: acc.id,
        email: acc.email,
        name: acc.name,
        provider: acc.provider,
        emailVerified: acc.emailVerified,
        role: acc.role,
        isAdmin: acc.isAdmin,
        apiKey: acc.apiKey,
        channelJoined: acc.channelJoined,
        totalRequests: acc.totalRequests,
        passwordHash: acc.passwordHash,
        lastSeenAt: acc.lastSeenAt,
      }).catch(() => {});
    }
    persistAccountToVault(req, res, acc);
    res.json({ ok: true, user: publicAccount(acc) });
  });

  // Permanently delete account down to the root ("Hapus Akun Permanen")
  app.delete('/api/auth/account', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { confirm } = req.body || {};
    if (confirm !== 'HAPUS') {
      res.status(400).json({ error: 'Ketik HAPUS untuk mengonfirmasi penghapusan akun permanen.' });
      return;
    }
    const email = req.authedUser.email.toLowerCase();
    await purgeAllUserData(email);
    removeAccountFromVault(req, res, email);
    clearSessionCookie(res);
    res.json({ ok: true, deleted: true });
  });

  const scrubNexaText = (raw: string): string =>
    String(raw || '')
      .replace(/https?:\/\/(?:[a-z0-9-]+\.)*nexadev\.my\.id[^\s)'"]*/gi, '')
      .replace(/\b(?:[a-z0-9-]+\.)*nexadev\.my\.id(?:\/[^\s)'"]*)?\b/gi, 'server')
      .replace(/\bnexadev\b/gi, 'GalaxyHub')
      .replace(/\bnexa\s*(?:code|api)\b/gi, 'GalaxyHub')
      .replace(/\bnexa\b/gi, 'server')
      .replace(/\(\s*\/home\s*\)/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

  const sanitizeEndpointPublic = (ep: NexaEndpointDef) => ({
    ...ep,
    name: scrubNexaText(ep.name) || ep.name,
    description: scrubNexaText(ep.description) || `Endpoint ${ep.folder} GalaxyHub.`,
    keyDesc: ep.needKey ? 'Menggunakan 1 jalur API Key server GalaxyHub.' : '',
    example: '',
    params: (ep.params || []).map((p) => ({
      ...p,
      placeholder: scrubNexaText(p.placeholder || ''),
    })),
  });

  // Return live synced API catalog (ALL 154+ endpoints across 13+ categories) — ZERO source URL exposure to users
  const handlePublicCatalog = async (_req: Request, res: Response) => {
    await refreshSharedServerConfigIfStale();
    setNoStoreHeaders(res);
    const totalNeedKey = dynamicEndpoints.filter((e) => e.needKey).length;
    res.json({
      ok: true,
      folders: dynamicFolders,
      total: dynamicEndpoints.length,
      totalFree: dynamicEndpoints.length - totalNeedKey,
      totalNeedKey,
      globalKeyReady: Boolean(getEffectiveGlobalApiKey()),
      lastSyncAt: lastCatalogSyncAt || null,
      endpoints: dynamicEndpoints.map(sanitizeEndpointPublic),
    });
  };
  app.get('/api/gateway/catalog', handlePublicCatalog);
  app.get('/api/nexa/catalog', handlePublicCatalog);

  // Helper to read real error messages from upstream JSON (message, error, msg, result string, or result.message)
  const extractUpstreamMessage = (parsed: unknown, fallback: string): string => {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const obj = parsed as Record<string, unknown>;
    const direct = obj.message || obj.error || obj.msg;
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
    if (typeof obj.result === 'string' && obj.result.trim()) return obj.result.trim();
    if (obj.result && typeof obj.result === 'object' && !Array.isArray(obj.result)) {
      const nested = obj.result as Record<string, unknown>;
      const nestedMsg = nested.message || nested.error || nested.msg;
      if (typeof nestedMsg === 'string' && nestedMsg.trim()) return nestedMsg.trim();
    }
    return fallback;
  };

  // Helper to classify upstream key rejection vs parameter-missing (proves key is VALID without consuming quota!)
  const isKeyRejectionMsg = (msg: string): boolean =>
    /api.?key.*(tidak valid|invalid|expired|salah|kosong|wajib|habis|limit)|parameter\s*&?key\s*=?\s*wajib|unauthorized|forbidden|invalid key|expired key|habis.*limit/i.test(
      msg
    );

  // Strict allowlisted Gateway Proxy for free-only endpoints
  const handleNexaProxy = async (req: AuthedRequest, res: Response): Promise<void> => {
    const start = Date.now();
    try {
      const id = String(req.query.id || req.body?.id || '').trim();
      const endpoint = NEXA_ENDPOINT_MAP.get(id);
      if (!endpoint) {
        res.status(404).json({
          ok: false,
          error: 'Endpoint tidak ditemukan.',
        });
        return;
      }

      const probeMode = req.query.probe === '1';
      const rawMode = req.query.raw === '1';
      const skipLimitForPlayback = rawMode && Boolean(req.verifiedMediaPlayback);
      const callingAcc = req.authedUser
        ? accountsByEmail.get(req.authedUser.email.toLowerCase()) ||
          (await resolveExistingAccount(req, req.authedUser.email))
        : undefined;
      const callerIsAdmin = Boolean(req.authedUser?.isAdmin);

      const currentAdminSnap = () => {
        const total = Math.max(0, Math.floor(globalConfig.upstreamLimitTotal || 0));
        const used = Math.max(0, Math.floor(globalConfig.upstreamLimitUsed || 0));
        const remaining =
          typeof globalConfig.upstreamLimitRemaining === 'number' &&
          Number.isFinite(globalConfig.upstreamLimitRemaining)
            ? Math.max(0, Math.floor(globalConfig.upstreamLimitRemaining))
            : Math.max(0, total - used);
        return { total, used, remaining };
      };

      // Enforce per-request limit for regular users (Admin uses upstream server quota; raw=1 skips ONLY with signed media playback token)
      if (!probeMode && !skipLimitForPlayback && callingAcc && !callerIsAdmin) {
        await refreshSharedServerConfigIfStale();
        const balance = Math.max(0, Math.floor(callingAcc.limitBalance ?? 0));
        if (balance <= 0) {
          res.status(402).json({
            ok: false,
            code: 'LIMIT_EXHAUSTED',
            remainingLimit: 0,
            limitDeducted: false,
            error: 'Limit request Anda sudah habis (0). Silakan isi ulang di menu TopUp untuk melanjutkan.',
          });
          return;
        }
      }

      // Build strict target URL against hardcoded NEXA_API_BASE + allowlisted endpoint.path
      const targetUrl = new URL(endpoint.path, NEXA_API_BASE);
      const mediaParamsObj: Record<string, string> = {};
      // In zero-quota probeMode for keyed endpoints, omit action params so upstream checks auth/route with 0 quota consumed
      if (!(probeMode && endpoint.needKey)) {
        for (const p of endpoint.params) {
          const rawVal =
            req.query[p.name] !== undefined
              ? String(req.query[p.name])
              : req.body && req.body[p.name] !== undefined
              ? String(req.body[p.name])
              : '';
          const val = rawVal.trim().slice(0, 2000);
          if (val !== '') {
            targetUrl.searchParams.set(p.name, val);
            mediaParamsObj[p.name] = val;
          }
        }
      }

      // One-path API Key injection for key-required endpoints (from .env NEXA_API_KEY or Admin Panel)
      if (endpoint.needKey) {
        await refreshSharedServerConfigIfStale();
        const effectiveKey = getEffectiveGlobalApiKey();
        if (!effectiveKey) {
          res.status(503).json({
            ok: false,
            code: 'KEY_NOT_CONFIGURED',
            limitDeducted: false,
            error: callerIsAdmin
              ? 'API Key satu jalur NexaDev (/home) belum dihubungkan. Atur NEXA_API_KEY di .env atau melalui Panel Admin.'
              : 'Layanan endpoint ini sedang disiapkan oleh Admin. Silakan hubungi Admin melalui Live Chat.',
          });
          return;
        }
        if (
          !probeMode &&
          !skipLimitForPlayback &&
          !callerIsAdmin &&
          typeof globalConfig.upstreamLimitRemaining === 'number' &&
          globalConfig.upstreamLimitRemaining <= 0
        ) {
          res.status(503).json({
            ok: false,
            code: 'SERVER_LIMIT_EXHAUSTED',
            remainingLimit: Math.max(0, Math.floor(callingAcc?.limitBalance ?? 0)),
            limitDeducted: false,
            error:
              'Kuota server utama sedang habis dan saldo limit Anda tidak terpotong. Silakan tunggu Admin mengisi ulang atau hubungi Live Chat.',
          });
          return;
        }
        const keyParam = endpoint.keyParam || 'key';
        targetUrl.searchParams.set(keyParam, effectiveKey);
      }

      // Fast response cache for identical safe JSON GET calls (30s TTL)
      const cacheKey = targetUrl.toString();
      if (!rawMode && !endpoint.needKey) {
        const cached = responseCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          let remainingLimit = callerIsAdmin
            ? currentAdminSnap().remaining
            : Math.max(0, Math.floor(callingAcc?.limitBalance ?? 0));
          let limitVersion = callerIsAdmin
            ? 0
            : Math.max(0, Math.floor(callingAcc?.limitVersion ?? 0));
          let limitDeducted = false;
          if (!probeMode && callingAcc) {
            callingAcc.totalRequests += 1;
            if (!callerIsAdmin) {
              const saved = await mutateUserLimitAtomically(callingAcc.email, callingAcc, (curr) => ({
                limitBalance: Math.max(0, curr.limitBalance - 1),
                totalLimitUsed: curr.totalLimitUsed + 1,
              }));
              remainingLimit = saved ? saved.limitBalance : Math.max(0, Math.floor(callingAcc.limitBalance ?? 0));
              limitVersion = saved ? saved.version : limitVersion;
              limitDeducted = true;
            }
            schedulePersist();
          }
          res.json({
            ok: true,
            cached: true,
            id: endpoint.id,
            name: endpoint.name,
            endpoint: endpoint.path,
            latencyMs: Date.now() - start,
            remainingLimit,
            limitVersion,
            limitDeducted,
            data: cached.data,
          });
          return;
        }
      }

      const upstreamResp = await fetch(targetUrl.toString(), {
        method: 'GET',
        headers: {
          'User-Agent': 'GalaxyHub-Gateway/2.0 (+https://t.me/WahyuDevWeb)',
          Accept: '*/*',
        },
        signal: AbortSignal.timeout(18_000),
      });

      const contentType = (upstreamResp.headers.get('content-type') || '').toLowerCase();
      const latencyMs = Date.now() - start;

      const isBinary =
        contentType.startsWith('image/') ||
        contentType.startsWith('video/') ||
        contentType.startsWith('audio/') ||
        contentType.includes('application/octet-stream');

      if (isBinary) {
        const arrayBuf = await upstreamResp.arrayBuffer();
        const buf = Buffer.from(arrayBuf);
        if (rawMode) {
          if (!skipLimitForPlayback && !probeMode && upstreamResp.ok && callingAcc) {
            callingAcc.totalRequests += 1;
            if (endpoint.needKey) {
              globalConfig.upstreamLimitUsed = Math.max(0, Math.floor(globalConfig.upstreamLimitUsed || 0)) + 1;
              if (typeof globalConfig.upstreamLimitRemaining === 'number') {
                globalConfig.upstreamLimitRemaining = Math.max(0, Math.floor(globalConfig.upstreamLimitRemaining) - 1);
              }
              await persistAdminLiveConfigToDb();
            }
            if (!callerIsAdmin) {
              await mutateUserLimitAtomically(callingAcc.email, callingAcc, (curr) => ({
                limitBalance: Math.max(0, curr.limitBalance - 1),
                totalLimitUsed: curr.totalLimitUsed + 1,
              }));
            }
            schedulePersist();
          }
          res.setHeader('Content-Type', contentType || 'application/octet-stream');
          res.setHeader('Cache-Control', 'private, max-age=120');
          res.status(upstreamResp.status).send(buf);
          return;
        }
        // Build safe relative media proxy URL with short-lived signed playback token (mt)
        const mediaParams = new URLSearchParams();
        mediaParams.set('id', endpoint.id);
        mediaParams.set('raw', '1');
        for (const [k, v] of Object.entries(mediaParamsObj)) {
          mediaParams.set(k, v);
        }
        if (req.authedUser?.email && upstreamResp.ok) {
          mediaParams.set('mt', signMediaToken(req.authedUser.email, endpoint.id, mediaParamsObj));
        }
        let remainingLimit = callerIsAdmin
          ? currentAdminSnap().remaining
          : Math.max(0, Math.floor(callingAcc?.limitBalance ?? 0));
        let limitVersion = callerIsAdmin
          ? 0
          : Math.max(0, Math.floor(callingAcc?.limitVersion ?? 0));
        let limitDeducted = false;
        if (!probeMode && upstreamResp.ok && callingAcc) {
          callingAcc.totalRequests += 1;
          if (endpoint.needKey) {
            globalConfig.upstreamLimitUsed = Math.max(0, Math.floor(globalConfig.upstreamLimitUsed || 0)) + 1;
            if (typeof globalConfig.upstreamLimitRemaining === 'number') {
              globalConfig.upstreamLimitRemaining = Math.max(0, Math.floor(globalConfig.upstreamLimitRemaining) - 1);
            }
            await persistAdminLiveConfigToDb();
            if (callerIsAdmin) limitDeducted = true;
          }
          if (!callerIsAdmin) {
            const saved = await mutateUserLimitAtomically(callingAcc.email, callingAcc, (curr) => ({
              limitBalance: Math.max(0, curr.limitBalance - 1),
              totalLimitUsed: curr.totalLimitUsed + 1,
            }));
            remainingLimit = saved ? saved.limitBalance : Math.max(0, Math.floor(callingAcc.limitBalance ?? 0));
            limitVersion = saved ? saved.version : limitVersion;
            limitDeducted = true;
          } else {
            remainingLimit = currentAdminSnap().remaining;
          }
          schedulePersist();
        }
        res.json({
          ok: upstreamResp.ok,
          id: endpoint.id,
          name: endpoint.name,
          endpoint: endpoint.path,
          latencyMs,
          remainingLimit,
          limitVersion,
          limitDeducted,
          media: {
            url: `/api/gateway/proxy?${mediaParams.toString()}`,
            contentType,
            outputType: endpoint.outputType || (contentType.startsWith('video/') ? 'mp4' : contentType.startsWith('audio/') ? 'mp3' : 'image'),
            byteLength: buf.length,
          },
        });
        return;
      }

      const rawText = await upstreamResp.text();
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = rawText.slice(0, 8000);
      }

      if (!upstreamResp.ok) {
        const msg = extractUpstreamMessage(parsed, `Upstream HTTP ${upstreamResp.status}`);
        const keyRejected =
          upstreamResp.status === 401 ||
          upstreamResp.status === 403 ||
          isKeyRejectionMsg(msg);

        const isJsonParamValidation =
          upstreamResp.status === 500 &&
          parsed !== null &&
          typeof parsed === 'object' &&
          /(?:wajib diisi|diperlukan|tidak boleh kosong|harus\s+\d+\s*-\s*\d+|masukkan salah satu parameter)/i.test(msg);

        // In zero-quota probeMode, HTTP 400 (or explicit JSON param-validation error, NOT key error) proves the endpoint is live!
        if (probeMode && !keyRejected && (upstreamResp.status === 400 || isJsonParamValidation)) {
          res.json({
            ok: true,
            probed: true,
            limitDeducted: false,
            id: endpoint.id,
            name: endpoint.name,
            endpoint: endpoint.path,
            latencyMs,
            message: endpoint.needKey
              ? 'Aktif & API Key diterima (tanpa memakan kuota).'
              : 'Aktif & siap menerima parameter (tanpa memakan kuota).',
          });
          return;
        }

        res.status(upstreamResp.status === 429 ? 429 : upstreamResp.status === 401 ? 401 : 502).json({
          ok: false,
          code: keyRejected ? 'NEXA_KEY_REQUIRED' : upstreamResp.status === 429 ? 'RATE_LIMIT' : 'UPSTREAM_ERROR',
          upstreamStatus: upstreamResp.status,
          latencyMs,
          limitDeducted: false,
          error: msg.slice(0, 260),
        });
        return;
      }

      // Check JSON-level failure/key error (supports top-level status:false and nested result.success:false)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const rec = parsed as Record<string, unknown>;
        const nestedRes =
          rec.result && typeof rec.result === 'object' && !Array.isArray(rec.result)
            ? (rec.result as Record<string, unknown>)
            : null;
        const recMsg = extractUpstreamMessage(rec, '');
        const isJsonFail = rec.status === false || nestedRes?.success === false;
        if (isJsonFail && isKeyRejectionMsg(recMsg)) {
          res.status(401).json({
            ok: false,
            code: /limit/i.test(recMsg) ? 'RATE_LIMIT' : 'NEXA_KEY_REQUIRED',
            latencyMs,
            limitDeducted: false,
            error: recMsg.slice(0, 240),
          });
          return;
        }
        // In zero-quota probeMode, missing-parameter JSON response proves endpoint is active without consuming credits!
        if (probeMode && isJsonFail && !isKeyRejectionMsg(recMsg)) {
          res.json({
            ok: true,
            probed: true,
            limitDeducted: false,
            id: endpoint.id,
            name: endpoint.name,
            endpoint: endpoint.path,
            latencyMs,
            message: endpoint.needKey
              ? 'Aktif & API Key diterima (tanpa memakan kuota).'
              : 'Aktif & siap menerima parameter (tanpa memakan kuota).',
          });
          return;
        }
        // Never cache JSON failures and never deduct user/upstream limit when upstream reports failure
        if (isJsonFail) {
          const safeRem = callerIsAdmin
            ? currentAdminSnap().remaining
            : Math.max(0, Math.floor(callingAcc?.limitBalance ?? 0));
          res.status(502).json({
            ok: false,
            code: 'UPSTREAM_ERROR',
            upstreamStatus: upstreamResp.status,
            latencyMs,
            remainingLimit: safeRem,
            limitDeducted: false,
            error: (recMsg || 'Endpoint mengembalikan status gagal. Saldo limit Anda tidak terpotong.').slice(0, 260),
            data: parsed,
          });
          return;
        }
      }

      if (!endpoint.needKey && upstreamResp.ok) {
        if (responseCache.size > 250) {
          const firstKey = responseCache.keys().next().value;
          if (firstKey) responseCache.delete(firstKey);
        }
        responseCache.set(cacheKey, { data: parsed, expiresAt: Date.now() + 30_000 });
      }

      // Record request stats & deduct 1 limit (user limit + real upstream limit tracking) on successful non-probe calls
      let remainingLimit = callerIsAdmin
        ? currentAdminSnap().remaining
        : Math.max(0, Math.floor(callingAcc?.limitBalance ?? 0));
      let limitVersion = callerIsAdmin
        ? 0
        : Math.max(0, Math.floor(callingAcc?.limitVersion ?? 0));
      let limitDeducted = false;
      if (!probeMode && upstreamResp.ok && callingAcc) {
        callingAcc.totalRequests += 1;
        if (endpoint.needKey) {
          globalConfig.upstreamLimitUsed = Math.max(0, Math.floor(globalConfig.upstreamLimitUsed || 0)) + 1;
          if (typeof globalConfig.upstreamLimitRemaining === 'number') {
            globalConfig.upstreamLimitRemaining = Math.max(0, Math.floor(globalConfig.upstreamLimitRemaining) - 1);
          }
          await persistAdminLiveConfigToDb();
          if (callerIsAdmin) limitDeducted = true;
        }
        if (!callerIsAdmin) {
          const saved = await mutateUserLimitAtomically(callingAcc.email, callingAcc, (curr) => ({
            limitBalance: Math.max(0, curr.limitBalance - 1),
            totalLimitUsed: curr.totalLimitUsed + 1,
          }));
          remainingLimit = saved ? saved.limitBalance : Math.max(0, Math.floor(callingAcc.limitBalance ?? 0));
          limitVersion = saved ? saved.version : limitVersion;
          limitDeducted = true;
        } else {
          remainingLimit = currentAdminSnap().remaining;
        }
        schedulePersist();
      }

      res.json({
        ok: true,
        id: endpoint.id,
        name: endpoint.name,
        endpoint: endpoint.path,
        upstreamStatus: upstreamResp.status,
        latencyMs,
        remainingLimit,
        limitVersion,
        limitDeducted,
        data: parsed,
      });
    } catch (err) {
      const isTimeout =
        err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      res.status(isTimeout ? 504 : 502).json({
        ok: false,
        code: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_ERROR',
        latencyMs: Date.now() - start,
        limitDeducted: false,
        error: isTimeout
          ? 'Server upstream sedang lambat (>18s). Coba ulangi beberapa detik lagi.'
          : err instanceof Error
          ? err.message
          : 'Gagal terhubung ke server API.',
      });
    }
  };

  app.get('/api/gateway/proxy', requireAuth, handleNexaProxy);
  app.post('/api/gateway/proxy', requireAuth, handleNexaProxy);
  app.get('/api/nexa/proxy', requireAuth, handleNexaProxy);
  app.post('/api/nexa/proxy', requireAuth, handleNexaProxy);

  // =========================================================================
  // NEXA API CATALOG & REAL-TIME UPDATE CHECKER
  // Exclusively powered by:
  //   https://api.nexadev.my.id (builtin + index.php?action=endpoints)
  // =========================================================================

  const canonicalizeEndpoint = (ep: NexaEndpointDef) => ({
    id: ep.id,
    name: ep.name,
    method: ep.method,
    path: ep.path,
    folder: ep.folder,
    subfolder: ep.subfolder || '',
    description: ep.description || '',
    outputType: ep.outputType || '',
    needKey: Boolean(ep.needKey),
    keyParam: ep.keyParam || 'key',
    params: (ep.params || []).map((p) => ({
      name: p.name,
      type: p.type,
      required: Boolean(p.required),
      placeholder: p.placeholder || '',
      defaultValue: p.defaultValue || '',
    })),
    updatedAt: ep.updatedAt || '',
  });

  const computeCatalogHash = (eps: NexaEndpointDef[]): string => {
    const normalized = eps
      .map(canonicalizeEndpoint)
      .sort((a, b) => a.id.localeCompare(b.id));
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(normalized))
      .digest('hex')
      .slice(0, 12);
  };

  const computeEndpointFieldChanges = (
    existing: NexaEndpointDef,
    rep: NexaEndpointDef
  ): string[] => {
    const changes: string[] = [];
    const shorten = (s: string, max = 60) => {
      const clean = s.replace(/\s+/g, ' ').trim();
      return clean.length > max ? `${clean.slice(0, max)}…` : clean;
    };

    const formatDiff = (label: string, a: string, b: string, max = 60) => {
      const sa = shorten(a, max);
      const sb = shorten(b, max);
      if (sa === sb) {
        return `${label}: "${sa}" (penyesuaian spasi/format)`;
      }
      return `${label}: "${sa}" → "${sb}"`;
    };

    if (existing.method !== rep.method) changes.push(`Method: ${existing.method} → ${rep.method}`);
    if (existing.path !== rep.path) changes.push(`Path: ${existing.path} → ${rep.path}`);
    if (existing.name !== rep.name) changes.push(formatDiff('Nama', existing.name, rep.name, 48));
    if (existing.folder !== rep.folder) changes.push(`Kategori: ${existing.folder} → ${rep.folder}`);
    if ((existing.subfolder || '') !== (rep.subfolder || '')) {
      changes.push(`Subkategori: "${existing.subfolder || '-'}" → "${rep.subfolder || '-'}"`);
    }
    if ((existing.outputType || '') !== (rep.outputType || '')) {
      changes.push(`Output: "${existing.outputType || '-'}" → "${rep.outputType || '-'}"`);
    }
    if (Boolean(existing.needKey) !== Boolean(rep.needKey)) {
      changes.push(`Butuh Key: ${existing.needKey ? 'Ya' : 'Tidak'} → ${rep.needKey ? 'Ya' : 'Tidak'}`);
    }
    if ((existing.keyParam || 'key') !== (rep.keyParam || 'key')) {
      changes.push(`Key Param: "${existing.keyParam || 'key'}" → "${rep.keyParam || 'key'}"`);
    }
    if ((existing.description || '') !== (rep.description || '')) {
      changes.push(`Deskripsi: "${shorten(existing.description || '-', 120)}" → "${shorten(rep.description || '-', 120)}"`);
    }

    const oldParams = new Map((existing.params || []).map((p) => [p.name, p]));
    const newParams = new Map((rep.params || []).map((p) => [p.name, p]));
    for (const [pName, np] of newParams.entries()) {
      const op = oldParams.get(pName);
      if (!op) {
        changes.push(`Param baru: "${pName}" (${np.type}${np.required ? ', wajib' : ''})`);
      } else {
        if (op.type !== np.type) changes.push(`Tipe param "${pName}": ${op.type} → ${np.type}`);
        if (Boolean(op.required) !== Boolean(np.required)) {
          changes.push(`Wajib param "${pName}": ${op.required ? 'Ya' : 'Tidak'} → ${np.required ? 'Ya' : 'Tidak'}`);
        }
        if ((op.placeholder || '') !== (np.placeholder || '')) {
          changes.push(`Placeholder "${pName}" diubah`);
        }
        if ((op.defaultValue || '') !== (np.defaultValue || '')) {
          changes.push(`Default "${pName}": "${shorten(op.defaultValue || '-', 24)}" → "${shorten(np.defaultValue || '-', 24)}"`);
        }
      }
    }
    for (const pName of oldParams.keys()) {
      if (!newParams.has(pName)) {
        changes.push(`Param dihapus: "${pName}"`);
      }
    }

    const oldOrder = (existing.params || []).map((p) => p.name).join(',');
    const newOrder = (rep.params || []).map((p) => p.name).join(',');
    if (oldOrder !== newOrder && oldParams.size === newParams.size && changes.length === 0) {
      changes.push(`Urutan param: [${oldOrder}] → [${newOrder}]`);
    }

    if ((existing.updatedAt || '') !== (rep.updatedAt || '')) {
      changes.push(`Waktu update upstream: "${existing.updatedAt || '-'}" → "${rep.updatedAt || '-'}"`);
    }

    return changes;
  };

  const fetchRemoteNexaEndpoints = async (): Promise<{
    endpoints: NexaEndpointDef[];
    builtinOk: boolean;
    customOk: boolean;
    builtinCount: number;
    customCount: number;
  }> => {
    const bust = Date.now();
    const fetchHeaders = {
      'User-Agent': 'GalaxyHub-Updater/4.0 (+https://t.me/WahyuDevWeb)',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
    };

    const [homeRes, customRes] = await Promise.all([
      fetch(`${NEXA_API_BASE}/?_gh=${bust}`, {
        cache: 'no-store',
        headers: fetchHeaders,
        signal: AbortSignal.timeout(12_000),
      }).catch(() => null),
      fetch(`${NEXA_API_BASE}/index.php?action=endpoints&_gh=${bust}`, {
        cache: 'no-store',
        headers: fetchHeaders,
        signal: AbortSignal.timeout(12_000),
      }).catch(() => null),
    ]);

    const builtins: Array<Record<string, unknown>> = [];
    let builtinOk = false;
    if (homeRes && homeRes.ok) {
      const homeHtml = await homeRes.text();
      const match =
        homeHtml.match(/const\s+builtinEndpoints\s*=\s*(\[[\s\S]*?\]);\s*\n/) ||
        homeHtml.match(/const\s+builtinEndpoints\s*=\s*(\[[\s\S]*?\]);/);
      if (match) {
        try {
          const parsed = JSON.parse(match[1]) as unknown;
          if (Array.isArray(parsed)) {
            builtins.push(...(parsed as Array<Record<string, unknown>>));
            builtinOk = parsed.length > 0;
          }
        } catch {
          // Ignore malformed JSON array in remote HTML
        }
      }
    }

    const custom: Array<Record<string, unknown>> = [];
    let customOk = false;
    if (customRes && customRes.ok) {
      try {
        const customJson = (await customRes.json()) as { data?: unknown };
        if (Array.isArray(customJson?.data)) {
          custom.push(...customJson.data);
          customOk = true;
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    if (!builtinOk && !customOk) {
      throw new Error('Tidak dapat terhubung ke server api.nexadev.my.id saat ini.');
    }

    const byId = new Map<string, NexaEndpointDef>();
    for (const raw of [...builtins, ...custom]) {
      const rawPath = String(raw.path || '/').trim();
      const normPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
      const method: 'GET' | 'POST' =
        String(raw.m || raw.method || 'GET').toUpperCase() === 'POST' ? 'POST' : 'GET';
      const id = String(
        raw.id || `${method}_${normPath}`.replace(/[^a-zA-Z0-9_-]/g, '_')
      ).trim();
      const folder = String(raw.folder || 'Tools').trim() || 'Tools';
      const rawParams = Array.isArray(raw.params) ? raw.params : [];
      const params = rawParams
        .filter((p) => p && typeof p === 'object' && ('n' in p || 'name' in p))
        .map((p) => {
          const rec = p as Record<string, unknown>;
          const name = String(rec.n || rec.name || '').trim();
          const rawT = String(rec.t || rec.type || 'string').toLowerCase();
          const type: 'text' | 'number' | 'boolean' =
            rawT === 'number' || rawT === 'int'
              ? 'number'
              : rawT === 'boolean' || rawT === 'bool'
              ? 'boolean'
              : 'text';
          const required = Boolean(rec.r === 1 || rec.r === true || rec.required === true);
          const placeholder = scrubNexaText(String(rec.d || rec.placeholder || '').trim().slice(0, 140));
          const defaultValue = String(rec.def || rec.defaultValue || '').trim().slice(0, 120);
          return { name, type, required, placeholder, defaultValue };
        })
        .filter((p) => p.name.length > 0);

      const needKey = Boolean(raw.needKey);
      byId.set(id, {
        id,
        name: scrubNexaText(String(raw.name || id).trim()) || String(raw.name || id).trim(),
        method,
        path: normPath,
        folder,
        subfolder: String(raw.subfolder || '').trim(),
        description:
          scrubNexaText(String(raw.desc || raw.description || '')) ||
          `Endpoint ${folder} GalaxyHub.`,
        outputType: String(raw.outputType || '').trim(),
        needKey,
        keyParam: String(raw.keyParam || 'key').trim() || 'key',
        keyDesc: needKey
          ? 'Menggunakan 1 jalur API Key server GalaxyHub.'
          : 'Gratis 100% publik tanpa API key',
        example: '',
        params,
        updatedAt: String(raw.updated_at || raw.created_at || '').trim(),
      });
    }

    return {
      endpoints: Array.from(byId.values()),
      builtinOk,
      customOk,
      builtinCount: builtins.length,
      customCount: custom.length,
    };
  };

  const buildUpdateReportText = (payload: {
    checkedAt: string;
    localEndpoints: number;
    remoteEndpoints: number;
    localHash: string;
    remoteHash: string;
    builtinOk: boolean;
    customOk: boolean;
    newEndpoints: Array<{ id: string; name: string; method: string; path: string; folder: string; needKey: boolean; params: Array<{ name: string; type: string; required: boolean }> }>;
    updatedEndpoints: Array<{ id: string; name: string; method: string; path: string; folder: string; reason: string; changes: string[] }>;
    removedEndpoints: Array<{ id: string; name: string; method: string; path: string; folder: string }>;
    newFolders: string[];
    removedFolders: string[];
  }): string => {
    const hasChanges =
      payload.newEndpoints.length > 0 ||
      payload.updatedEndpoints.length > 0 ||
      payload.removedEndpoints.length > 0 ||
      payload.localHash !== payload.remoteHash;

    const lines: string[] = [
      'LAPORAN CEK UPDATE GALAXYHUB (api.nexadev.my.id)',
      `Waktu Cek : ${new Date(payload.checkedAt).toLocaleString('id-ID')}`,
      `Sumber    : https://api.nexadev.my.id (builtin: ${payload.builtinOk ? 'OK' : 'GAGAL'}, custom: ${payload.customOk ? 'OK' : 'GAGAL'})`,
      `Endpoint  : Lokal ${payload.localEndpoints} -> Remote ${payload.remoteEndpoints}`,
      `Hash SHA  : Lokal ${payload.localHash} | Remote ${payload.remoteHash}`,
      `Status    : ${hasChanges ? 'ADA PERUBAHAN TERDETEKSI' : '100% SINKRON / VERSI TERBARU'}`,
    ];

    if (payload.newFolders.length > 0) {
      lines.push('', `KATEGORI BARU (${payload.newFolders.length}): ${payload.newFolders.join(', ')}`);
    }
    if (payload.removedFolders.length > 0) {
      lines.push('', `KATEGORI DIHAPUS (${payload.removedFolders.length}): ${payload.removedFolders.join(', ')}`);
    }

    if (payload.newEndpoints.length > 0) {
      lines.push('', `[+] ENDPOINT BARU (${payload.newEndpoints.length}):`);
      for (const ep of payload.newEndpoints) {
        const pStr = ep.params.length
          ? ep.params.map((p) => `${p.name}:${p.type}${p.required ? '*' : ''}`).join(', ')
          : 'tanpa param';
        lines.push(`- ${ep.method} ${ep.path} | ${ep.name} [${ep.folder}] | ${ep.needKey ? 'KEY' : 'PUBLIK'} | param: ${pStr}`);
      }
    }

    if (payload.updatedEndpoints.length > 0) {
      lines.push('', `[~] ENDPOINT DIPERBARUI (${payload.updatedEndpoints.length}):`);
      for (const ep of payload.updatedEndpoints) {
        lines.push(`- ${ep.method} ${ep.path} | ${ep.name} [${ep.folder}]`);
        for (const c of ep.changes) {
          lines.push(`  • ${c}`);
        }
      }
    }

    if (payload.removedEndpoints.length > 0) {
      lines.push('', `[-] ENDPOINT DIHAPUS (${payload.removedEndpoints.length}):`);
      for (const ep of payload.removedEndpoints) {
        lines.push(`- ${ep.method} ${ep.path} | ${ep.name} [${ep.folder}]`);
      }
    }

    if (!hasChanges) {
      lines.push('', 'Tidak ada endpoint baru, perubahan field/parameter, maupun endpoint yang dihapus.');
    } else {
      lines.push('', 'Kirim laporan ini untuk dicek & disinkronkan ke project GitHub GalaxyHub.');
    }

    return lines.join('\n');
  };

  // Real-time Check Update exclusively from https://api.nexadev.my.id (ADMIN ONLY)
  app.get('/api/updates/check', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    setNoStoreHeaders(res);
    try {
      const remote = await fetchRemoteNexaEndpoints();
      const remoteEndpoints = remote.endpoints;

      const localEpMap = new Map<string, NexaEndpointDef>();
      for (const ep of dynamicEndpoints) localEpMap.set(ep.id, ep);
      const remoteEpMap = new Map<string, NexaEndpointDef>();
      for (const rep of remoteEndpoints) remoteEpMap.set(rep.id, rep);

      const newEndpoints: Array<{
        id: string;
        name: string;
        method: string;
        path: string;
        folder: string;
        needKey: boolean;
        params: Array<{ name: string; type: string; required: boolean }>;
        reason: string;
      }> = [];
      const updatedEndpoints: Array<{
        id: string;
        name: string;
        method: string;
        path: string;
        folder: string;
        reason: string;
        changes: string[];
      }> = [];
      const removedEndpoints: Array<{
        id: string;
        name: string;
        method: string;
        path: string;
        folder: string;
      }> = [];

      for (const rep of remoteEndpoints) {
        const existing = localEpMap.get(rep.id);
        if (!existing) {
          newEndpoints.push({
            id: rep.id,
            name: rep.name,
            method: rep.method,
            path: rep.path,
            folder: rep.folder,
            needKey: rep.needKey,
            params: rep.params.map((p) => ({ name: p.name, type: p.type, required: p.required })),
            reason: 'Endpoint Baru',
          });
        } else {
          const changes = computeEndpointFieldChanges(existing, rep);
          if (changes.length > 0) {
            updatedEndpoints.push({
              id: rep.id,
              name: rep.name,
              method: rep.method,
              path: rep.path,
              folder: rep.folder,
              reason: changes.join(' · '),
              changes,
            });
          }
        }
      }

      // Only detect removals when BOTH upstream sources responded OK to prevent false positives during outages
      if (remote.builtinOk && remote.customOk) {
        for (const existing of dynamicEndpoints) {
          if (!remoteEpMap.has(existing.id)) {
            removedEndpoints.push({
              id: existing.id,
              name: existing.name,
              method: existing.method,
              path: existing.path,
              folder: existing.folder,
            });
          }
        }
      }

      const localFolderSet = new Set(dynamicFolders);
      const remoteFolderSet = new Set(remoteEndpoints.map((e) => e.folder));
      const newFolders = Array.from(remoteFolderSet).filter((f) => !localFolderSet.has(f));
      const removedFolders =
        remote.builtinOk && remote.customOk
          ? Array.from(localFolderSet).filter((f) => !remoteFolderSet.has(f))
          : [];

      const localHash = computeCatalogHash(dynamicEndpoints);
      const remoteHash =
        remote.builtinOk && remote.customOk
          ? computeCatalogHash(remoteEndpoints)
          : localHash;
      const hasUpdates =
        newEndpoints.length > 0 ||
        updatedEndpoints.length > 0 ||
        removedEndpoints.length > 0 ||
        (remote.builtinOk && remote.customOk && localHash !== remoteHash);

      const checkedAt = new Date().toISOString();
      const reportText = buildUpdateReportText({
        checkedAt,
        localEndpoints: dynamicEndpoints.length,
        remoteEndpoints: remoteEndpoints.length,
        localHash,
        remoteHash,
        builtinOk: remote.builtinOk,
        customOk: remote.customOk,
        newEndpoints,
        updatedEndpoints,
        removedEndpoints,
        newFolders,
        removedFolders,
      });

      res.json({
        ok: true,
        hasUpdates,
        checkedAt,
        lastSyncAt: lastCatalogSyncAt || null,
        localHash,
        remoteHash,
        sources: {
          api: NEXA_API_BASE,
          builtinOk: remote.builtinOk,
          customOk: remote.customOk,
          builtinCount: remote.builtinCount,
          customCount: remote.customCount,
        },
        totals: {
          localEndpoints: dynamicEndpoints.length,
          remoteEndpoints: remoteEndpoints.length,
        },
        diff: {
          newEndpoints,
          updatedEndpoints,
          removedEndpoints,
          newFolders,
          removedFolders,
        },
        reportText,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal memeriksa pembaruan dari api.nexadev.my.id.',
      });
    }
  });

  // Apply live updates exclusively from https://api.nexadev.my.id into memory & PostgreSQL (Admin only)
  app.post('/api/updates/apply', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    setNoStoreHeaders(res);
    try {
      const remote = await fetchRemoteNexaEndpoints();
      const remoteEndpoints = remote.endpoints;

      let addedEp = 0;
      let updatedEp = 0;
      let removedEp = 0;
      const appliedNames: string[] = [];

      if (remoteEndpoints.length > 0) {
        if (remote.builtinOk && remote.customOk) {
          const prevMap = new Map<string, NexaEndpointDef>();
          for (const ep of dynamicEndpoints) prevMap.set(ep.id, ep);
          const nextIds = new Set<string>();
          for (const rep of remoteEndpoints) {
            nextIds.add(rep.id);
            const prev = prevMap.get(rep.id);
            if (!prev) {
              addedEp += 1;
              appliedNames.push(rep.name);
            } else if (computeEndpointFieldChanges(prev, rep).length > 0) {
              updatedEp += 1;
              appliedNames.push(rep.name);
            }
          }
          for (const prev of dynamicEndpoints) {
            if (!nextIds.has(prev.id)) {
              removedEp += 1;
              appliedNames.push(`-${prev.name}`);
            }
          }
          rebuildEndpointCatalog(remoteEndpoints);
        } else {
          const mergedEpMap = new Map<string, NexaEndpointDef>();
          for (const ep of dynamicEndpoints) mergedEpMap.set(ep.id, ep);
          for (const rep of remoteEndpoints) {
            const prev = mergedEpMap.get(rep.id);
            if (!prev) {
              addedEp += 1;
              appliedNames.push(rep.name);
            } else if (computeEndpointFieldChanges(prev, rep).length > 0) {
              updatedEp += 1;
              appliedNames.push(rep.name);
            }
            mergedEpMap.set(rep.id, rep);
          }
          rebuildEndpointCatalog(Array.from(mergedEpMap.values()));
        }
      }

      const nowIso = new Date().toISOString();
      lastCatalogSyncAt = nowIso;
      responseCache.clear();

      if (isSqlConfigured()) {
        await Promise.all([
          setAppSetting('synced_nexa_endpoints', JSON.stringify(dynamicEndpoints)),
          setAppSetting('last_catalog_sync_at', nowIso),
        ]);
      }
      lastSharedConfigSyncMs = Date.now();

      if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
        try {
          const epPath = path.resolve(process.cwd(), 'src', 'data', 'nexaEndpoints.ts');
          const freeCount = dynamicEndpoints.filter((e) => !e.needKey).length;
          const needKeyCount = dynamicEndpoints.length - freeCount;
          const epContent = `// Full endpoint catalog exclusively synced from https://api.nexadev.my.id\n// Total: ${dynamicEndpoints.length} endpoints (${freeCount} public free, ${needKeyCount} needKey via /home)\n// Last auto-sync: ${nowIso}\n\nexport interface NexaEndpointParam {\n  name: string;\n  type: 'text' | 'number' | 'boolean';\n  required: boolean;\n  placeholder: string;\n  defaultValue: string;\n}\n\nexport interface NexaEndpointDef {\n  id: string;\n  name: string;\n  method: 'GET' | 'POST';\n  path: string;\n  folder: string;\n  subfolder: string;\n  description: string;\n  outputType: string;\n  needKey: boolean;\n  keyParam: string;\n  keyDesc: string;\n  example: string;\n  params: NexaEndpointParam[];\n  updatedAt: string;\n}\n\nexport const NEXA_API_BASE = 'https://api.nexadev.my.id';\nexport const NEXA_DASHBOARD_URL = 'https://api.nexadev.my.id/home';\n\nexport const NEXA_FOLDERS: string[] = ${JSON.stringify(dynamicFolders, null, 2)};\n\nexport const NEXA_ENDPOINTS: NexaEndpointDef[] = ${JSON.stringify(dynamicEndpoints, null, 2)};\n`;
          fs.writeFileSync(epPath, epContent, 'utf8');
        } catch {
          // Ignore read-only filesystem errors
        }
      }

      res.json({
        ok: true,
        syncedAt: nowIso,
        addedEndpoints: addedEp,
        updatedEndpoints: updatedEp,
        removedEndpoints: removedEp,
        appliedNames,
        totalEndpoints: dynamicEndpoints.length,
        hash: computeCatalogHash(dynamicEndpoints),
        folders: dynamicFolders,
        endpoints: dynamicEndpoints,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menerapkan update otomatis.',
      });
    }
  });

  // Admin One-Path NexaDev API Key Configuration (https://api.nexadev.my.id/home)
  app.get('/api/admin/nexa-config', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    await refreshSharedServerConfigIfStale();
    setNoStoreHeaders(res);
    const effective = getEffectiveGlobalApiKey();
    const envSet = Boolean((process.env.NEXA_API_KEY || '').trim());
    const dbSet = Boolean(globalConfig.globalApiKey.trim());
    res.json({
      ok: true,
      configured: Boolean(effective),
      globalKeyReady: Boolean(effective),
      persistedToDb: isSqlConfigured(),
      maskedKey: effective,
      keyLength: effective.length,
      source: dbSet ? 'database' : envSet ? 'env' : 'none',
      dashboardUrl: NEXA_DASHBOARD_URL,
      lastSyncAt: lastCatalogSyncAt || null,
      totalEndpoints: dynamicEndpoints.length,
      totalNeedKey: dynamicEndpoints.filter((e) => e.needKey).length,
    });
  });

  const validateNexaApiKeyLive = async (
    candidateKey: string
  ): Promise<{ valid: boolean; latencyMs: number; message: string; reason?: string; scope?: 'all' | 'home_only' }> => {
    const clean = candidateKey.trim();
    if (!clean) {
      return { valid: false, latencyMs: 0, message: '', reason: 'API Key masih kosong.' };
    }

    const extractCheckMsg = (json: Record<string, unknown> | null): string =>
      String(json?.result || json?.message || json?.msg || json?.error || '').trim();

    const buildShortKeyHint = (): string => {
      const onlyDigits = /^\d+$/.test(clean);
      if (clean.length <= 6 && onlyDigits) {
        return ` Terdeteksi hanya ${clean.length} karakter angka — pastikan Anda menyalin API Key lengkap dari menu API Key di api.nexadev.my.id/home, bukan PIN/limit/password atau key lama yang sudah di-reset.`;
      }
      if (clean.length <= 6) {
        return ` Terdeteksi hanya ${clean.length} karakter — pastikan API Key disalin utuh tanpa terpotong dari api.nexadev.my.id/home.`;
      }
      return ' Pastikan salin API Key aktif terbaru langsung dari menu API Key di api.nexadev.my.id/home (bukan password login atau key yang sudah di-reset).';
    };

    type ProbeResult = {
      kind: 'valid' | 'rate_limited' | 'rejected' | 'server_error' | 'network_error';
      msg?: string;
      status?: number;
    };

    const probeOnce = async (targetUrl: string): Promise<ProbeResult> => {
      try {
        const upstreamResp = await fetch(targetUrl, {
          method: 'GET',
          headers: { Accept: 'application/json, text/plain, */*', 'User-Agent': 'GalaxyHub-KeyCheck/1.0' },
          signal: AbortSignal.timeout(9000),
        });
        const text = await upstreamResp.text();
        let json: Record<string, unknown> | null = null;
        try {
          json = JSON.parse(text) as Record<string, unknown>;
        } catch {
          json = null;
        }
        const msg = extractCheckMsg(json);

        if (upstreamResp.status === 401 || upstreamResp.status === 403 || isKeyRejectionMsg(msg)) {
          return { kind: 'rejected', msg: msg || `HTTP ${upstreamResp.status}`, status: upstreamResp.status };
        }
        if (upstreamResp.status === 429) {
          return { kind: 'rate_limited', msg, status: 429 };
        }
        // Missing-param (status:false without key error) proves the key PASSED auth with 0 quota used
        if (
          upstreamResp.status === 400 ||
          (upstreamResp.ok && (json?.status === true || (json?.status === false && !isKeyRejectionMsg(msg))))
        ) {
          return { kind: 'valid', msg, status: upstreamResp.status };
        }
        if (upstreamResp.status >= 500) {
          return {
            kind: 'server_error',
            msg: `Server api.nexadev.my.id sedang bermasalah (HTTP ${upstreamResp.status}).`,
            status: upstreamResp.status,
          };
        }
        if (upstreamResp.ok) {
          return { kind: 'valid', msg, status: upstreamResp.status };
        }
        return { kind: 'server_error', msg: msg || `HTTP ${upstreamResp.status}`, status: upstreamResp.status };
      } catch (err) {
        const errMsg =
          err instanceof Error && err.name === 'TimeoutError'
            ? 'Waktu cek habis (server tujuan lambat merespons).'
            : err instanceof Error
            ? err.message
            : 'Gagal terhubung ke api.nexadev.my.id.';
        return { kind: 'network_error', msg: errMsg };
      }
    };

    const t0 = Date.now();
    const apiProbePaths = ['/api/suno/', '/api/text2music/'];
    let lastErr = '';
    let rejectedApiMsg = '';

    for (const path of apiProbePaths) {
      const outcome = await probeOnce(`${NEXA_API_BASE}${path}?key=${encodeURIComponent(clean)}`);
      if (outcome.kind === 'valid' || outcome.kind === 'rate_limited') {
        return {
          valid: true,
          scope: 'all',
          latencyMs: Date.now() - t0,
          message:
            outcome.kind === 'rate_limited'
              ? 'API Key terdeteksi valid (rate limit sementara di server tujuan).'
              : 'API Key VALID & otomatis langsung terhubung ke api.nexadev.my.id/home!',
        };
      }
      if (outcome.kind === 'rejected') {
        rejectedApiMsg = outcome.msg || 'API key tidak valid.';
        break;
      }
      lastErr = outcome.msg || lastErr;
    }

    // Fallback check against /home/api.php (MUST include &url= because missing url returns before key validation)
    const homeOutcome = await probeOnce(
      `${NEXA_API_BASE}/home/api.php?url=${encodeURIComponent('https://vt.tiktok.com/test')}&key=${encodeURIComponent(clean)}`
    );
    if (homeOutcome.kind === 'valid' || homeOutcome.kind === 'rate_limited') {
      return {
        valid: true,
        scope: 'home_only',
        latencyMs: Date.now() - t0,
        message: rejectedApiMsg
          ? 'API Key VALID di /home/api.php, tetapi ditolak di endpoint /api/suno/.'
          : 'API Key VALID & otomatis langsung terhubung ke api.nexadev.my.id/home!',
      };
    }

    if (rejectedApiMsg || homeOutcome.kind === 'rejected') {
      const finalMsg = rejectedApiMsg || homeOutcome.msg || 'API key tidak valid.';
      return {
        valid: false,
        latencyMs: Date.now() - t0,
        message: '',
        reason: `Ditolak oleh server api.nexadev.my.id (${finalMsg}).${buildShortKeyHint()}`,
      };
    }

    return {
      valid: false,
      latencyMs: Date.now() - t0,
      message: '',
      reason: `Tidak bisa memverifikasi API Key saat ini: ${homeOutcome.msg || lastErr || 'Server tujuan tidak merespons.'}`,
    };
  };

  app.post('/api/admin/nexa-config/verify', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const candidateKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim().slice(0, 160) : '';
      const targetKey = candidateKey || getEffectiveGlobalApiKey();
      if (!targetKey) {
        res.status(400).json({
          ok: false,
          keyValid: false,
          status: 'missing',
          error: 'Belum ada API Key yang tersimpan. Tempel API Key dari api.nexadev.my.id/home terlebih dahulu.',
        });
        return;
      }

      const check = await validateNexaApiKeyLive(targetKey);
      if (!check.valid) {
        res.status(400).json({
          ok: false,
          keyValid: false,
          status: 'invalid',
          latencyMs: check.latencyMs,
          error: check.reason || 'API Key tidak valid atau tidak aktif.',
        });
        return;
      }

      let saved = false;
      if (candidateKey) {
        globalConfig.globalApiKey = candidateKey;
        globalConfig.updatedAt = new Date().toISOString();
        schedulePersist();
        if (isSqlConfigured()) {
          await setAppSetting('global_nexa_api_key', candidateKey);
        }
        lastSharedConfigSyncMs = Date.now();
        saved = true;
      } else if (isSqlConfigured() && targetKey) {
        // Ensure already-active local/env key is mirrored into PostgreSQL so every serverless instance sees it
        await setAppSetting('global_nexa_api_key', targetKey);
        lastSharedConfigSyncMs = Date.now();
      }

      res.json({
        ok: true,
        keyValid: true,
        saved,
        status: 'connected',
        configured: true,
        globalKeyReady: true,
        persistedToDb: isSqlConfigured(),
        maskedKey: targetKey,
        scope: check.scope || 'all',
        latencyMs: check.latencyMs,
        message: saved
          ? isSqlConfigured()
            ? `API Key AKTIF (${check.latencyMs}ms)! Otomatis langsung disimpan permanen & mengganti key sebelumnya.`
            : `API Key AKTIF (${check.latencyMs}ms)! Catatan: Database Cloudflare D1 (CLOUDFLARE_*) belum disetel di server, jadi key bisa hilang saat redeploy/refresh serverless.`
          : check.message,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        keyValid: false,
        error: err instanceof Error ? err.message : 'Gagal memeriksa API Key.',
      });
    }
  });

  app.post('/api/admin/nexa-config', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const rawKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim().slice(0, 160) : '';

      // If admin pasted a new key, validate it LIVE before saving so wrong keys are caught immediately!
      if (rawKey) {
        const check = await validateNexaApiKeyLive(rawKey);
        if (!check.valid) {
          res.status(400).json({
            ok: false,
            keyValid: false,
            status: 'invalid',
            latencyMs: check.latencyMs,
            error: check.reason || 'API Key dari api.nexadev.my.id/home tidak valid.',
          });
          return;
        }
        globalConfig.globalApiKey = rawKey;
        globalConfig.updatedAt = new Date().toISOString();
        schedulePersist();
        if (isSqlConfigured()) {
          await setAppSetting('global_nexa_api_key', rawKey);
        }
        lastSharedConfigSyncMs = Date.now();
        const masked =
          rawKey.length > 8 ? `${rawKey.slice(0, 4)}••••${rawKey.slice(-4)}` : '••••••••';
        res.json({
          ok: true,
          keyValid: true,
          status: 'connected',
          scope: check.scope || 'all',
          configured: true,
          maskedKey: masked,
          keyLength: rawKey.length,
          latencyMs: check.latencyMs,
          source: 'database',
          message:
            check.scope === 'home_only'
              ? `${check.message} (${check.latencyMs}ms)`
              : `API Key VALID (${check.latencyMs}ms)! Otomatis langsung terhubung untuk seluruh endpoint ber-key.`,
        });
        return;
      }

      // Empty input -> clear DB override and fall back to server default key (NEXA_API_KEY)
      globalConfig.globalApiKey = '';
      globalConfig.updatedAt = new Date().toISOString();
      schedulePersist();
      if (isSqlConfigured()) {
        await setAppSetting('global_nexa_api_key', '');
      }
      lastSharedConfigSyncMs = Date.now();
      const effective = getEffectiveGlobalApiKey();
      const masked =
        effective.length > 8
          ? `${effective.slice(0, 4)}••••${effective.slice(-4)}`
          : effective
          ? '••••••••'
          : '';
      res.json({
        ok: true,
        keyValid: Boolean(effective),
        status: effective ? 'connected' : 'missing',
        configured: Boolean(effective),
        maskedKey: masked,
        source: effective ? 'env' : 'none',
        message: effective
          ? 'Berhasil kembali memakai Kunci Bawaan Server.'
          : 'API Key kustom dihapus. Belum ada kunci bawaan server yang terpasang.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menyimpan API Key.',
      });
    }
  });

  // Admin real-time upstream limit sync from https://api.nexadev.my.id/home/dashboard.php
  const getAdminLimitSnapshot = () => {
    const total = Math.max(0, Math.floor(globalConfig.upstreamLimitTotal || 0));
    const used = Math.max(0, Math.floor(globalConfig.upstreamLimitUsed || 0));
    const remaining =
      typeof globalConfig.upstreamLimitRemaining === 'number' &&
      Number.isFinite(globalConfig.upstreamLimitRemaining)
        ? Math.max(0, Math.floor(globalConfig.upstreamLimitRemaining))
        : Math.max(0, total - used);
    return { total, used, remaining };
  };

  const parseNexaDashboardLimit = (html: string): { total?: number; used?: number; remaining?: number } => {
    // Exact dashboard.php DOM pattern: <span ... id="limitValue">205</span><span class="mc-unit"> / 5</span>
    const domPair = html.match(/id=["']limitValue["'][^>]*>\s*([\d.,]+)\s*<\/span>\s*<span[^>]*>\s*\/\s*([\d.,]+)/i);
    if (domPair) {
      const rem = Number(domPair[1].replace(/[.,]/g, ''));
      const tot = Number(domPair[2].replace(/[.,]/g, ''));
      if (Number.isFinite(rem) && Number.isFinite(tot) && tot >= 0) {
        const usedMatch = html.match(/id=["'](?:reqToday|todayCount|reqValue)["'][^>]*>\s*([\d.,]+)\s*<\/span>/i);
        const used = usedMatch ? Number(usedMatch[1].replace(/[.,]/g, '')) : undefined;
        return {
          remaining: Math.floor(rem),
          total: Math.floor(tot),
          used: typeof used === 'number' && Number.isFinite(used) ? Math.floor(used) : undefined,
        };
      }
    }

    const clean = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const extractNum = (re: RegExp): number | undefined => {
      const m = clean.match(re);
      if (!m || !m[1]) return undefined;
      const n = Number(m[1].replace(/[.,\s]/g, ''));
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
    };
    const remSlash = clean.match(/limit\s*tersisa[^\d]{0,30}(\d[\d.,]*)\s*\/\s*(\d[\d.,]*)/i);
    if (remSlash) {
      const rem = Number(remSlash[1].replace(/[.,]/g, ''));
      const tot = Number(remSlash[2].replace(/[.,]/g, ''));
      if (Number.isFinite(rem) && Number.isFinite(tot)) {
        return { remaining: Math.floor(rem), total: Math.floor(tot) };
      }
    }
    const remaining = extractNum(/(?:sisa\s*limit|remaining\s*limit|limit\s*tersisa|sisa\s*kuota)[^\d]{0,20}(\d[\d.,]*)/i);
    const total = extractNum(/(?:total\s*limit|max\s*limit|batas\s*limit|kuota\s*total)[^\d]{0,20}(\d[\d.,]*)/i);
    const used = extractNum(/(?:limit\s*terpakai|used\s*limit|request\s*hari\s*ini|terpakai)[^\d]{0,20}(\d[\d.,]*)/i);
    return { total, used, remaining };
  };

  let lastNexaAutoSyncAttemptAt = 0;
  let lastNexaAutoLoginFailAt = 0;

  const extractPhpSessIdFromHeaders = (headers: Headers): string => {
    const anyHeaders = headers as unknown as { getSetCookie?: () => string[] };
    const list: string[] = [];
    if (typeof anyHeaders.getSetCookie === 'function') {
      list.push(...anyHeaders.getSetCookie());
    } else {
      const single = headers.get('set-cookie');
      if (single) list.push(single);
    }
    for (const raw of list) {
      const match = raw.match(/PHPSESSID=([^;,\s]+)/i);
      if (match && match[1]) {
        return `PHPSESSID=${match[1].trim()}`;
      }
    }
    return '';
  };

  const getEffectiveNexaAuth = () => {
    const envUser = (process.env.NEXA_HOME_USERNAME || '').trim();
    const envPass = process.env.NEXA_HOME_PASSWORD || '';
    const envCookie = normalizePhpSessIdCookie(process.env.NEXA_HOME_PHPSESSID || '');

    const dbUser = (globalConfig.nexaHomeUsername || '').trim();
    const dbPass = decryptNexaSecret(globalConfig.nexaHomePasswordEnc);
    const dbCookie = normalizePhpSessIdCookie(globalConfig.nexaSessionCookie || '');

    const username = envUser || dbUser;
    const password = envPass || dbPass;
    const cookie = dbCookie || envCookie;
    const loginSource: 'env' | 'panel' | 'none' =
      envUser && envPass ? 'env' : dbUser && dbPass ? 'panel' : 'none';
    const cookieSource: 'env' | 'panel' | 'none' = dbCookie ? 'panel' : envCookie ? 'env' : 'none';

    return {
      username,
      password,
      cookie,
      loginConfigured: Boolean(username && password),
      cookieConfigured: Boolean(cookie),
      loginSource,
      cookieSource,
      authSource:
        loginSource !== 'none'
          ? `${loginSource}-login`
          : cookieSource !== 'none'
          ? `${cookieSource}-cookie`
          : 'none',
    };
  };

  const loginToNexaHome = async (
    username: string,
    password: string
  ): Promise<{ ok: true; cookie: string } | { ok: false; error: string }> => {
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      return { ok: false, error: 'Username dan password akun Nexa API wajib diisi.' };
    }
    const loginUrl = `${NEXA_DASHBOARD_URL}/login.php`;
    const ua = 'Mozilla/5.0 (compatible; GalaxyHub-Gateway/3.0)';

    try {
      // 1. Prime PHP session cookie from login page
      const initResp = await fetch(loginUrl, {
        headers: {
          'User-Agent': ua,
          Accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      });
      let cookie = extractPhpSessIdFromHeaders(initResp.headers);

      // 2. Submit username & password via standard form POST
      const body = new URLSearchParams({
        username: cleanUser,
        password,
      }).toString();

      const postResp = await fetch(loginUrl, {
        method: 'POST',
        headers: {
          'User-Agent': ua,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'text/html,application/xhtml+xml',
          Origin: NEXA_API_BASE,
          Referer: loginUrl,
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body,
        redirect: 'manual',
        signal: AbortSignal.timeout(12_000),
      });

      const rotatedCookie = extractPhpSessIdFromHeaders(postResp.headers);
      if (rotatedCookie) cookie = rotatedCookie;

      if (postResp.status >= 300 && postResp.status < 400) {
        const loc = postResp.headers.get('location') || '';
        if (/login\.php/i.test(loc)) {
          return {
            ok: false,
            error: 'Login ditolak oleh api.nexadev.my.id/home. Periksa kembali username dan password Anda.',
          };
        }
        if (!cookie) {
          return {
            ok: false,
            error: 'Login berhasil dialihkan tetapi server tidak mengembalikan cookie PHPSESSID.',
          };
        }
        return { ok: true, cookie };
      }

      const html = await postResp.text().catch(() => '');
      const hasDashboardMarker = /id=["']limitValue["']|ajax=realtime_traffic/i.test(html);
      if (hasDashboardMarker && cookie) {
        return { ok: true, cookie };
      }

      const errMatch = html.match(/class=["'][^"']*(?:alert|error|msg)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
      const extractedErr = errMatch
        ? errMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)
        : '';

      return {
        ok: false,
        error:
          extractedErr ||
          'Login ke api.nexadev.my.id/home gagal. Periksa username/password atau gunakan cache PHPSESSID.',
      };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? `Gagal menghubungi halaman login Nexa API: ${err.message}`
            : 'Gagal menghubungi halaman login api.nexadev.my.id/home.',
      };
    }
  };

  const fetchNexaDashboardQuota = async (
    cookie: string
  ): Promise<
    | { ok: true; remaining?: number; total?: number; used?: number }
    | { ok: false; authExpired?: boolean; status: number; error: string }
  > => {
    const baseHeaders = {
      Cookie: cookie,
      'User-Agent': 'Mozilla/5.0 (compatible; GalaxyHub-Gateway/3.0)',
      Accept: 'application/json, text/html;q=0.9',
    };

    let remaining: number | undefined;
    let total: number | undefined;
    let used: number | undefined;
    let authRejected = false;

    // 1. Primary fast real-time JSON endpoint on dashboard.php
    try {
      const rtResp = await fetch(`${NEXA_DASHBOARD_URL}/dashboard.php?ajax=realtime_traffic`, {
        headers: baseHeaders,
        redirect: 'manual',
        signal: AbortSignal.timeout(8_000),
      });
      if (rtResp.status >= 300 && rtResp.status < 400 && /login/i.test(rtResp.headers.get('location') || '')) {
        authRejected = true;
      } else if (rtResp.status === 401 || rtResp.status === 403) {
        authRejected = true;
      } else if (rtResp.ok) {
        const text = await rtResp.text();
        try {
          const data = JSON.parse(text) as Record<string, unknown>;
          if (typeof data.user_limit === 'number' && Number.isFinite(data.user_limit)) {
            remaining = Math.max(0, Math.floor(data.user_limit));
          }
          if (typeof data.user_today === 'number' && Number.isFinite(data.user_today)) {
            used = Math.max(0, Math.floor(data.user_today));
          } else if (typeof data.user_total === 'number' && Number.isFinite(data.user_total)) {
            used = Math.max(0, Math.floor(data.user_total));
          }
        } catch {
          // Non-JSON response, will fall back to HTML parse below
        }
      }
    } catch {
      // Try HTML fallback
    }

    if (authRejected) {
      return {
        ok: false,
        authExpired: true,
        status: 401,
        error: 'Sesi PHPSESSID sudah kedaluwarsa (dialihkan ke login.php).',
      };
    }

    // 2. Fetch dashboard.php HTML to get daily base total (e.g. "196 / 5") or fallback if AJAX failed
    if (remaining === undefined || total === undefined) {
      const htmlResp = await fetch(`${NEXA_DASHBOARD_URL}/dashboard.php`, {
        headers: {
          ...baseHeaders,
          Accept: 'text/html,application/xhtml+xml',
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      });
      if (htmlResp.status >= 300 && htmlResp.status < 400) {
        const loc = htmlResp.headers.get('location') || '';
        if (/login/i.test(loc)) {
          return {
            ok: false,
            authExpired: true,
            status: 401,
            error: 'Sesi PHPSESSID sudah kedaluwarsa (dialihkan ke login.php).',
          };
        }
      }
      const html = await htmlResp.text();
      const hasDashboardMarker = /id=["']limitValue["']|ajax=realtime_traffic/i.test(html);
      const looksLikeLoginPage =
        /<title>[^<]*Login[^<]*<\/title>/i.test(html) ||
        (/type=["']password["']/i.test(html) && !hasDashboardMarker);
      if (!hasDashboardMarker && looksLikeLoginPage) {
        return {
          ok: false,
          authExpired: true,
          status: 401,
          error: 'Sesi PHPSESSID belum login atau kedaluwarsa.',
        };
      }
      const parsed = parseNexaDashboardLimit(html);
      if (remaining === undefined && parsed.remaining !== undefined) remaining = parsed.remaining;
      if (total === undefined && parsed.total !== undefined) total = parsed.total;
      if (used === undefined && parsed.used !== undefined) used = parsed.used;
    }

    if (total === undefined && remaining === undefined && used === undefined) {
      return {
        ok: false,
        status: 422,
        error:
          'Halaman dashboard berhasil dibuka, tetapi angka limit belum terbaca otomatis. Anda dapat mengatur angka limit manual di kolom di bawah.',
      };
    }

    return { ok: true, remaining, total, used };
  };

  const syncNexaLimitFromUpstream = async (
    options?: { cookieOverride?: string; allowAutoLogin?: boolean }
  ): Promise<
    | {
        ok: true;
        total: number;
        used: number;
        remaining: number;
        syncedAt: string;
        autoLoggedIn: boolean;
        message: string;
      }
    | { ok: false; status: number; needsCookie?: boolean; error: string }
  > => {
    const auth = getEffectiveNexaAuth();
    let activeCookie = normalizePhpSessIdCookie(options?.cookieOverride ?? auth.cookie);
    const allowAutoLogin = options?.allowAutoLogin !== false;
    let autoLoggedIn = false;

    const tryAutoLogin = async (): Promise<{ ok: true; cookie: string } | { ok: false; error: string }> => {
      if (!allowAutoLogin || !auth.loginConfigured) {
        return {
          ok: false,
          error:
            'Isi Username & Password akun Nexa API untuk Auto-Login otomatis, atau tempel cache cookie PHPSESSID.',
        };
      }
      if (Date.now() - lastNexaAutoLoginFailAt < 15_000) {
        return {
          ok: false,
          error: 'Auto-Login baru saja gagal. Tunggu sebentar atau periksa username/password akun Nexa API.',
        };
      }
      const loginRes = await loginToNexaHome(auth.username, auth.password);
      if (!loginRes.ok) {
        lastNexaAutoLoginFailAt = Date.now();
        return loginRes;
      }
      lastNexaAutoLoginFailAt = 0;
      globalConfig.nexaSessionCookie = loginRes.cookie;
      autoLoggedIn = true;
      return loginRes;
    };

    if (!activeCookie) {
      const loginRes = await tryAutoLogin();
      if (!loginRes.ok) {
        return {
          ok: false,
          status: 400,
          needsCookie: true,
          error: loginRes.error,
        };
      }
      activeCookie = loginRes.cookie;
    }

    let quota = await fetchNexaDashboardQuota(activeCookie);
    if (!quota.ok && quota.authExpired && auth.loginConfigured && allowAutoLogin) {
      const loginRes = await tryAutoLogin();
      if (loginRes.ok) {
        activeCookie = loginRes.cookie;
        quota = await fetchNexaDashboardQuota(activeCookie);
      } else {
        return {
          ok: false,
          status: 401,
          needsCookie: true,
          error: `${quota.error} Auto-Login gagal: ${loginRes.error}`,
        };
      }
    }

    if (!quota.ok) {
      return {
        ok: false,
        status: quota.status,
        needsCookie: Boolean(quota.authExpired),
        error: quota.authExpired
          ? `${quota.error} Isi Username & Password Auto-Login atau perbarui PHPSESSID dari api.nexadev.my.id/home.`
          : quota.error,
      };
    }

    if (quota.total !== undefined) globalConfig.upstreamLimitTotal = Math.max(0, quota.total);
    if (quota.used !== undefined) globalConfig.upstreamLimitUsed = Math.max(0, quota.used);
    if (quota.remaining !== undefined) {
      globalConfig.upstreamLimitRemaining = Math.max(0, quota.remaining);
    } else if (quota.total !== undefined && quota.used !== undefined) {
      globalConfig.upstreamLimitRemaining = Math.max(0, quota.total - quota.used);
    }
    globalConfig.upstreamLimitSyncedAt = new Date().toISOString();
    globalConfig.updatedAt = globalConfig.upstreamLimitSyncedAt;
    await persistAdminLiveConfigToDb();
    flushStoreSync();

    const snap = getAdminLimitSnapshot();
    return {
      ok: true,
      ...snap,
      syncedAt: globalConfig.upstreamLimitSyncedAt,
      autoLoggedIn,
      message: `${autoLoggedIn ? 'Auto-Login berhasil & ' : 'Berhasil '}sinkron dari api.nexadev.my.id/home: sisa ${snap.remaining.toLocaleString('id-ID')} / ${snap.total.toLocaleString('id-ID')} (hari ini: ${snap.used.toLocaleString('id-ID')} req).`,
    };
  };

  app.get('/api/admin/nexa-limit', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    await refreshSharedServerConfigIfStale();
    setNoStoreHeaders(res);
    const auth = getEffectiveNexaAuth();
    const lastSyncMs = globalConfig.upstreamLimitSyncedAt ? Date.parse(globalConfig.upstreamLimitSyncedAt) : 0;
    const isStale = !lastSyncMs || Date.now() - lastSyncMs > 15_000 || typeof globalConfig.upstreamLimitRemaining !== 'number';
    if ((auth.cookieConfigured || auth.loginConfigured) && isStale && Date.now() - lastNexaAutoSyncAttemptAt > 12_000) {
      lastNexaAutoSyncAttemptAt = Date.now();
      try {
        await syncNexaLimitFromUpstream();
      } catch {
        // Return cached snapshot gracefully on transient error
      }
    }
    const updatedAuth = getEffectiveNexaAuth();
    const snap = getAdminLimitSnapshot();
    res.json({
      ok: true,
      ...snap,
      syncedAt: globalConfig.upstreamLimitSyncedAt || null,
      cookieConfigured: updatedAuth.cookieConfigured,
      loginConfigured: updatedAuth.loginConfigured,
      authSource: updatedAuth.authSource,
      persistedToDb: isSqlConfigured(),
      dashboardUrl: NEXA_DASHBOARD_URL,
    });
  });

  app.post('/api/admin/nexa-limit', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    await refreshSharedServerConfigIfStale(true);
    setNoStoreHeaders(res);

    const rawTotal = req.body?.total;
    const rawUsed = req.body?.used;
    const rawRemaining = req.body?.remaining;
    const rawCookie = req.body?.sessionCookie;
    const rawUsername = req.body?.nexaUsername;
    const rawPassword = req.body?.nexaPassword;
    const clearAuth = req.body?.clearAuth === true;

    if (clearAuth) {
      globalConfig.nexaSessionCookie = '';
      globalConfig.nexaHomeUsername = '';
      globalConfig.nexaHomePasswordEnc = '';
      globalConfig.updatedAt = new Date().toISOString();
      await persistAdminLiveConfigToDb();
      flushStoreSync();
      const updatedAuth = getEffectiveNexaAuth();
      res.json({
        ok: true,
        ...getAdminLimitSnapshot(),
        syncedAt: globalConfig.upstreamLimitSyncedAt || null,
        cookieConfigured: updatedAuth.cookieConfigured,
        loginConfigured: updatedAuth.loginConfigured,
        authSource: updatedAuth.authSource,
        persistedToDb: isSqlConfigured(),
        message: 'Sesi Auto-Login dan cache PHPSESSID berhasil dihapus dari panel Admin.',
      });
      return;
    }

    // 1. Handle Auto-Login Username + Password (recommended)
    if (typeof rawUsername === 'string' && typeof rawPassword === 'string' && (rawUsername.trim() || rawPassword)) {
      const cleanUser = rawUsername.trim().slice(0, 120);
      const cleanPass = rawPassword.slice(0, 200);
      if (!cleanUser || !cleanPass) {
        res.status(400).json({
          ok: false,
          error: 'Username dan password akun api.nexadev.my.id/home harus diisi keduanya.',
        });
        return;
      }

      const loginRes = await loginToNexaHome(cleanUser, cleanPass);
      if (!loginRes.ok) {
        res.status(401).json({
          ok: false,
          error: loginRes.error,
        });
        return;
      }

      globalConfig.nexaHomeUsername = cleanUser;
      globalConfig.nexaHomePasswordEnc = encryptNexaSecret(cleanPass);
      globalConfig.nexaSessionCookie = loginRes.cookie;
      lastNexaAutoLoginFailAt = 0;

      const synced = await syncNexaLimitFromUpstream({ cookieOverride: loginRes.cookie, allowAutoLogin: false });
      const updatedAuth = getEffectiveNexaAuth();
      if (synced.ok) {
        res.json({
          ok: true,
          total: synced.total,
          used: synced.used,
          remaining: synced.remaining,
          syncedAt: synced.syncedAt,
          cookieConfigured: updatedAuth.cookieConfigured,
          loginConfigured: updatedAuth.loginConfigured,
          authSource: updatedAuth.authSource,
          persistedToDb: isSqlConfigured(),
          autoLoggedIn: true,
          message: `Auto-Login aktif! Sisa limit real-time: ${synced.remaining.toLocaleString('id-ID')} / ${synced.total.toLocaleString('id-ID')} (hari ini: ${synced.used.toLocaleString('id-ID')} req).`,
        });
        return;
      }

      await persistAdminLiveConfigToDb();
      flushStoreSync();
      res.json({
        ok: true,
        ...getAdminLimitSnapshot(),
        syncedAt: globalConfig.upstreamLimitSyncedAt || null,
        cookieConfigured: updatedAuth.cookieConfigured,
        loginConfigured: updatedAuth.loginConfigured,
        authSource: updatedAuth.authSource,
        persistedToDb: isSqlConfigured(),
        autoLoggedIn: true,
        message: 'Auto-Login berhasil tersimpan dan PHPSESSID aktif! Silakan klik Sinkron dari /home jika angka belum berubah.',
      });
      return;
    }

    // 2. Handle PHPSESSID cache cookie (verify before saving so bad cookies never overwrite a working session)
    const prevCookie = globalConfig.nexaSessionCookie || '';
    let cookieUpdated = false;
    if (typeof rawCookie === 'string' && rawCookie.trim() !== '') {
      const normalized = normalizePhpSessIdCookie(rawCookie);
      if (normalized) {
        globalConfig.nexaSessionCookie = normalized;
        cookieUpdated = true;
      }
    }

    const hasManualNumbers =
      (rawTotal !== undefined && rawTotal !== '' && Number.isFinite(Number(rawTotal))) ||
      (rawRemaining !== undefined && rawRemaining !== '' && Number.isFinite(Number(rawRemaining))) ||
      (rawUsed !== undefined && rawUsed !== '' && Number.isFinite(Number(rawUsed)));

    // If admin pasted a new PHPSESSID without manually overriding numbers, sync & verify immediately!
    if (cookieUpdated && !hasManualNumbers && globalConfig.nexaSessionCookie) {
      const synced = await syncNexaLimitFromUpstream({
        cookieOverride: globalConfig.nexaSessionCookie,
        allowAutoLogin: false,
      });
      const updatedAuth = getEffectiveNexaAuth();
      if (synced.ok) {
        res.json({
          ok: true,
          total: synced.total,
          used: synced.used,
          remaining: synced.remaining,
          syncedAt: synced.syncedAt,
          cookieConfigured: updatedAuth.cookieConfigured,
          loginConfigured: updatedAuth.loginConfigured,
          authSource: updatedAuth.authSource,
          persistedToDb: isSqlConfigured(),
          message: synced.message,
        });
        return;
      }
      globalConfig.nexaSessionCookie = prevCookie;
      res.status(synced.status).json({
        ok: false,
        needsCookie: Boolean(synced.needsCookie),
        error: synced.error,
      });
      return;
    }

    if (rawTotal !== undefined && rawTotal !== '' && Number.isFinite(Number(rawTotal))) {
      globalConfig.upstreamLimitTotal = Math.max(0, Math.floor(Number(rawTotal)));
    }
    if (rawUsed !== undefined && rawUsed !== '' && Number.isFinite(Number(rawUsed))) {
      globalConfig.upstreamLimitUsed = Math.max(0, Math.floor(Number(rawUsed)));
    }
    if (rawRemaining !== undefined && rawRemaining !== '' && Number.isFinite(Number(rawRemaining))) {
      globalConfig.upstreamLimitRemaining = Math.max(0, Math.floor(Number(rawRemaining)));
    } else if (rawTotal !== undefined && rawTotal !== '' && Number.isFinite(Number(rawTotal))) {
      globalConfig.upstreamLimitRemaining = Math.max(0, globalConfig.upstreamLimitTotal - globalConfig.upstreamLimitUsed);
    }

    globalConfig.upstreamLimitSyncedAt = new Date().toISOString();
    globalConfig.updatedAt = globalConfig.upstreamLimitSyncedAt;
    await persistAdminLiveConfigToDb();
    flushStoreSync();

    const updatedAuth = getEffectiveNexaAuth();
    const snap = getAdminLimitSnapshot();
    res.json({
      ok: true,
      ...snap,
      syncedAt: globalConfig.upstreamLimitSyncedAt,
      cookieConfigured: updatedAuth.cookieConfigured,
      loginConfigured: updatedAuth.loginConfigured,
      authSource: updatedAuth.authSource,
      persistedToDb: isSqlConfigured(),
      message: `Limit Admin diperbarui: sisa ${snap.remaining.toLocaleString('id-ID')} dari ${snap.total.toLocaleString('id-ID')}.`,
    });
  });

  app.post('/api/admin/nexa-limit/sync', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    await refreshSharedServerConfigIfStale(true);
    setNoStoreHeaders(res);
    try {
      const result = await syncNexaLimitFromUpstream();
      const updatedAuth = getEffectiveNexaAuth();
      if (!result.ok) {
        res.status(result.status).json({
          ok: false,
          needsCookie: Boolean(result.needsCookie),
          error: result.error,
        });
        return;
      }
      res.json({
        ok: true,
        total: result.total,
        used: result.used,
        remaining: result.remaining,
        syncedAt: result.syncedAt,
        autoLoggedIn: result.autoLoggedIn,
        cookieConfigured: updatedAuth.cookieConfigured,
        loginConfigured: updatedAuth.loginConfigured,
        authSource: updatedAuth.authSource,
        persistedToDb: isSqlConfigured(),
        message: result.message,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menghubungi api.nexadev.my.id/home.',
      });
    }
  });

  // =========================================================================
  // LIVE CHAT (User <-> Admin)
  // =========================================================================
  app.get('/api/chat/threads', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    await Promise.all([refreshChatsAndNotifsIfStale(), refreshUserRosterIfStale()]);
    const byThread = new Map<
      string,
      { email: string; name: string; lastText: string; lastAt: string; unreadCount: number; limitBalance: number }
    >();
    for (const m of chatMessages) {
      if (isAdminEmail(m.threadEmail)) continue;
      const acc = accountsByEmail.get(m.threadEmail);
      const existing = byThread.get(m.threadEmail);
      const unread = existing ? existing.unreadCount : 0;
      const decoded = decodeChatMessageForClient(m);
      const preview = decoded.imageUrl
        ? decoded.text
          ? `[Foto] ${decoded.text}`
          : '[Foto Bukti]'
        : decoded.text;
      byThread.set(m.threadEmail, {
        email: m.threadEmail,
        name: acc?.name || m.senderName || m.threadEmail.split('@')[0],
        lastText: preview,
        lastAt: m.createdAt,
        unreadCount: unread + (!m.readByAdmin && m.senderRole === 'user' ? 1 : 0),
        limitBalance: acc?.limitBalance ?? 0,
      });
    }
    const threads = Array.from(byThread.values()).sort((a, b) => b.lastAt.localeCompare(a.lastAt));
    res.json({ ok: true, threads });
  });

  app.get('/api/chat/messages', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    await refreshChatsAndNotifsIfStale();
    const requestedEmail = typeof req.query.userEmail === 'string' ? req.query.userEmail.trim().toLowerCase() : '';
    if (req.authedUser.isAdmin && (!requestedEmail || isAdminEmail(requestedEmail))) {
      res.json({ ok: true, threadEmail: '', messages: [] });
      return;
    }
    const threadEmail = req.authedUser.isAdmin ? requestedEmail : req.authedUser.email.toLowerCase();
    let changed = false;
    const items = chatMessages.filter((m) => m.threadEmail === threadEmail);
    for (const m of items) {
      if (req.authedUser.isAdmin && !m.readByAdmin) {
        m.readByAdmin = true;
        changed = true;
      } else if (!req.authedUser.isAdmin && !m.readByUser) {
        m.readByUser = true;
        changed = true;
      }
    }
    if (changed) {
      schedulePersist();
      void markDbChatThreadRead(threadEmail, req.authedUser.isAdmin).catch(() => {});
    }
    res.json({ ok: true, threadEmail, messages: items.map(decodeChatMessageForClient) });
  });

  app.post('/api/chat/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const imageUrl = sanitizeImageDataUrl(req.body?.imageUrl);
    if (!text && !imageUrl) {
      res.status(400).json({ error: 'Pesan atau foto lampiran tidak boleh kosong.' });
      return;
    }
    const targetEmail =
      req.authedUser.isAdmin && typeof req.body?.targetEmail === 'string'
        ? req.body.targetEmail.trim().toLowerCase()
        : req.authedUser.email.toLowerCase();

    if (req.authedUser.isAdmin && !targetEmail) {
      res.status(400).json({ error: 'Pilih user tujuan balasan chat.' });
      return;
    }
    if (
      req.authedUser.isAdmin &&
      (isAdminEmail(targetEmail) || targetEmail === req.authedUser.email.toLowerCase())
    ) {
      res.status(400).json({
        error: 'Admin/Pemilik tidak dapat mengirim pesan ke diri sendiri. Pilih akun user tujuan.',
      });
      return;
    }

    const senderRole: 'admin' | 'user' = req.authedUser.isAdmin ? 'admin' : 'user';
    const msg = addChatMessage(
      targetEmail,
      senderRole,
      req.authedUser.email,
      req.authedUser.name,
      text,
      imageUrl || undefined
    );

    const previewText = imageUrl ? (text ? `[Foto] ${text}` : '[Mengirim Foto Bukti]') : text;
    let aiReply: ChatMessage | null = null;
    if (senderRole === 'user') {
      addNotification(
        'admin',
        `Chat Baru dari ${req.authedUser.name}`,
        previewText.slice(0, 180),
        'chat'
      );
      if (text && !globalConfig.adminOnline24h && globalConfig.aiAutoReplyEnabled) {
        const replyText = generateWebsiteAiReply(text, globalConfig.adminOnline24h);
        aiReply = addChatMessage(
          targetEmail,
          'ai',
          'ai@galaxyhub.local',
          'AI GalaxyHub',
          replyText
        );
      }
    } else {
      addNotification(
        targetEmail,
        'Balasan Admin GalaxyHub',
        previewText.slice(0, 180),
        'chat'
      );
    }
    flushStoreSync();
    res.json({
      ok: true,
      message: decodeChatMessageForClient(msg),
      aiReply: aiReply ? decodeChatMessageForClient(aiReply) : null,
    });
  });

  // =========================================================================
  // TOPUP LIMIT PACKAGES & ORDERS (Manual SeaBank + QRIS Maintenance)
  // =========================================================================
  app.get('/api/topup/orders', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    await refreshSharedServerConfigIfStale();
    const list = req.authedUser.isAdmin
      ? topupOrders.slice().reverse().slice(0, 100)
      : topupOrders
          .filter((o) => o.email === req.authedUser!.email.toLowerCase())
          .slice()
          .reverse()
          .slice(0, 40);
    res.json({ ok: true, orders: list, packages: TOPUP_PACKAGES });
  });

  app.post('/api/topup/orders', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    await refreshSharedServerConfigIfStale(true);
    const packageId = String(req.body?.packageId || '').trim();
    const senderName = typeof req.body?.senderName === 'string' ? req.body.senderName.trim().slice(0, 80) : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';
    const paymentMethod: 'seabank' | 'qris' = req.body?.paymentMethod === 'qris' ? 'qris' : 'seabank';
    const proofImage = sanitizeImageDataUrl(req.body?.proofImage);
    const pkg = TOPUP_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) {
      res.status(400).json({ error: 'Pilih paket TopUp yang valid (Plus, Pro, atau Max).' });
      return;
    }
    if (!senderName) {
      res.status(400).json({ error: 'Masukkan nama pemilik rekening pengirim agar Admin mudah memverifikasi.' });
      return;
    }
    if (!proofImage) {
      res.status(400).json({ error: 'Wajib unggah foto/screenshot bukti transaksi pembelian berhasil (JPG/PNG/WebP).' });
      return;
    }
    const order: TopUpOrder = {
      id: `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      email: req.authedUser.email.toLowerCase(),
      name: req.authedUser.name,
      packageId: pkg.id,
      packageName: pkg.name,
      limitAmount: pkg.limitAmount,
      priceIdr: pkg.priceIdr,
      paymentMethod,
      senderName,
      note,
      proofImage,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    topupOrders.push(order);
    if (topupOrders.length > 300) {
      topupOrders.splice(0, topupOrders.length - 300);
    }
    await persistOrdersToDb(order);
    addNotification(
      'admin',
      `Konfirmasi TopUp ${pkg.name} (${pkg.priceLabel})`,
      `${req.authedUser.name} (${req.authedUser.email}) transfer ${paymentMethod === 'qris' ? 'QRIS' : 'SeaBank'} a.n. ${senderName} untuk +${pkg.limitAmount.toLocaleString('id-ID')} Limit (Bukti foto terlampir).`,
      'purchase_request'
    );
    addNotification(
      req.authedUser.email,
      `Pesanan ${pkg.name} Diterima`,
      `Konfirmasi transfer ${paymentMethod === 'qris' ? 'QRIS' : 'SeaBank'} a.n. ${senderName} beserta foto bukti sedang dicek Admin.`,
      'topup'
    );
    flushStoreSync();
    res.status(201).json({ ok: true, order });
  });

  const processingTopUpIds = new Set<string>();
  app.post('/api/admin/topup/:id/approve', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const orderId = String(req.params.id || '').trim();
    if (!orderId) {
      res.status(400).json({ error: 'ID pesanan tidak valid.' });
      return;
    }
    if (processingTopUpIds.has(orderId)) {
      res.status(409).json({ error: 'Pesanan TopUp ini sedang diproses. Tunggu sebentar.' });
      return;
    }
    processingTopUpIds.add(orderId);
    try {
      await refreshSharedServerConfigIfStale(true);
      const order = topupOrders.find((o) => o.id === orderId);
      if (!order) {
        res.status(404).json({ error: 'Pesanan TopUp tidak ditemukan.' });
        return;
      }
      if (order.status !== 'pending') {
        res.status(400).json({ error: `Pesanan ini sudah diproses (${order.status}).` });
        return;
      }
      const targetEmail = order.email.trim().toLowerCase();
      const userAcc = await resolveExistingAccount(req, targetEmail);
      order.status = 'approved';
      order.processedAt = new Date().toISOString();
      await persistOrdersToDb(order);

      let newBalance: number | null = null;
      let limitVersion: number | null = null;
      if (!isAdminEmail(targetEmail)) {
        try {
          const saved = await mutateUserLimitAtomically(targetEmail, userAcc, (curr) => ({
            limitBalance: curr.limitBalance + order.limitAmount,
            totalLimitUsed: curr.totalLimitUsed,
          }));
          newBalance = saved ? saved.limitBalance : null;
          limitVersion = saved ? saved.version : null;
        } catch (creditErr) {
          order.status = 'pending';
          order.processedAt = undefined;
          await persistOrdersToDb(order).catch(() => {});
          console.error('[topup-approve] limit credit failed, rolled back to pending:', creditErr);
          res.status(503).json({
            error: 'Gagal menambahkan limit ke database. Status pesanan dikembalikan ke Pending, silakan coba lagi.',
          });
          return;
        }
      }
      lastSharedConfigSyncMs = Date.now();
      addNotification(
        targetEmail,
        `TopUp ${order.packageName} Disetujui!`,
        `Selamat! +${order.limitAmount.toLocaleString('id-ID')} Limit berhasil ditambahkan ke akun Anda. Terima kasih sudah bertransaksi.`,
        'topup'
      );
      flushStoreSync();
      res.json({ ok: true, order, newBalance, limitVersion });
    } finally {
      processingTopUpIds.delete(orderId);
    }
  });

  app.post('/api/admin/topup/:id/reject', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    await refreshSharedServerConfigIfStale(true);
    const orderId = String(req.params.id || '').trim();
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 160) : '';
    const order = topupOrders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Pesanan TopUp tidak ditemukan.' });
      return;
    }
    if (order.status !== 'pending') {
      res.status(400).json({ error: `Pesanan ini sudah diproses (${order.status}).` });
      return;
    }
    order.status = 'rejected';
    order.processedAt = new Date().toISOString();
    await persistOrdersToDb(order);
    addNotification(
      order.email,
      `TopUp ${order.packageName} Ditolak`,
      reason || 'Bukti transfer SeaBank belum sesuai. Silakan hubungi Admin via Live Chat atau Telegram @WahyuDevWeb.',
      'system'
    );
    flushStoreSync();
    res.json({ ok: true, order });
  });

  // =========================================================================
  // NOTIFICATIONS (User + Admin Real-Time Inbox + Admin Global Delete)
  // =========================================================================
  app.get('/api/notifications', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    await refreshChatsAndNotifsIfStale();
    const myEmail = req.authedUser.email.toLowerCase();
    const isAdmin = req.authedUser.isAdmin;
    const list = notifications
      .filter((n) => n.recipient === myEmail || (isAdmin && n.recipient === 'admin'))
      .slice()
      .reverse()
      .slice(0, 60);
    const unreadCount = list.filter((n) => !n.read).length;
    const unreadChatCount = chatMessages.filter((m) =>
      isAdmin ? !m.readByAdmin && m.senderRole === 'user' : m.threadEmail === myEmail && !m.readByUser && m.senderRole === 'admin'
    ).length;
    res.json({ ok: true, notifications: list, unreadCount, unreadChatCount });
  });

  app.post('/api/notifications/read', requireAuth, async (req: AuthedRequest, res: Response) => {
    if (!req.authedUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    await refreshChatsAndNotifsIfStale();
    const myEmail = req.authedUser.email.toLowerCase();
    const isAdmin = req.authedUser.isAdmin;
    const targetId = typeof req.body?.id === 'string' ? req.body.id : '';
    const markAll = req.body?.all === true;
    for (const n of notifications) {
      const owned = n.recipient === myEmail || (isAdmin && n.recipient === 'admin');
      if (!owned) continue;
      if (markAll || n.id === targetId) {
        n.read = true;
        void markDbNotificationRead(n.id).catch(() => {});
      }
    }
    flushStoreSync();
    res.json({ ok: true });
  });

  // Admin-only: Delete a single notification (or full broadcast group) across ALL users & admin
  app.delete('/api/admin/notifications/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const targetId = String(req.params.id || '').trim();
    if (!targetId) {
      res.status(400).json({ error: 'ID notifikasi tidak valid.' });
      return;
    }
    const bcMatch = targetId.match(/^(ntf_bc_[a-f0-9]+)_/);
    const removedIds: string[] = [];
    for (let i = notifications.length - 1; i >= 0; i -= 1) {
      const item = notifications[i];
      if (item.id === targetId || (bcMatch && item.id.startsWith(`${bcMatch[1]}_`))) {
        removedIds.push(item.id);
        notifications.splice(i, 1);
      }
    }
    flushStoreSync();
    await Promise.all(removedIds.map((id) => deleteDbNotificationById(id).catch(() => {})));
    res.json({ ok: true, deletedCount: removedIds.length });
  });

  // Admin-only: Wipe ALL notifications globally across every user and admin
  app.delete('/api/admin/notifications', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    const deletedCount = notifications.length;
    notifications.splice(0, notifications.length);
    flushStoreSync();
    await deleteAllDbNotifications().catch(() => {});
    res.json({ ok: true, deletedCount });
  });

  // Admin-only: Single unified toggle (Admin ON => AI OFF, Admin OFF => AI ON)
  app.post('/api/admin/live-status', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    if (typeof req.body?.adminOnline24h === 'boolean') {
      globalConfig.adminOnline24h = req.body.adminOnline24h;
    } else if (typeof req.body?.aiAutoReplyEnabled === 'boolean') {
      globalConfig.adminOnline24h = !req.body.aiAutoReplyEnabled;
    }
    globalConfig.aiAutoReplyEnabled = !globalConfig.adminOnline24h;
    globalConfig.updatedAt = new Date().toISOString();
    await persistAdminLiveConfigToDb();
    lastSharedConfigSyncMs = Date.now();
    flushStoreSync();
    res.json({
      ok: true,
      adminOnline24h: globalConfig.adminOnline24h,
      aiAutoReplyEnabled: globalConfig.aiAutoReplyEnabled,
    });
  });

  // =========================================================================
  // ADMIN OWNER FULL CONTROL PANEL ROUTES
  // =========================================================================
  app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
    await Promise.all([refreshSharedServerConfigIfStale(true), refreshChatsAndNotifsIfStale(true)]);
    setNoStoreHeaders(res);
    const nexaAuth = getEffectiveNexaAuth();
    const lastSyncMs = globalConfig.upstreamLimitSyncedAt ? Date.parse(globalConfig.upstreamLimitSyncedAt) : 0;
    const isStale = !lastSyncMs || Date.now() - lastSyncMs > 15_000 || typeof globalConfig.upstreamLimitRemaining !== 'number';
    if ((nexaAuth.cookieConfigured || nexaAuth.loginConfigured) && isStale && Date.now() - lastNexaAutoSyncAttemptAt > 12_000) {
      lastNexaAutoSyncAttemptAt = Date.now();
      try {
        await syncNexaLimitFromUpstream();
      } catch {
        // Return cached snapshot gracefully on transient error
      }
    }
    await refreshUserRosterIfStale(true);
    const dedupedByCanonical = new Map<string, StoredAccount>();
    for (const u of accountsByEmail.values()) {
      const key = canonicalizeEmail(u.email);
      const prev = dedupedByCanonical.get(key);
      if (!prev) {
        dedupedByCanonical.set(key, u);
      } else if (isAdminEmail(u.email) && !isAdminEmail(prev.email)) {
        dedupedByCanonical.set(key, u);
      } else if (!isAdminEmail(prev.email) && u.createdAt.localeCompare(prev.createdAt) < 0) {
        dedupedByCanonical.set(key, u);
      }
    }
    const users = Array.from(dedupedByCanonical.values())
      .map((u) => {
        const adminRow = isAdminEmail(u.email) || Boolean(u.isAdmin);
        return {
          id: u.id,
          email: u.email,
          name: u.name,
          provider: u.provider,
          isAdmin: adminRow,
          passwordStatus: u.passwordHash ? 'protected' : u.provider === 'google' ? 'google' : 'unset',
          limitBalance: adminRow ? 999999 : Math.max(0, Math.floor(u.limitBalance ?? globalConfig.defaultSignupLimit)),
          totalLimitUsed: Math.max(0, Math.floor(u.totalLimitUsed ?? 0)),
          totalRequests: u.totalRequests || 0,
          channelJoined: adminRow ? true : Boolean(u.channelJoined),
          apiKey: u.apiKey,
          // All active accounts (Users + Admin combined) remain Online until permanent deletion
          online: true,
          createdAt: u.createdAt,
        };
      })
      .sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || b.createdAt.localeCompare(a.createdAt));

    const exactPresence =
      (await computeExactPresenceSnapshot(true)) ||
      buildPresenceFromRows(users.map((u) => ({ email: u.email, isAdmin: u.isAdmin, emailVerified: true })));
    const adminCount = exactPresence.adminCount;
    const regularUsers = exactPresence.userCount;
    const combinedOnline = exactPresence.onlineCount;

    const totalUserLimitsDistributed = users
      .filter((u) => !u.isAdmin)
      .reduce((sum, u) => sum + u.limitBalance, 0);
    const totalUserLimitsUsed = users.reduce((sum, u) => sum + u.totalLimitUsed, 0);
    const effectiveKey = getEffectiveGlobalApiKey();
    const unreadAdminChats = chatMessages.filter((m) => !m.readByAdmin && m.senderRole === 'user').length;
    const unreadAdminNotifs = notifications.filter((n) => n.recipient === 'admin' && !n.read).length;
    const pendingTopUps = topupOrders.filter((o) => o.status === 'pending').length;

    // Group recent broadcasts for clean Admin notification deletion
    const notifGroups = new Map<string, AppNotification>();
    for (let i = notifications.length - 1; i >= 0; i -= 1) {
      const n = notifications[i];
      const bc = n.id.match(/^(ntf_bc_[a-f0-9]+)_/);
      const gKey = bc ? bc[1] : n.id;
      if (!notifGroups.has(gKey)) {
        notifGroups.set(gKey, n);
      }
      if (notifGroups.size >= 40) break;
    }

    res.json({
      ok: true,
      stats: {
        totalUsers: combinedOnline,
        onlineUsers: combinedOnline,
        regularUsers,
        adminCount,
        activeTabUsers: combinedOnline,
        adminOnline24h: globalConfig.adminOnline24h,
        aiAutoReplyEnabled: globalConfig.aiAutoReplyEnabled,
        upstreamLimitTotal: getAdminLimitSnapshot().total,
        upstreamLimitUsed: getAdminLimitSnapshot().used,
        upstreamLimitRemaining: getAdminLimitSnapshot().remaining,
        upstreamLimitSyncedAt: globalConfig.upstreamLimitSyncedAt || null,
        nexaCookieConfigured: getEffectiveNexaAuth().cookieConfigured,
        nexaLoginConfigured: getEffectiveNexaAuth().loginConfigured,
        nexaAuthSource: getEffectiveNexaAuth().authSource,
        databaseConnected: isSqlConfigured(),
        totalUserLimitsDistributed,
        totalUserLimitsUsed,
        defaultSignupLimit: globalConfig.defaultSignupLimit,
        globalKeyConfigured: Boolean(effectiveKey),
        topupDashboardUrl: NEXA_DASHBOARD_URL,
        unreadAdminChats,
        unreadAdminNotifs,
        pendingTopUps,
        updatedAt: globalConfig.updatedAt,
      },
      users,
      topupOrders: topupOrders.slice().reverse().slice(0, 60),
      recentNotifications: Array.from(notifGroups.values()),
    });
  });

  // Admin: Add / Subtract / Set / Reset User Limit
  app.post('/api/admin/users/limit', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    await refreshSharedServerConfigIfStale(true);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const action = String(req.body?.action || 'add').trim();
    const rawAmount = Number(req.body?.amount ?? 0);
    const amount = Number.isFinite(rawAmount) ? Math.max(0, Math.floor(rawAmount)) : 0;

    if (!email || isAdminEmail(email)) {
      res.status(400).json({ error: 'Pilih akun user biasa yang valid (kuota Admin diatur melalui Sinkron Kuota Server).' });
      return;
    }
    const acc = await resolveExistingAccount(req, email);
    if (!acc) {
      res.status(404).json({ error: 'Akun user tidak ditemukan.' });
      return;
    }

    if (!['add', 'subtract', 'set', 'reset'].includes(action)) {
      res.status(400).json({ error: 'Aksi limit tidak valid.' });
      return;
    }

    let prev = Math.max(0, Math.floor(acc.limitBalance ?? 0));
    const saved = await mutateUserLimitAtomically(email, acc, (curr) => {
      prev = curr.limitBalance;
      let nextBal = curr.limitBalance;
      if (action === 'add') nextBal = curr.limitBalance + amount;
      else if (action === 'subtract') nextBal = Math.max(0, curr.limitBalance - amount);
      else if (action === 'set') nextBal = amount;
      else if (action === 'reset') nextBal = 0;
      return { limitBalance: nextBal, totalLimitUsed: curr.totalLimitUsed };
    });
    const next = saved ? saved.limitBalance : Math.max(0, Math.floor(acc.limitBalance ?? 0));
    lastSharedConfigSyncMs = Date.now();
    flushStoreSync();

    const deltaLabel =
      action === 'reset'
        ? 'Limit akun Anda telah di-reset menjadi 0 oleh Admin.'
        : action === 'add'
        ? `Admin menambahkan +${amount.toLocaleString('id-ID')} Limit. Saldo limit Anda sekarang ${next.toLocaleString('id-ID')}.`
        : action === 'subtract'
        ? `Admin mengurangi ${amount.toLocaleString('id-ID')} Limit. Saldo limit Anda sekarang ${next.toLocaleString('id-ID')}.`
        : `Admin mengatur saldo Limit Anda menjadi ${next.toLocaleString('id-ID')}.`;
    addNotification(email, 'Perubahan Saldo Limit', deltaLabel, 'topup');
    flushStoreSync();

    res.json({
      ok: true,
      email,
      previousBalance: prev,
      limitBalance: next,
      limitVersion: saved?.version ?? acc.limitVersion ?? 0,
      persistedToDb: isSqlConfigured(),
    });
  });

  app.post('/api/admin/users/notify', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    await refreshUserRosterIfStale();
    const target = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const type: AppNotification['type'] = req.body?.type === 'topup' ? 'topup' : 'system';
    if (!target || !title || !body) {
      res.status(400).json({ error: 'Target, judul, dan isi notifikasi wajib diisi.' });
      return;
    }
    if (target === 'all') {
      const groupId = crypto.randomBytes(4).toString('hex');
      let sent = 0;
      let idx = 0;
      // Broadcast strictly to all registered user accounts (never to Admin/Owner inbox)
      for (const acc of accountsByEmail.values()) {
        if (!isAdminEmail(acc.email)) {
          addNotification(acc.email, title, body, type, `ntf_bc_${groupId}_${idx}`);
          sent += 1;
          idx += 1;
        }
      }
      if (sent === 0) {
        res.status(400).json({
          error: 'Belum ada akun user pengguna terdaftar selain Admin/Pemilik untuk dikirimi broadcast.',
        });
        return;
      }
      flushStoreSync();
      res.json({ ok: true, sent, groupId });
      return;
    }
    if (
      target === 'admin' ||
      isAdminEmail(target) ||
      (req.authedUser && target === req.authedUser.email.toLowerCase())
    ) {
      res.status(400).json({
        error: 'Admin/Pemilik tidak dapat mengirim notifikasi ke diri sendiri. Pilih akun user atau Broadcast Semua User.',
      });
      return;
    }
    addNotification(target, title, body, type);
    flushStoreSync();
    res.json({ ok: true, sent: 1 });
  });

  app.delete('/api/admin/users/:email', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (!email || isAdminEmail(email)) {
      res.status(400).json({ error: 'Akun Admin utama tidak dapat dihapus.' });
      return;
    }
    const acc = await resolveExistingAccount(req, email);
    if (!acc) {
      res.status(404).json({ error: 'Akun user tidak ditemukan.' });
      return;
    }
    await purgeAllUserData(acc.email);
    const presence = await computeExactPresenceSnapshot(true);
    res.json({ ok: true, deleted: acc.email, ...(presence ? { presence } : {}) });
  });

  return app;
}
