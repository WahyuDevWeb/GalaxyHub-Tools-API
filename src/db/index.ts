import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isSqlConfigured(): boolean {
  return Boolean(
    process.env['SQL_HOST'] &&
      process.env['SQL_USER'] &&
      process.env['SQL_PASSWORD'] &&
      process.env['SQL_DB_NAME']
  );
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
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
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
