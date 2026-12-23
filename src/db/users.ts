import { asc, eq, like } from 'drizzle-orm';
import { db, formatPgErrorSummary, isSqlConfigured, isTransientPgError } from './index.ts';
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

export async function upsertDbUser(acc: DbUserInput): Promise<void> {
  if (!isSqlConfigured()) return;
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
          passwordHash: acc.passwordHash ?? null,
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
            passwordHash: acc.passwordHash ?? null,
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

export async function getDbUserByEmail(email: string) {
  if (!isSqlConfigured()) return null;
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

export async function listDbUsers() {
  if (!isSqlConfigured()) return [];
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
  if (!isSqlConfigured()) return [];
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
  if (!isSqlConfigured()) return;
  try {
    await withPgRetry(() => db.delete(users).where(eq(users.email, email.trim().toLowerCase())));
  } catch (error) {
    console.error('Database user delete failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function insertDbChatMessage(msg: DbChatInput): Promise<void> {
  if (!isSqlConfigured()) return;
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

export async function listDbChatMessages() {
  if (!isSqlConfigured()) return [];
  try {
    return await withPgRetry(() => db.select().from(chatMessages).orderBy(asc(chatMessages.createdAt)));
  } catch (error) {
    console.error('Database chat list failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function markDbChatThreadRead(threadEmail: string, byAdmin: boolean): Promise<void> {
  if (!isSqlConfigured()) return;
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
  if (!isSqlConfigured()) return;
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

export async function listDbNotifications() {
  if (!isSqlConfigured()) return [];
  try {
    return await withPgRetry(() => db.select().from(notifications).orderBy(asc(notifications.createdAt)));
  } catch (error) {
    console.error('Database notifications list failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function markDbNotificationRead(id: string): Promise<void> {
  if (!isSqlConfigured()) return;
  try {
    await withPgRetry(() => db.update(notifications).set({ read: true }).where(eq(notifications.id, id)));
  } catch (error) {
    console.error('Database notification mark-read failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function deleteDbNotificationById(id: string): Promise<void> {
  if (!isSqlConfigured()) return;
  try {
    await withPgRetry(() => db.delete(notifications).where(eq(notifications.id, id)));
  } catch (error) {
    console.error('Database notification delete failed:', formatPgErrorSummary(error));
  }
}

export async function deleteAllDbNotifications(): Promise<void> {
  if (!isSqlConfigured()) return;
  try {
    await withPgRetry(() => db.delete(notifications));
  } catch (error) {
    console.error('Database notifications clear failed:', formatPgErrorSummary(error));
  }
}

export async function getAppSetting(key: string): Promise<string | null> {
  if (!isSqlConfigured()) return null;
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
  if (!isSqlConfigured()) return;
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
  if (!isSqlConfigured()) return null;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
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

export async function listAtomicUserLimits(): Promise<Record<string, AtomicUserLimitRecord>> {
  if (!isSqlConfigured()) return {};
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
  } catch (error) {
    console.error('Database atomic limits list failed:', formatPgErrorSummary(error));
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function mutateAtomicUserLimit(
  email: string,
  updater: (current: AtomicUserLimitRecord) => { limitBalance: number; totalLimitUsed: number } | null
): Promise<AtomicUserLimitRecord | null> {
  if (!isSqlConfigured()) return null;
  const normalized = email.trim().toLowerCase();
  const key = userLimitKey(normalized);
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
  if (!isSqlConfigured()) return;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  try {
    await withPgRetry(() =>
      db.delete(appSettings).where(eq(appSettings.key, userLimitKey(normalized)))
    );
  } catch (error) {
    console.error('Database atomic limit delete failed:', formatPgErrorSummary(error));
  }
}
