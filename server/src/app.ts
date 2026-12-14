import express, { RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { config } from './config';
import { ApiError, errorHandler, requestId } from './errors';
import { databaseGate } from './lock';
import { analyticalQueries, getAnalyticalQuery, sections } from './queries';
import { entities, getEntity, routeId } from './schema';
import { createRecord, deleteRecord, keyValues, list, metadata, readOne, updateRecord } from './repository';
import { deleteMatch, matchDetail, replaceTeams, saveMatch, upsertMatchStats } from './matches';
import { dashboard, quality, runAnalyticalQuery, standings, tournamentDetail } from './analytics';
import { health, resetDatabase } from './system';

const asyncRoute = (fn: (...args: Parameters<RequestHandler>) => unknown): RequestHandler => (req, res, next) => { Promise.resolve(fn(req, res, next)).catch(next).finally(() => { if (res.destroyed) res.locals.releaseDatabaseGate?.(); }); };

const authorize: RequestHandler = (req, _res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS' || !config.ADMIN_API_TOKEN) return next();
  const actual = Buffer.from(req.headers.authorization?.replace(/^Bearer /i, '') ?? '');
  const expected = Buffer.from(config.ADMIN_API_TOKEN);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return next(new ApiError(401, 'UNAUTHORIZED', 'A valid admin bearer token is required.'));
  next();
};

const originGuard: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && origin !== config.CLIENT_ORIGIN) return next(new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'This request origin is not allowed.'));
  next();
};

export const app = express();
app.disable('x-powered-by');
app.use(requestId);
app.use(helmet());
app.use(cors({ origin: config.CLIENT_ORIGIN, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'], exposedHeaders: ['X-Request-ID'] }));
app.use(express.json({ limit: '256kb', strict: true }));
app.use('/api', rateLimit({ windowMs: 60000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'RATE_LIMIT', message: 'Too many requests. Try again in a minute.' } } }));
app.use('/api', originGuard, authorize);

// Hold a shared lock for the full request, including transactions. Reset takes an
// exclusive lock and runs alone. Async handlers release after disconnected work ends.
app.use('/api', (req, res, next) => {
  void databaseGate.acquire(req.method === 'POST' && req.path === '/system/reset-db').then(release => {
  // Do not release on a client disconnect while its database work is still running.
  // Route handlers release on finish; an error handler also finishes the response.
  if (res.destroyed) { release(); return; }
  res.once('finish', release);
  res.locals.releaseDatabaseGate = release;
  next();
  }).catch(next);
});

app.get('/api', (_req, res) => res.json({ name: 'Esports Tournament API', version: '1.0.0', snapshotDate: '2026-12-19', resources: metadata, queryCount: analyticalQueries.length }));
app.get('/api/system/health', asyncRoute(async (_req, res) => {
  const result = await health();
  res.status(result.connected ? 200 : 503).json(result);
}));
app.post('/api/system/reset-db', rateLimit({ windowMs: 60000, limit: 3, standardHeaders: 'draft-7', legacyHeaders: false }), asyncRoute(async (req, res) => {
  z.object({ confirm: z.literal('RESET EsportsTournamentDB_Reviewed') }).strict().parse(req.body);
  res.json(await resetDatabase());
}));
app.get('/api/dashboard', asyncRoute(async (_req, res) => res.json(await dashboard())));
app.get('/api/analytics/standings', asyncRoute(async (_req, res) => res.json({ data: await standings() })));
app.get('/api/analytics/quality', asyncRoute(async (_req, res) => res.json(await quality())));

app.get('/api/queries', (_req, res) => res.json({ sections: sections.map((title, i) => ({ id: i + 1, title })), data: analyticalQueries }));
app.get('/api/queries/:id', (req, res, next) => {
  try { res.json({ data: getAnalyticalQuery(routeId.parse(req.params.id)) }); } catch (error) { next(error); }
});
app.post('/api/queries/:id/run', asyncRoute(async (req, res) => {
  z.object({}).strict().parse(req.body ?? {});
  res.json(await runAnalyticalQuery(routeId.parse(req.params.id)));
}));

app.get('/api/tournaments/:id/detail', asyncRoute(async (req, res) => res.json({ data: await tournamentDetail(routeId.parse(req.params.id)) })));
app.get('/api/matches/:id/detail', asyncRoute(async (req, res) => res.json({ data: await matchDetail(routeId.parse(req.params.id)) })));
app.post('/api/matches', asyncRoute(async (req, res) => {
  const result = await saveMatch(req.body);
  res.status(201).location(`/api/matches/${result.Match_ID}`).json({ data: result });
}));
app.put('/api/matches/:id/result', asyncRoute(async (req, res) => res.json({ data: await saveMatch(req.body, routeId.parse(req.params.id)) })));
app.put('/api/matches/:id/teams', asyncRoute(async (req, res) => res.json({ data: await replaceTeams(routeId.parse(req.params.id), req.body) })));
app.put('/api/matches/:id/stats', asyncRoute(async (req, res) => res.json({ data: await upsertMatchStats(routeId.parse(req.params.id), req.body) })));
app.delete('/api/matches/:id', asyncRoute(async (req, res) => { await deleteMatch(routeId.parse(req.params.id)); res.sendStatus(204); }));

app.get('/api/:resource', asyncRoute(async (req, res) => res.json(await list(getEntity(req.params.resource), req.query))));
app.post('/api/:resource', asyncRoute(async (req, res) => {
  const entity = getEntity(req.params.resource);
  const data = await createRecord(entity, req.body);
  res.status(201).location(`/api/${req.params.resource}/${entity.keys.map(k => data[k]).join('/')}`).json({ data });
}));

const recordPath = '/api/:resource/:first/:second?';
app.get(recordPath, asyncRoute(async (req, res) => {
  const entity = getEntity(req.params.resource);
  res.json({ data: await readOne(entity, keyValues(entity, [req.params.first, req.params.second].filter(Boolean))) });
}));
for (const verb of ['put', 'patch'] as const) app[verb](recordPath, asyncRoute(async (req, res) => {
  const entity = getEntity(req.params.resource);
  res.json({ data: await updateRecord(entity, keyValues(entity, [req.params.first, req.params.second].filter(Boolean)), req.body, verb === 'put') });
}));
app.delete(recordPath, asyncRoute(async (req, res) => {
  const entity = getEntity(req.params.resource);
  await deleteRecord(entity, keyValues(entity, [req.params.first, req.params.second].filter(Boolean)));
  res.sendStatus(204);
}));
app.use((_req, _res, next) => next(new ApiError(404, 'ROUTE_NOT_FOUND', 'API route not found.')));
app.use(errorHandler);
