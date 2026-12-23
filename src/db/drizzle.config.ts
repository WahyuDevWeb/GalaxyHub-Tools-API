import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';
import { resolvePgConfig } from './index.ts';

dotenv.config();

const cfg = resolvePgConfig();
const user = process.env['SQL_ADMIN_USER'];
const password = process.env['SQL_ADMIN_PASSWORD'];

if (!cfg.host) throw new Error('SQL_HOST must be set in environment variables.');
if (!cfg.database) throw new Error('SQL_DB_NAME must be set in environment variables.');
if (!user) throw new Error('SQL_ADMIN_USER must be set in environment variables.');
if (!password) throw new Error('SQL_ADMIN_PASSWORD must be set in environment variables.');

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: {
    host: cfg.host,
    port: cfg.port,
    user,
    password,
    database: cfg.database,
    ssl: cfg.ssl ?? false,
  },
  verbose: true,
});
