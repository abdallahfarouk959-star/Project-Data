import fs from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { config, seedPath } from './config';
import { closePool, connectionConfig, query, sql } from './db';
import { entities } from './schema';
import { ApiError } from './errors';
import { parseQueries } from './queries';

/** GO is a client batch delimiter, only recognized outside comments/strings/identifiers. */
export function splitSqlBatches(source: string) {
  const batches: string[] = [];
  let lines: string[] = [];
  let state: 'normal' | 'string' | 'bracket' | 'quoted' = 'normal';
  let commentDepth = 0;
  for (const line of source.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (state === 'normal' && commentDepth === 0) {
      const go = line.match(/^\s*GO(?:\s+(\d+))?\s*(?:--.*)?$/i);
      if (go) {
        const batch = lines.join('\n').trim();
        const count = Number(go[1] ?? 1);
        if (count < 1 || count > 100) throw new Error('Invalid GO repetition count.');
        if (batch) for (let n = 0; n < count; n++) batches.push(batch);
        lines = [];
        continue;
      }
    }
    lines.push(line);
    for (let i = 0; i < line.length; i++) {
      const c = line[i], next = line[i + 1];
      if (commentDepth) {
        if (c === '/' && next === '*') { commentDepth++; i++; }
        else if (c === '*' && next === '/') { commentDepth--; i++; }
      } else if (state === 'string' || state === 'quoted' || state === 'bracket') {
        const end = state === 'string' ? "'" : state === 'quoted' ? '"' : ']';
        if (c === end) { if (next === end) i++; else state = 'normal'; }
      } else if (c === '-' && next === '-') break;
      else if (c === '/' && next === '*') { commentDepth++; i++; }
      else if (c === "'") state = 'string';
      else if (c === '[') state = 'bracket';
      else if (c === '"') state = 'quoted';
    }
  }
  if (commentDepth || state !== 'normal') throw new Error('Unclosed SQL comment, string, or identifier.');
  if (lines.join('\n').trim()) batches.push(lines.join('\n').trim());
  return batches;
}

export async function health() {
  const started = performance.now();
  try {
    const counts = await query(Object.values(entities).map(e => `SELECT '${e.table}' AS Table_Name,COUNT(*) AS Row_Count FROM [${e.table}]`).join(' UNION ALL '));
    const database = await query('SELECT DB_NAME() AS databaseName, SYSUTCDATETIME() AS serverTime');
    return { status: 'connected', connected: true, database: database.recordset[0].databaseName, server: config.DB_SERVER, authentication: config.DB_AUTH, serverTime: database.recordset[0].serverTime, snapshotDate: '2026-12-19', tables: counts.recordset, totalRows: counts.recordset.reduce((total, row) => total + Number(row.Row_Count), 0), latencyMs: Math.round(performance.now() - started), checkedAt: new Date().toISOString() };
  } catch {
    return { status: 'disconnected', connected: false, database: config.DB_NAME, server: config.DB_SERVER, authentication: config.DB_AUTH, tables: [], totalRows: null, checkedAt: new Date().toISOString(), message: 'Unable to read the database. Check SQL Server, authentication, and whether the seed has been run.' };
  }
}

export async function resetDatabase() {
  if (!config.ALLOW_DB_RESET) throw new ApiError(403, 'RESET_DISABLED', 'Enable ALLOW_DB_RESET in the server environment to recreate the defense database.');
  const source = await fs.readFile(seedPath, 'utf8');
  parseQueries(source);
  const batches = splitSqlBatches(source);
  // The reset is deliberately restricted to the database hard-coded in the reviewed script.
  const databaseNames = [...source.matchAll(/(?:USE|CREATE DATABASE|DROP DATABASE|ALTER DATABASE)\s+\[?([A-Za-z0-9_]+)/gi)].map(m => m[1]);
  if (databaseNames.some(name => !['master', config.DB_NAME].includes(name))) throw new Error('Unexpected database name in bundled reset script.');
  const started = performance.now();
  await closePool();
  const resetPool = new sql.ConnectionPool(connectionConfig('master', true));
  let completed = 0;
  let currentDatabase = 'master';
  try {
    await resetPool.connect();
    for (const batch of batches) {
      // Explicit context per batch also supports drivers which reset USE between requests.
      await resetPool.request().batch(`USE [${currentDatabase}];\n${batch}`);
      const uses = [...batch.matchAll(/^USE\s+\[?([A-Za-z0-9_]+)\]?\s*;/gim)];
      if (uses.length) currentDatabase = uses[uses.length - 1][1];
      completed++;
    }
  } catch (error) {
    console.error(JSON.stringify({ event: 'database-reset-failed', completedBatches: completed, message: (error as Error).message }));
    throw new ApiError(503, 'RESET_FAILED', 'Reset failed; the database may be partially recreated. Check SQL Server permissions and connectivity, then retry.', { completedBatches: completed, totalBatches: batches.length });
  } finally {
    await resetPool.close().catch(() => undefined);
    await closePool();
  }
  const metrics = await health();
  if (!metrics.connected) throw new ApiError(503, 'RESET_VERIFICATION_FAILED', 'The script completed but the recreated database could not be read.');
  console.info(JSON.stringify({ event: 'database-reset-completed', database: config.DB_NAME, batches: completed }));
  return { message: 'Database recreated and seeded from the bundled reviewed SQL script.', batchesExecuted: completed, executionTimeMs: Math.round(performance.now() - started), health: metrics };
}
