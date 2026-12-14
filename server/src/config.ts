import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

export const serverRoot = path.resolve(__dirname, '..');
export const assetRoot = path.resolve(serverRoot, '../client/public/assets');
export const seedPath = path.join(assetRoot, 'Project_Final_v3.sql');
dotenv.config({ path: path.join(serverRoot, '.env') });

const bool = (fallback: boolean) => z.enum(['true', 'false']).default(String(fallback) as 'true' | 'false').transform(v => v === 'true');
const env = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  DB_SERVER: z.string().min(1).regex(/^[^;{}]+$/).default('localhost'),
  DB_NAME: z.literal('EsportsTournamentDB_Reviewed').default('EsportsTournamentDB_Reviewed'),
  DB_AUTH: z.enum(['windows', 'sql']).default('windows'),
  DB_ODBC_DRIVER: z.string().regex(/^[^;{}]+$/).default('ODBC Driver 17 for SQL Server'),
  DB_PORT: z.preprocess(v => v === '' ? undefined : v, z.coerce.number().int().min(1).max(65535).optional()),
  DB_USER: z.string().default(''),
  DB_PASSWORD: z.string().default(''),
  DB_ENCRYPT: bool(false),
  DB_TRUST_SERVER_CERTIFICATE: bool(true),
  DB_CONNECTION_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  DB_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  ALLOW_DB_RESET: bool(false),
  ADMIN_API_TOKEN: z.string().default('')
}).parse(process.env);

if (env.NODE_ENV === 'production' && env.ADMIN_API_TOKEN.length < 32) {
  throw new Error('Production requires ADMIN_API_TOKEN with at least 32 characters.');
}
if (env.DB_AUTH === 'sql' && (!env.DB_USER || !env.DB_PASSWORD)) {
  throw new Error('SQL authentication requires DB_USER and DB_PASSWORD.');
}
export const config = env;
