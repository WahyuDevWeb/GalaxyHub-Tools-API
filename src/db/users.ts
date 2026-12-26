import { asc, eq, like, or } from 'drizzle-orm';
import { d1Query, isD1Configured } from './d1.ts';
import { db, formatPgErrorSummary, isPgConfigured, isTransientPgError } from './index.ts';
import { appSettings, chatMessages, notifications, users } from './schema.ts';

async function withPgRetry<T>(fn: () => Promise<T>): Promise<T> {
  const delays = [220, 650];
  let lastErr: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isTransientPgError(err) || attempt === delays.length) throw err;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
  throw lastErr;
}

export interface DbUserInput {
  id: string;
  uid?: string | null;
  email: string;
  name: string;
  provider: 'email-otp' | 'google';
  emailVerified: boolean;
  role: 'admin' | 'user';
  isAdmin: boolean;
  apiKey: string;
  channelJoined: boolean;
  totalRequests: number;
  passwordHash?: string;
  lastSeenAt?: number;
  createdAt?: string;
}

export interface DbChatInput {
  id: string;
  threadEmail: string;
  senderRole: 'admin' | 'user' | 'ai';
  senderEmail: string;
  senderName: string;
  text: string;
  readByAdmin: boolean;
  readByUser: boolean;
  createdAt?: string;
}

export interface DbNotificationInput {
  id: string;
  recipient: string;
  title: string;
  body: string;
  type: 'topup' | 'chat' | 'purchase_request' | 'system';
  read: boolean;
  createdAt?: string;
}

