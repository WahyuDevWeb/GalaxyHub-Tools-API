export interface D1Config {
  accountId: string;
  databaseId: string;
  apiToken: string;
}

export interface D1Statement {
  sql: string;
  params?: Array<string | number | boolean | null>;
}

export interface D1QueryResult<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta?: {
    changes?: number;
    last_row_id?: number;
    duration?: number;
    rows_read?: number;
    rows_written?: number;
  };
}

interface D1ApiEnvelope<T = Record<string, unknown>> {
  success?: boolean;
  errors?: Array<{ code?: number; message?: string }>;
  result?: Array<D1QueryResult<T>>;
}

export function getD1Config(): D1Config | null {
  const accountId = (process.env['CLOUDFLARE_ACCOUNT_ID'] || '').trim();
  const databaseId = (process.env['CLOUDFLARE_D1_DATABASE_ID'] || '').trim();
  const apiToken = (process.env['CLOUDFLARE_API_TOKEN'] || '').trim();
  if (!accountId || !databaseId || !apiToken) return null;
  return { accountId, databaseId, apiToken };
}

export function isD1Configured(): boolean {
  return Boolean(getD1Config());
}

function normalizeParam(value: string | number | boolean | null | undefined): string | number | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

function isTransientD1Status(status: number): boolean {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function formatD1Error(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? 'Unknown D1 error');
  return msg.slice(0, 260);
}

async function d1Fetch<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | boolean | null | undefined> = []
): Promise<D1QueryResult<T>> {
  const cfg = getD1Config();
  if (!cfg) {
    throw new Error('Cloudflare D1 is not configured.');
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/d1/database/${encodeURIComponent(cfg.databaseId)}/query`;
  const body = JSON.stringify({
    sql,
    params: params.map(normalizeParam),
  });

  const delays = [200, 550];
  let lastError: unknown;

  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiToken}`,
          'Content-Type': 'application/json',
        },
        body,
        signal: AbortSignal.timeout(15_000),
      });

      const payload = (await response.json().catch(() => null)) as D1ApiEnvelope<T> | null;

      if (!response.ok || !payload?.success) {
        const errMsg =
          payload?.errors?.map((e) => e.message).filter(Boolean).join('; ') ||
          `Cloudflare D1 HTTP ${response.status}`;
        const err = new Error(errMsg);
        if (attempt < delays.length && isTransientD1Status(response.status)) {
          lastError = err;
          await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
          continue;
        }
        throw err;
      }

      const results = Array.isArray(payload.result) ? payload.result : [];
      const first = results[0];
      if (!first || results.some((r) => !r || r.success === false)) {
        throw new Error('Cloudflare D1 returned an unsuccessful query result.');
      }

      return {
        results: Array.isArray(first.results) ? first.results : [],
        success: true,
        meta: first.meta,
      };
    } catch (err) {
      lastError = err;
      const isNetworkOrTimeout =
        err instanceof Error &&
        (err.name === 'AbortError' ||
          err.name === 'TimeoutError' ||
          /fetch failed|network|socket|ECONNRESET|ETIMEDOUT/i.test(err.message));
      if (attempt < delays.length && isNetworkOrTimeout) {
        await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
        continue;
      }
      throw new Error(`Cloudflare D1 error: ${formatD1Error(err)}`, { cause: err });
    }
  }

  throw new Error(`Cloudflare D1 error: ${formatD1Error(lastError)}`, { cause: lastError });
}

const D1_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL UNIQUE,
    uid TEXT UNIQUE,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'email-otp',
    email_verified INTEGER NOT NULL DEFAULT 1,
    role TEXT NOT NULL DEFAULT 'user',
    is_admin INTEGER NOT NULL DEFAULT 0,
    api_key TEXT NOT NULL,
    channel_joined INTEGER NOT NULL DEFAULT 0,
    total_requests INTEGER NOT NULL DEFAULT 0,
    password_hash TEXT,
    last_seen_at INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    thread_email TEXT NOT NULL,
    sender_role TEXT NOT NULL,
    sender_email TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    text TEXT NOT NULL,
    read_by_admin INTEGER NOT NULL DEFAULT 0,
    read_by_user INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_email ON chat_messages (thread_email)`,
  `CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages (created_at)`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    recipient TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'system',
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications (recipient)`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
];

let d1SchemaReadyKey: string | null = null;
let d1SchemaPromise: Promise<void> | null = null;

export async function ensureD1Schema(): Promise<void> {
  const cfg = getD1Config();
  if (!cfg) return;
  const cacheKey = `${cfg.accountId}:${cfg.databaseId}`;
  if (d1SchemaReadyKey === cacheKey) return;
  if (d1SchemaPromise) return d1SchemaPromise;

  d1SchemaPromise = (async () => {
    try {
      await d1Fetch(D1_SCHEMA_STATEMENTS.join(';\n') + ';');
      d1SchemaReadyKey = cacheKey;
    } finally {
      d1SchemaPromise = null;
    }
  })();

  return d1SchemaPromise;
}

export async function d1Query<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | boolean | null | undefined> = []
): Promise<D1QueryResult<T>> {
  await ensureD1Schema();
  return d1Fetch<T>(sql, params);
}
