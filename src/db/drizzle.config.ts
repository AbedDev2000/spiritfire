import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const databaseUrl = process.env['DATABASE_URL'];
const sqlHost = process.env['SQL_HOST'];
const sqlDbName = process.env['SQL_DB_NAME'];
const user = process.env['SQL_ADMIN_USER'] || process.env['SQL_USER'];
const password = process.env['SQL_ADMIN_PASSWORD'] || process.env['SQL_PASSWORD'];

const sslFlag = (process.env['SQL_SSL'] || '').trim().toLowerCase();
const forceDisableSsl = sslFlag === 'false' || sslFlag === '0' || sslFlag === 'disable';
const forceEnableSsl = sslFlag === 'true' || sslFlag === '1' || sslFlag === 'require';

const shouldUseSsl = () => {
  if (forceEnableSsl) return true;
  if (forceDisableSsl) return false;
  if (databaseUrl) {
    if (/sslmode=disable/i.test(databaseUrl)) return false;
    return !/@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(databaseUrl);
  }
  return false;
};

if (!databaseUrl) {
  if (!sqlHost) throw new Error('DATABASE_URL or SQL_HOST must be set in environment variables.');
  if (!sqlDbName) throw new Error('DATABASE_URL or SQL_DB_NAME must be set in environment variables.');
  if (!user) throw new Error('DATABASE_URL or SQL_ADMIN_USER must be set in environment variables.');
  if (!password) throw new Error('DATABASE_URL or SQL_ADMIN_PASSWORD must be set in environment variables.');
}

const useSsl = shouldUseSsl();

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl
    ? {
        url: databaseUrl,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
      }
    : {
        host: sqlHost!,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
      },
  verbose: true,
});
