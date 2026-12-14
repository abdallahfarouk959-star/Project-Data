import type * as Sql from 'mssql';
import { config } from './config';

// Parameter types must come from the same driver as the connection pool.
export const sql: typeof Sql = config.DB_AUTH === 'windows' ? require('mssql/msnodesqlv8') : require('mssql');
export type DbContext = Sql.ConnectionPool | Sql.Transaction;
export type Row = Record<string, unknown>;

export function connectionConfig(database: string = config.DB_NAME, reset = false): Sql.config & { connectionString?: string } {
  const common: Sql.config & { connectionString?: string } = {
    server: config.DB_SERVER,
    database,
    connectionTimeout: config.DB_CONNECTION_TIMEOUT_MS,
    requestTimeout: reset ? 120000 : config.DB_REQUEST_TIMEOUT_MS,
    pool: { max: reset ? 1 : 10, min: 0, idleTimeoutMillis: 30000 },
    options: { encrypt: config.DB_ENCRYPT, trustServerCertificate: config.DB_TRUST_SERVER_CERTIFICATE, useUTC: true, abortTransactionOnError: true },
    ...(config.DB_PORT ? { port: config.DB_PORT } : {})
  };
  if (config.DB_AUTH === 'windows') {
    const server = config.DB_SERVER + (config.DB_PORT ? `,${config.DB_PORT}` : '');
    common.connectionString = `Driver={${config.DB_ODBC_DRIVER}};Server=${server};Database=${database};Trusted_Connection=Yes;Encrypt=${config.DB_ENCRYPT ? 'Yes' : 'No'};TrustServerCertificate=${config.DB_TRUST_SERVER_CERTIFICATE ? 'Yes' : 'No'};`;
  } else {
    common.user = config.DB_USER;
    common.password = config.DB_PASSWORD;
  }
  return common;
}

let poolPromise: Promise<Sql.ConnectionPool> | undefined;
export function getPool(): Promise<Sql.ConnectionPool> {
  if (!poolPromise) {
    const pool = new sql.ConnectionPool(connectionConfig());
    pool.on('error', () => { poolPromise = undefined; void pool.close().catch(() => undefined); });
    poolPromise = pool.connect().catch(error => { poolPromise = undefined; throw error; });
  }
  return poolPromise;
}

export async function closePool() {
  const pending = poolPromise;
  poolPromise = undefined;
  if (pending) await (await pending.catch(() => undefined))?.close();
}

export function request(context: DbContext, params: Row = {}) {
  const req = context instanceof sql.Transaction ? new sql.Request(context) : new sql.Request(context);
  for (const [key, value] of Object.entries(params)) {
    if (value instanceof Date) req.input(key, sql.Date, value);
    else if (typeof value === 'number') req.input(key, Number.isInteger(value) ? sql.Int : sql.Decimal(12, 2), value);
    else if (typeof value === 'boolean') req.input(key, sql.Bit, value);
    else req.input(key, sql.NVarChar(4000), value as string | null);
  }
  return req;
}

export async function query(text: string, params: Row = {}, context?: DbContext) {
  return request(context ?? await getPool(), params).query(text);
}

export async function transaction<T>(work: (tx: Sql.Transaction) => Promise<T>): Promise<T> {
  const tx = new sql.Transaction(await getPool());
  let rolledBack = false;
  tx.on('rollback', () => { rolledBack = true; });
  await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const result = await work(tx);
    await tx.commit();
    return result;
  } catch (error) {
    if (!rolledBack) await tx.rollback().catch(() => undefined);
    throw error;
  }
}
