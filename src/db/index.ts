import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

const REMOTE_TLS_HOST_SUFFIXES = [
  '.neon.tech',
  '.supabase.co',
  '.supabase.com',
  '.render.com',
  '.railway.app',
  '.aivencloud.com',
  '.cockroachlabs.cloud',
  '.rds.amazonaws.com',
  '.database.azure.com',
  '.planetscale.com',
];

function isLocalOrPrivatePgHost(host: string): boolean {
  const lower = host.trim().toLowerCase();
  if (!lower) return true;
  if (lower.startsWith('/')) return true; // Unix socket (e.g., /cloudsql/...)
  if (lower === 'localhost' || lower === '127.0.0.1' || lower === '::1') return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(lower)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(lower)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(lower)) return true;
  return false;
}

export interface ResolvedPgConfig {
  host: string;
  port?: number;
  user: string;
  password: string;
  database: string;
  ssl?: { rejectUnauthorized: boolean };
}

export function resolvePgConfig(): ResolvedPgConfig {
  const rawHost = (process.env['SQL_HOST'] || '').trim();
  const rawUser = (process.env['SQL_USER'] || '').trim();
  const rawPassword = (process.env['SQL_PASSWORD'] || '').replace(/[\r\n]/g, '');
  const rawDatabase = (process.env['SQL_DB_NAME'] || '').trim();
  const rawPort = (process.env['SQL_PORT'] || '').trim();
  const rawSsl = (process.env['SQL_SSL'] || '').trim().toLowerCase();

  let host = rawHost;
  let user = rawUser;
  let password = rawPassword;
  let database = rawDatabase;
  let port: number | undefined = rawPort ? Number(rawPort) : undefined;
  let sslMode = '';

  if (/^postgres(ql)?:\/\//i.test(rawHost)) {
    try {
      const parsed = new URL(rawHost);
      host = parsed.hostname;
      if (!port && parsed.port) port = Number(parsed.port);
      if (!database && parsed.pathname && parsed.pathname !== '/') {
        database = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
      }
      if (!user && parsed.username) user = decodeURIComponent(parsed.username);
      if (!password && parsed.password) password = decodeURIComponent(parsed.password);
      sslMode = (parsed.searchParams.get('sslmode') || '').trim().toLowerCase();
    } catch {
      // Fall through to query-stripping parser below
    }
  } else if (rawHost) {
    const qIdx = rawHost.indexOf('?');
    let hostPart = qIdx === -1 ? rawHost : rawHost.slice(0, qIdx);
    const queryPart = qIdx === -1 ? '' : rawHost.slice(qIdx + 1);
    if (queryPart) {
      sslMode = (new URLSearchParams(queryPart).get('sslmode') || '').trim().toLowerCase();
    }
    const slashIdx = hostPart.indexOf('/');
    if (slashIdx !== -1 && !hostPart.startsWith('/')) {
      const pathDb = hostPart.slice(slashIdx + 1).replace(/^\/+/, '').trim();
      if (!database && pathDb) database = pathDb;
      hostPart = hostPart.slice(0, slashIdx);
    }
    if (!hostPart.startsWith('/') && !hostPart.startsWith('[')) {
      const colonIdx = hostPart.lastIndexOf(':');
      if (colonIdx !== -1) {
        const portCandidate = hostPart.slice(colonIdx + 1).trim();
        if (/^\d{1,5}$/.test(portCandidate)) {
          if (!port) port = Number(portCandidate);
          hostPart = hostPart.slice(0, colonIdx);
        }
      }
    }
    host = hostPart.trim();
  }

  if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    port = undefined;
  }

  const hostLower = host.toLowerCase();
  let ssl: { rejectUnauthorized: boolean } | undefined;
  if (rawSsl === 'false' || rawSsl === '0' || rawSsl === 'disable' || rawSsl === 'off') {
    ssl = undefined;
  } else if (rawSsl === 'no-verify') {
    ssl = { rejectUnauthorized: false };
  } else if (rawSsl === 'true' || rawSsl === '1' || rawSsl === 'require' || rawSsl === 'verify-full' || rawSsl === 'verify-ca') {
    ssl = { rejectUnauthorized: true };
  } else if (sslMode === 'disable') {
    ssl = undefined;
  } else if (sslMode === 'require' || sslMode === 'verify-full' || sslMode === 'verify-ca' || sslMode === 'prefer') {
    ssl = { rejectUnauthorized: true };
  } else if (!isLocalOrPrivatePgHost(hostLower)) {
    const isKnownManagedHost = REMOTE_TLS_HOST_SUFFIXES.some((suffix) => hostLower.endsWith(suffix));
    if (isKnownManagedHost || Boolean(process.env['VERCEL'])) {
      ssl = { rejectUnauthorized: true };
    }
  }

  return { host, port, user, password, database, ssl };
}

export function isSqlConfigured(): boolean {
  const cfg = resolvePgConfig();
  return Boolean(cfg.host && cfg.user && cfg.password && cfg.database);
}

export function isTransientPgError(err: unknown): boolean {
  let current: unknown = err;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < 4 && current && !seen.has(current); depth += 1) {
    seen.add(current);
    const msg = current instanceof Error ? current.message : String(current ?? '');
    const code =
      typeof current === 'object' && current !== null && 'code' in current
        ? String((current as { code?: unknown }).code ?? '')
        : '';
    if (
      code === 'ECONNRESET' ||
      code === 'EPIPE' ||
      code === 'ETIMEDOUT' ||
      code === 'ENOTFOUND' ||
      code === 'EAI_AGAIN' ||
      code === '57P01' ||
      code === '57P02' ||
      code === '57P03' ||
      code === '08006' ||
      code === '08003' ||
      code === '08001' ||
      code === '08000' ||
      /connection terminated unexpectedly|server closed the connection|socket hang up|read ECONNRESET|connection timeout|timeout exceeded when trying to connect|client has encountered a connection error|database system is starting up|terminating connection due to/i.test(
        msg
      )
    ) {
      return true;
    }
    current =
      typeof current === 'object' && current !== null && 'cause' in current
        ? (current as { cause?: unknown }).cause
        : null;
  }
  return false;
}

export function formatPgErrorSummary(err: unknown): string {
  const parts: string[] = [];
  let current: unknown = err;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < 4 && current && !seen.has(current); depth += 1) {
    seen.add(current);
    const msg = current instanceof Error ? current.message : String(current ?? '');
    const code =
      typeof current === 'object' && current !== null && 'code' in current
        ? String((current as { code?: unknown }).code ?? '')
        : '';
    const snippet = msg.slice(0, 220);
    if (code) parts.push(`[${code}] ${snippet}`);
    else if (snippet) parts.push(snippet);
    current =
      typeof current === 'object' && current !== null && 'cause' in current
        ? (current as { cause?: unknown }).cause
        : null;
  }
  return parts.join(' <- ') || 'Unknown database error';
}

export const createPool = () => {
  if (!global._postgresPool) {
    const cfg = resolvePgConfig();
    global._postgresPool = new Pool({
      host: cfg.host || undefined,
      port: cfg.port,
      user: cfg.user || undefined,
      password: cfg.password || undefined,
      database: cfg.database || undefined,
      ssl: cfg.ssl,
      max: 5,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 20_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err) => {
      // Cloud SQL / serverless proxies periodically close idle sockets; pg.Pool automatically replaces them on the next query.
      if (isTransientPgError(err)) {
        return;
      }
      console.error('Unexpected SQL pool error:', formatPgErrorSummary(err));
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
