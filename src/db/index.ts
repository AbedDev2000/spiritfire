import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function shouldUseSsl(connectionString?: string, host?: string): boolean {
  const envFlag = (process.env['SQL_SSL'] || '').trim().toLowerCase();
  if (envFlag === 'true' || envFlag === '1' || envFlag === 'require') return true;
  if (envFlag === 'false' || envFlag === '0' || envFlag === 'disable') return false;

  if (connectionString) {
    if (/sslmode=disable/i.test(connectionString)) return false;
    if (/sslmode=require/i.test(connectionString)) return true;
    const isLocal = /@(localhost|127\.0\.0\.1)(:|\/|$)/i.test(connectionString);
    return !isLocal;
  }

  if (host) {
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host.startsWith('/cloudsql/');
    return !isLocal && process.env['NODE_ENV'] === 'production';
  }

  return false;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = process.env['DATABASE_URL'];
    const host = process.env['SQL_HOST'];
    const useSsl = shouldUseSsl(databaseUrl, host);

    const config: PoolConfig = databaseUrl
      ? {
          connectionString: databaseUrl,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          max: 10,
          connectionTimeoutMillis: 15000,
        }
      : {
          host,
          user: process.env['SQL_USER'],
          password: process.env['SQL_PASSWORD'],
          database: process.env['SQL_DB_NAME'],
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          max: 10,
          connectionTimeoutMillis: 15000,
        };

    global._postgresPool = new Pool(config);

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
