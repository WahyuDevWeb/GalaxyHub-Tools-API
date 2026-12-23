import { asc, eq } from 'drizzle-orm';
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