export interface DbUserRow {
  id: number;
  userId: string;
  uid: string | null;
  email: string;
  name: string;
  provider: string;
  emailVerified: boolean;
  role: string;
  isAdmin: boolean;
  apiKey: string;
  channelJoined: boolean;
  totalRequests: number;
  passwordHash: string | null;
  lastSeenAt: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DbChatRow {
  id: string;
  threadEmail: string;
  senderRole: string;
  senderEmail: string;
  senderName: string;
  text: string;
  readByAdmin: boolean;
  readByUser: boolean;
  createdAt: Date;
}

export interface DbNotificationRow {
  id: string;
  recipient: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: Date;
}

function toDate(value: unknown): Date {
  if (value instanceof Date) return value;
  const parsed = typeof value === 'string' || typeof value === 'number' ? new Date(value) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function mapD1UserRow(row: Record<string, unknown>): DbUserRow {
  return {
    id: Number(row['id'] ?? 0),
    userId: String(row['user_id'] ?? ''),
    uid: row['uid'] == null ? null : String(row['uid']),
    email: String(row['email'] ?? ''),
    name: String(row['name'] ?? ''),
    provider: String(row['provider'] ?? 'email-otp'),
    emailVerified: Boolean(row['email_verified']),
    role: String(row['role'] ?? 'user'),
    isAdmin: Boolean(row['is_admin']),
    apiKey: String(row['api_key'] ?? ''),
    channelJoined: Boolean(row['channel_joined']),
    totalRequests: Number(row['total_requests'] ?? 0),
    passwordHash: row['password_hash'] == null ? null : String(row['password_hash']),
    lastSeenAt: Number(row['last_seen_at'] ?? 0),
    createdAt: toDate(row['created_at']),
    updatedAt: toDate(row['updated_at']),
  };
}

function mapD1ChatRow(row: Record<string, unknown>): DbChatRow {
  return {
    id: String(row['id'] ?? ''),
    threadEmail: String(row['thread_email'] ?? ''),
    senderRole: String(row['sender_role'] ?? 'user'),
    senderEmail: String(row['sender_email'] ?? ''),
    senderName: String(row['sender_name'] ?? ''),
    text: String(row['text'] ?? ''),
    readByAdmin: Boolean(row['read_by_admin']),
    readByUser: Boolean(row['read_by_user']),
    createdAt: toDate(row['created_at']),
  };
}

function mapD1NotificationRow(row: Record<string, unknown>): DbNotificationRow {
  return {
    id: String(row['id'] ?? ''),
    recipient: String(row['recipient'] ?? ''),
    title: String(row['title'] ?? ''),
    body: String(row['body'] ?? ''),
    type: String(row['type'] ?? 'system'),
    read: Boolean(row['read']),
    createdAt: toDate(row['created_at']),
  };
}

export async function upsertDbUser(acc: DbUserInput): Promise<void> {
  if (isD1Configured()) {
    const nowIso = new Date().toISOString();
    const createdIso = acc.createdAt ? toDate(acc.createdAt).toISOString() : nowIso;
    try {
      await d1Query(
        `INSERT INTO users (
          user_id, uid, email, name, provider, email_verified, role, is_admin,
          api_key, channel_joined, total_requests, password_hash, last_seen_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(email) DO UPDATE SET
          name = excluded.name,
          provider = excluded.provider,
          email_verified = excluded.email_verified,
          role = excluded.role,
          is_admin = excluded.is_admin,
          api_key = excluded.api_key,
          channel_joined = excluded.channel_joined,
          total_requests = excluded.total_requests,
          password_hash = COALESCE(excluded.password_hash, users.password_hash),
          last_seen_at = excluded.last_seen_at,
          updated_at = excluded.updated_at`,
        [
          acc.id,
          acc.uid || (acc.provider === 'google' ? acc.id : null),
          acc.email.trim().toLowerCase(),
          acc.name.slice(0, 64),
          acc.provider,
          acc.emailVerified,
          acc.role,
          acc.isAdmin,
          acc.apiKey,
          acc.channelJoined,
          Math.max(0, Math.floor(acc.totalRequests || 0)),
          acc.passwordHash && acc.passwordHash.trim() ? acc.passwordHash : null,
          Math.max(0, Math.floor(acc.lastSeenAt || 0)),
          createdIso,
          nowIso,
        ]
      );
      return;
    } catch (error) {
      console.error('Database user upsert failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() =>
      db
        .insert(users)
        .values({
          userId: acc.id,
          uid: acc.uid || (acc.provider === 'google' ? acc.id : null),
          email: acc.email.trim().toLowerCase(),
          name: acc.name.slice(0, 64),
          provider: acc.provider,
          emailVerified: acc.emailVerified,
          role: acc.role,
          isAdmin: acc.isAdmin,
          apiKey: acc.apiKey,
          channelJoined: acc.channelJoined,
          totalRequests: Math.max(0, Math.floor(acc.totalRequests || 0)),
          passwordHash: acc.passwordHash && acc.passwordHash.trim() ? acc.passwordHash : null,
          lastSeenAt: Math.max(0, Math.floor(acc.lastSeenAt || 0)),
        })
        .onConflictDoUpdate({
          target: users.email,
          set: {
            name: acc.name.slice(0, 64),
            provider: acc.provider,
            emailVerified: acc.emailVerified,
            role: acc.role,
            isAdmin: acc.isAdmin,
            apiKey: acc.apiKey,
            channelJoined: acc.channelJoined,
            totalRequests: Math.max(0, Math.floor(acc.totalRequests || 0)),
            ...(acc.passwordHash && acc.passwordHash.trim()
              ? { passwordHash: acc.passwordHash }
              : {}),
            lastSeenAt: Math.max(0, Math.floor(acc.lastSeenAt || 0)),
            updatedAt: new Date(),
          },
        })
    );
  } catch (error) {
    console.error('Database user upsert failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function getDbUserByEmail(email: string): Promise<DbUserRow | null> {
  if (isD1Configured()) {
    try {
      const res = await d1Query<Record<string, unknown>>(
        `SELECT id, user_id, uid, email, name, provider, email_verified, role, is_admin,
                api_key, channel_joined, total_requests, password_hash, last_seen_at, created_at, updated_at
         FROM users WHERE email = ? LIMIT 1`,
        [email.trim().toLowerCase()]
      );
      return res.results[0] ? mapD1UserRow(res.results[0]) : null;
    } catch (error) {
      console.error('Database user lookup failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return null;
  try {
    const rows = await withPgRetry(() =>
      db
        .select()
        .from(users)
        .where(eq(users.email, email.trim().toLowerCase()))
        .limit(1)
    );
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database user lookup failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listDbUsers(): Promise<DbUserRow[]> {
  if (isD1Configured()) {
    try {
      const res = await d1Query<Record<string, unknown>>(
        `SELECT id, user_id, uid, email, name, provider, email_verified, role, is_admin,
                api_key, channel_joined, total_requests, password_hash, last_seen_at, created_at, updated_at
         FROM users ORDER BY created_at ASC`
      );
      return res.results.map(mapD1UserRow);
    } catch (error) {
      console.error('Database users list failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return [];
  try {
    return await withPgRetry(() => db.select().from(users).orderBy(asc(users.createdAt)));
  } catch (error) {
    console.error('Database users list failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export interface DbUserPresenceRow {
  email: string;
  isAdmin: boolean;
  emailVerified: boolean;
}

export async function listDbUserAccountsSummary(): Promise<DbUserPresenceRow[]> {
  if (isD1Configured()) {
    try {
      const res = await d1Query<Record<string, unknown>>(
        `SELECT email, is_admin, email_verified FROM users`
      );
      return res.results.map((row) => ({
        email: String(row['email'] ?? ''),
        isAdmin: Boolean(row['is_admin']),
        emailVerified: Boolean(row['email_verified']),
      }));
    } catch (error) {
      console.error('Database presence summary failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return [];
  try {
    return await withPgRetry(() =>
      db
        .select({
          email: users.email,
          isAdmin: users.isAdmin,
          emailVerified: users.emailVerified,
        })
        .from(users)
    );
  } catch (error) {
    console.error('Database presence summary failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function deleteDbUserByEmail(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;
  if (isD1Configured()) {
    try {
      await d1Query(`DELETE FROM chat_messages WHERE thread_email = ? OR sender_email = ?`, [
        cleanEmail,
        cleanEmail,
      ]);
      await d1Query(`DELETE FROM notifications WHERE recipient = ?`, [cleanEmail]);
      await d1Query(`DELETE FROM users WHERE email = ?`, [cleanEmail]);
      return;
    } catch (error) {
      console.error('Database user delete failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(async () => {
      await db
        .delete(chatMessages)
        .where(or(eq(chatMessages.threadEmail, cleanEmail), eq(chatMessages.senderEmail, cleanEmail)));
      await db.delete(notifications).where(eq(notifications.recipient, cleanEmail));
      await db.delete(users).where(eq(users.email, cleanEmail));
    });
  } catch (error) {
    console.error('Database user delete failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function insertDbChatMessage(msg: DbChatInput): Promise<void> {
  if (isD1Configured()) {
    const createdIso = msg.createdAt ? toDate(msg.createdAt).toISOString() : new Date().toISOString();
    try {
      await d1Query(
        `INSERT OR IGNORE INTO chat_messages (
          id, thread_email, sender_role, sender_email, sender_name, text, read_by_admin, read_by_user, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          msg.id,
          msg.threadEmail.trim().toLowerCase(),
          msg.senderRole,
          msg.senderEmail.trim().toLowerCase(),
          msg.senderName.slice(0, 64),
          msg.text.slice(0, 1_800_000),
          msg.readByAdmin,
          msg.readByUser,
          createdIso,
        ]
      );
      return;
    } catch (error) {
      console.error('Database chat insert failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() =>
      db
        .insert(chatMessages)
        .values({
          id: msg.id,
          threadEmail: msg.threadEmail.trim().toLowerCase(),
          senderRole: msg.senderRole,
          senderEmail: msg.senderEmail.trim().toLowerCase(),
          senderName: msg.senderName.slice(0, 64),
          text: msg.text.slice(0, 1_800_000),
          readByAdmin: msg.readByAdmin,
          readByUser: msg.readByUser,
        })
        .onConflictDoNothing({ target: chatMessages.id })
    );
  } catch (error) {
    console.error('Database chat insert failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listDbChatMessages(): Promise<DbChatRow[]> {
  if (isD1Configured()) {
    try {
      const res = await d1Query<Record<string, unknown>>(
        `SELECT id, thread_email, sender_role, sender_email, sender_name, text, read_by_admin, read_by_user, created_at
         FROM chat_messages ORDER BY created_at ASC`
      );
      return res.results.map(mapD1ChatRow);
    } catch (error) {
      console.error('Database chat list failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return [];
  try {
    return await withPgRetry(() => db.select().from(chatMessages).orderBy(asc(chatMessages.createdAt)));
  } catch (error) {
    console.error('Database chat list failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function markDbChatThreadRead(threadEmail: string, byAdmin: boolean): Promise<void> {
  if (isD1Configured()) {
    try {
      const col = byAdmin ? 'read_by_admin' : 'read_by_user';
      await d1Query(`UPDATE chat_messages SET ${col} = 1 WHERE thread_email = ?`, [
        threadEmail.trim().toLowerCase(),
      ]);
      return;
    } catch (error) {
      console.error('Database chat mark-read failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() =>
      db
        .update(chatMessages)
        .set(byAdmin ? { readByAdmin: true } : { readByUser: true })
        .where(eq(chatMessages.threadEmail, threadEmail.trim().toLowerCase()))
    );
  } catch (error) {
    console.error('Database chat mark-read failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function insertDbNotification(notif: DbNotificationInput): Promise<void> {
  if (isD1Configured()) {
    const createdIso = notif.createdAt ? toDate(notif.createdAt).toISOString() : new Date().toISOString();
    try {
      await d1Query(
        `INSERT OR IGNORE INTO notifications (id, recipient, title, body, type, read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          notif.id,
          notif.recipient === 'admin' ? 'admin' : notif.recipient.trim().toLowerCase(),
          notif.title.slice(0, 120),
          notif.body.slice(0, 500),
          notif.type,
          notif.read,
          createdIso,
        ]
      );
      return;
    } catch (error) {
      console.error('Database notification insert failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() =>
      db
        .insert(notifications)
        .values({
          id: notif.id,
          recipient: notif.recipient === 'admin' ? 'admin' : notif.recipient.trim().toLowerCase(),
          title: notif.title.slice(0, 120),
          body: notif.body.slice(0, 500),
          type: notif.type,
          read: notif.read,
        })
        .onConflictDoNothing({ target: notifications.id })
    );
  } catch (error) {
    console.error('Database notification insert failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listDbNotifications(): Promise<DbNotificationRow[]> {
  if (isD1Configured()) {
    try {
      const res = await d1Query<Record<string, unknown>>(
        `SELECT id, recipient, title, body, type, read, created_at
         FROM notifications ORDER BY created_at ASC`
      );
      return res.results.map(mapD1NotificationRow);
    } catch (error) {
      console.error('Database notifications list failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return [];
  try {
    return await withPgRetry(() => db.select().from(notifications).orderBy(asc(notifications.createdAt)));
  } catch (error) {
    console.error('Database notifications list failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function markDbNotificationRead(id: string): Promise<void> {
  if (isD1Configured()) {
    try {
      await d1Query(`UPDATE notifications SET read = 1 WHERE id = ?`, [id]);
      return;
    } catch (error) {
      console.error('Database notification mark-read failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() => db.update(notifications).set({ read: true }).where(eq(notifications.id, id)));
  } catch (error) {
    console.error('Database notification mark-read failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function deleteDbNotificationById(id: string): Promise<void> {
  if (isD1Configured()) {
    try {
      await d1Query(`DELETE FROM notifications WHERE id = ?`, [id]);
      return;
    } catch (error) {
      console.error('Database notification delete failed:', formatPgErrorSummary(error));
      return;
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() => db.delete(notifications).where(eq(notifications.id, id)));
  } catch (error) {
    console.error('Database notification delete failed:', formatPgErrorSummary(error));
  }
}

export async function deleteAllDbNotifications(): Promise<void> {
  if (isD1Configured()) {
    try {
      await d1Query(`DELETE FROM notifications`);
      return;
    } catch (error) {
      console.error('Database notifications clear failed:', formatPgErrorSummary(error));
      return;
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() => db.delete(notifications));
  } catch (error) {
    console.error('Database notifications clear failed:', formatPgErrorSummary(error));
  }
}

export async function getAppSetting(key: string): Promise<string | null> {
  if (isD1Configured()) {
    try {
      const res = await d1Query<{ value?: string }>(
        `SELECT value FROM app_settings WHERE key = ? LIMIT 1`,
        [key]
      );
      const val = res.results[0]?.value;
      return typeof val === 'string' ? val : null;
    } catch (error) {
      console.error('Database setting lookup failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return null;
  try {
    const rows = await withPgRetry(() =>
      db
        .select({ value: appSettings.value })
        .from(appSettings)
        .where(eq(appSettings.key, key))
        .limit(1)
    );
    return rows[0]?.value ?? null;
  } catch (error) {
    console.error('Database setting lookup failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function setAppSetting(key: string, value: string): Promise<void> {
  if (isD1Configured()) {
    try {
      await d1Query(
        `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, value, new Date().toISOString()]
      );
      return;
    } catch (error) {
      console.error('Database setting upsert failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() =>
      db
        .insert(appSettings)
        .values({ key, value })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: { value, updatedAt: new Date() },
        })
    );
  } catch (error) {
    console.error('Database setting upsert failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export interface AtomicUserLimitRecord {
  limitBalance: number;
  totalLimitUsed: number;
  version: number;
  updatedAt: number;
}

const USER_LIMIT_KEY_PREFIX = 'user_limit:';

function userLimitKey(email: string): string {
  return `${USER_LIMIT_KEY_PREFIX}${email.trim().toLowerCase()}`;
}

function parseLimitRecord(raw: string | null | undefined): AtomicUserLimitRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AtomicUserLimitRecord>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      limitBalance: Math.max(0, Math.floor(Number(parsed.limitBalance ?? 0))),
      totalLimitUsed: Math.max(0, Math.floor(Number(parsed.totalLimitUsed ?? 0))),
      version: Math.max(0, Math.floor(Number(parsed.version ?? 0))),
      updatedAt: Number.isFinite(Number(parsed.updatedAt)) ? Number(parsed.updatedAt) : 0,
    };
  } catch {
    return null;
  }
}

function readLegacyLimitFromMapRaw(raw: string | null | undefined, email: string): AtomicUserLimitRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, { limitBalance?: number; totalLimitUsed?: number; version?: number; updatedAt?: number }>;
    const entry = parsed?.[email.trim().toLowerCase()];
    if (!entry || typeof entry !== 'object') return null;
    return {
      limitBalance: Math.max(0, Math.floor(Number(entry.limitBalance ?? 0))),
      totalLimitUsed: Math.max(0, Math.floor(Number(entry.totalLimitUsed ?? 0))),
      version: Math.max(0, Math.floor(Number(entry.version ?? 0))),
      updatedAt: Number.isFinite(Number(entry.updatedAt)) ? Number(entry.updatedAt) : 0,
    };
  } catch {
    return null;
  }
}

export async function getAtomicUserLimit(email: string): Promise<AtomicUserLimitRecord | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  if (isD1Configured()) {
    try {
      const res = await d1Query<{ value?: string }>(
        `SELECT value FROM app_settings WHERE key = ? LIMIT 1`,
        [userLimitKey(normalized)]
      );
      const direct = parseLimitRecord(res.results[0]?.value);
      if (direct) return direct;
      const legacyRaw = await getAppSetting('user_limits_map');
      return readLegacyLimitFromMapRaw(legacyRaw, normalized);
    } catch (error) {
      console.error('Database atomic limit lookup failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return null;
  try {
    const rows = await withPgRetry(() =>
      db
        .select({ value: appSettings.value })
        .from(appSettings)
        .where(eq(appSettings.key, userLimitKey(normalized)))
        .limit(1)
    );
    const direct = parseLimitRecord(rows[0]?.value);
    if (direct) return direct;
    const legacyRaw = await getAppSetting('user_limits_map');
    return readLegacyLimitFromMapRaw(legacyRaw, normalized);
  } catch (error) {
    console.error('Database atomic limit lookup failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

function mergeLimits(
  atomicRows: Array<{ key: string; value: string }>,
  legacyRaw: string | null
): Record<string, AtomicUserLimitRecord> {
  const out: Record<string, AtomicUserLimitRecord> = {};
  if (legacyRaw) {
    try {
      const parsed = JSON.parse(legacyRaw) as Record<
        string,
        { limitBalance?: number; totalLimitUsed?: number; version?: number; updatedAt?: number }
      >;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          const email = k.trim().toLowerCase();
          if (!email || !v || typeof v !== 'object') continue;
          out[email] = {
            limitBalance: Math.max(0, Math.floor(Number(v.limitBalance ?? 0))),
            totalLimitUsed: Math.max(0, Math.floor(Number(v.totalLimitUsed ?? 0))),
            version: Math.max(0, Math.floor(Number(v.version ?? 0))),
            updatedAt: Number.isFinite(Number(v.updatedAt)) ? Number(v.updatedAt) : 0,
          };
        }
      }
    } catch {
      // Ignore malformed legacy snapshot
    }
  }

  for (const row of atomicRows) {
    const email = row.key.slice(USER_LIMIT_KEY_PREFIX.length).trim().toLowerCase();
    if (!email) continue;
    const rec = parseLimitRecord(row.value);
    if (rec) {
      const prev = out[email];
      if (!prev || rec.version >= prev.version) {
        out[email] = rec;
      }
    }
  }
  return out;
}

export async function listAtomicUserLimits(): Promise<Record<string, AtomicUserLimitRecord>> {
  if (isD1Configured()) {
    try {
      const [atomicRes, legacyRaw] = await Promise.all([
        d1Query<{ key: string; value: string }>(
          `SELECT key, value FROM app_settings WHERE key LIKE ?`,
          [`${USER_LIMIT_KEY_PREFIX}%`]
        ),
        getAppSetting('user_limits_map'),
      ]);
      return mergeLimits(atomicRes.results, legacyRaw);
    } catch (error) {
      console.error('Database atomic limits list failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return {};
  try {
    const [atomicRows, legacyRaw] = await Promise.all([
      withPgRetry(() =>
        db
          .select({ key: appSettings.key, value: appSettings.value })
          .from(appSettings)
          .where(like(appSettings.key, `${USER_LIMIT_KEY_PREFIX}%`))
      ),
      getAppSetting('user_limits_map'),
    ]);
    return mergeLimits(atomicRows, legacyRaw);
  } catch (error) {
    console.error('Database atomic limits list failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function mutateAtomicUserLimit(
  email: string,
  updater: (current: AtomicUserLimitRecord) => { limitBalance: number; totalLimitUsed: number } | null
): Promise<AtomicUserLimitRecord | null> {
  const normalized = email.trim().toLowerCase();
  const key = userLimitKey(normalized);

  if (isD1Configured()) {
    try {
      // Optimistic CAS loop guarantees race-free balance mutations over Cloudflare D1 HTTP API
      const legacyRaw = await getAppSetting('user_limits_map');
      const seed = readLegacyLimitFromMapRaw(legacyRaw, normalized) || {
        limitBalance: 0,
        totalLimitUsed: 0,
        version: 0,
        updatedAt: 0,
      };
      await d1Query(
        `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
        [key, JSON.stringify(seed), new Date().toISOString()]
      );

      for (let attempt = 0; attempt < 8; attempt += 1) {
        const readRes = await d1Query<{ value?: string }>(
          `SELECT value FROM app_settings WHERE key = ? LIMIT 1`,
          [key]
        );
        const rawCurrent = typeof readRes.results[0]?.value === 'string' ? readRes.results[0].value : JSON.stringify(seed);
        const current = parseLimitRecord(rawCurrent) || seed;

        const nextVals = updater(current);
        if (!nextVals) return null;

        const nextRec: AtomicUserLimitRecord = {
          limitBalance: Math.max(0, Math.floor(nextVals.limitBalance)),
          totalLimitUsed: Math.max(0, Math.floor(nextVals.totalLimitUsed)),
          version: Math.max(1, current.version + 1),
          updatedAt: Date.now(),
        };

        const updRes = await d1Query(
          `UPDATE app_settings SET value = ?, updated_at = ? WHERE key = ? AND value = ?`,
          [JSON.stringify(nextRec), new Date().toISOString(), key, rawCurrent]
        );

        if (Number(updRes.meta?.changes ?? 0) === 1) {
          return nextRec;
        }
      }

      throw new Error('Concurrent limit update conflict. Please retry.');
    } catch (error) {
      console.error('Database atomic limit mutation failed:', formatPgErrorSummary(error));
      throw new Error('Database operation failed. Please try again later.', { cause: error });
    }
  }

  if (!isPgConfigured()) return null;
  try {
    return await withPgRetry(() =>
      db.transaction(async (tx) => {
        // Seed row idempotently before acquiring FOR UPDATE so concurrent first writes serialize cleanly
        const seedLegacyRows = await tx
          .select({ value: appSettings.value })
          .from(appSettings)
          .where(eq(appSettings.key, 'user_limits_map'))
          .limit(1);
        const seed = readLegacyLimitFromMapRaw(seedLegacyRows[0]?.value, normalized) || {
          limitBalance: 0,
          totalLimitUsed: 0,
          version: 0,
          updatedAt: 0,
        };
        await tx
          .insert(appSettings)
          .values({ key, value: JSON.stringify(seed) })
          .onConflictDoNothing({ target: appSettings.key });

        const existingRows = await tx
          .select({ value: appSettings.value })
          .from(appSettings)
          .where(eq(appSettings.key, key))
          .for('update');

        const current = parseLimitRecord(existingRows[0]?.value) || seed;

        const nextVals = updater(current);
        if (!nextVals) return null;

        const nextRec: AtomicUserLimitRecord = {
          limitBalance: Math.max(0, Math.floor(nextVals.limitBalance)),
          totalLimitUsed: Math.max(0, Math.floor(nextVals.totalLimitUsed)),
          version: Math.max(1, current.version + 1),
          updatedAt: Date.now(),
        };

        await tx
          .update(appSettings)
          .set({ value: JSON.stringify(nextRec), updatedAt: new Date() })
          .where(eq(appSettings.key, key));

        return nextRec;
      })
    );
  } catch (error) {
    console.error('Database atomic limit mutation failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function deleteAtomicUserLimit(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;

  if (isD1Configured()) {
    try {
      await d1Query(`DELETE FROM app_settings WHERE key = ?`, [userLimitKey(normalized)]);
      return;
    } catch (error) {
      console.error('Database atomic limit delete failed:', formatPgErrorSummary(error));
      return;
    }
  }

  if (!isPgConfigured()) return;
  try {
    await withPgRetry(() =>
      db.delete(appSettings).where(eq(appSettings.key, userLimitKey(normalized)))
    );
  } catch (error) {
    console.error('Database atomic limit delete failed:', formatPgErrorSummary(error));
  }
}
