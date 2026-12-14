import { z } from 'zod';
import { query, Row, DbContext, transaction } from './db';
import { Entity, entities, routeId, verifyDates } from './schema';
import { ApiError } from './errors';

export const quote = (name: string) => `[${name}]`;
export function keyValues(entity: Entity, parts: string[]): Row {
  if (parts.length !== entity.keys.length) throw new ApiError(400, 'INVALID_KEY', `Expected ${entity.keys.join(', ')} in the URL.`);
  return Object.fromEntries(entity.keys.map((key, i) => [key, routeId.parse(parts[i])]));
}
export const whereKeys = (keys: Row) => Object.keys(keys).map(k => `${quote(k)}=@key_${k}`).join(' AND ');
export const keyParams = (keys: Row) => Object.fromEntries(Object.entries(keys).map(([k, v]) => [`key_${k}`, v]));
const sqlValues = (entity: Entity, data: Row) => Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined).map(([k, v]) => [k, entity.dates?.includes(k) && typeof v === 'string' ? new Date(v + 'T00:00:00.000Z') : v]));

export async function readOne(entity: Entity, keys: Row, context?: DbContext, lock = false) {
  const derived = entity.table === 'PLAYER' ? ', DATEDIFF(YEAR,Birth_Date,GETDATE())-CASE WHEN DATEADD(YEAR,DATEDIFF(YEAR,Birth_Date,GETDATE()),Birth_Date)>CAST(GETDATE() AS DATE) THEN 1 ELSE 0 END AS Age' : entity.table === 'TOURNAMENT' ? ', DATEDIFF(DAY,Start_Date,End_Date) AS Duration_Days' : '';
  const result = await query(`SELECT *${derived} FROM ${quote(entity.table)} ${lock ? 'WITH (UPDLOCK,HOLDLOCK)' : ''} WHERE ${whereKeys(keys)}`, keyParams(keys), context);
  const row = result.recordset[0] as Row | undefined;
  if (!row) throw new ApiError(404, 'RECORD_NOT_FOUND', `${entity.table} record not found.`);
  return row;
}

const pageSchema = z.coerce.number().int().min(1).max(1000000);
const limitSchema = z.coerce.number().int().min(1).max(500);
export async function list(entity: Entity, input: Record<string, unknown>) {
  const page = pageSchema.parse(input.page ?? 1);
  const limit = limitSchema.parse(input.limit ?? 100);
  const allowed = new Set([...Object.keys(entity.schema.shape), ...entity.keys]);
  const params: Row = { offset: (page - 1) * limit, limit };
  const clauses: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    if (['page', 'limit', 'sort', 'order', 'search', 'salaryBand', 'closest'].includes(key)) continue;
    if (!allowed.has(key)) throw new ApiError(400, 'INVALID_FILTER', `Unknown filter ${key}.`);
    if (typeof value !== 'string') throw new ApiError(400, 'INVALID_FILTER', 'Filters must be scalar strings.');
    const field = entity.schema.shape[key] ?? routeId;
    let parsed: unknown = value;
    if (key.endsWith('_ID') || ['Format', 'Placement', 'Score', 'Salary', 'Amount', 'Rating', 'Points_Scored', 'Assists', 'Registration_Fee'].includes(key)) {
      parsed = z.coerce.number().finite().parse(value);
    } else if (key === 'Is_Winner') {
      parsed = z.enum(['true', 'false', '0', '1']).parse(value);
      parsed = parsed === 'true' || parsed === '1';
    }
    params[`f_${key}`] = key.endsWith('_ID') ? routeId.parse(value) : field.parse(parsed);
    if (entity.dates?.includes(key)) params[`f_${key}`] = new Date(String(params[`f_${key}`]) + 'T00:00:00.000Z');
    clauses.push(`e.${quote(key)}=@f_${key}`);
  }
  if (input.search !== undefined) {
    const search = z.string().max(100).parse(input.search);
    const fields = ['Name', 'Title', 'Nickname', 'First_Name', 'Last_Name', 'Full_Name'].filter(k => allowed.has(k));
    if (fields.length) {
      params.search = `%${search.replace(/[\[%_]/g, v => `[${v}]`)}%`;
      clauses.push(`(${fields.map(k => `e.${quote(k)} LIKE @search`).join(' OR ')})`);
    }
  }
  if (input.salaryBand !== undefined) {
    if (entity.table !== 'PLAYER') throw new ApiError(400, 'INVALID_FILTER', 'Salary bands apply to players.');
    const band = z.enum(['High', 'Medium', 'Low']).parse(input.salaryBand);
    clauses.push(band === 'High' ? 'e.Salary>=4500' : band === 'Medium' ? 'e.Salary>=3000 AND e.Salary<4500' : 'e.Salary<3000');
  }
  if (input.closest !== undefined) {
    if (entity.table !== 'MATCHES') throw new ApiError(400, 'INVALID_FILTER', 'Closest applies to matches.');
    if (z.enum(['true', 'false']).parse(input.closest) === 'true') clauses.push('e.Match_ID IN (SELECT Match_ID FROM MATCH_TEAM GROUP BY Match_ID HAVING MAX(Score)-MIN(Score)=1)');
  }
  const sort = z.string().parse(input.sort ?? entity.keys[0]);
  if (!allowed.has(sort)) throw new ApiError(400, 'INVALID_SORT', 'Choose a stored column for sorting.');
  const direction = z.enum(['asc', 'desc']).parse(input.order ?? 'asc').toUpperCase();
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  let projection = 'e.*';
  let joins = '';
  if (entity.table === 'PLAYER') {
    projection += `, tm.Name AS Team_Name, DATEDIFF(YEAR,e.Birth_Date,GETDATE())-CASE WHEN DATEADD(YEAR,DATEDIFF(YEAR,e.Birth_Date,GETDATE()),e.Birth_Date)>CAST(GETDATE() AS DATE) THEN 1 ELSE 0 END AS Age`;
    joins = 'INNER JOIN TEAM tm ON tm.Team_ID=e.Team_ID';
  } else if (entity.table === 'TOURNAMENT') {
    projection += ', g.Title AS Game_Title, DATEDIFF(DAY,e.Start_Date,e.End_Date) AS Duration_Days, (SELECT COUNT(*) FROM MATCHES m WHERE m.Tournament_ID=e.Tournament_ID) AS Matches_Count';
    joins = 'INNER JOIN GAME g ON g.Game_ID=e.Game_ID';
  } else if (entity.table === 'MATCHES') {
    projection += ', t.Name AS Tournament_Name, r.Full_Name AS Referee_Name';
    joins = 'INNER JOIN TOURNAMENT t ON t.Tournament_ID=e.Tournament_ID INNER JOIN REFEREE r ON r.Referee_ID=e.Referee_ID';
  } else if (entity.table === 'REFEREE') {
    projection += ", (SELECT COUNT(*) FROM MATCHES m WHERE m.Referee_ID=e.Referee_ID) AS Matches_Officiated, (SELECT COUNT(*) FROM MATCHES m WHERE m.Referee_ID=e.Referee_ID AND m.Stage='Final') AS Finals_Officiated";
  }
  const orderColumns = [sort, ...entity.keys.filter(k => k !== sort)].map(k => `e.${quote(k)} ${direction}`).join(',');
  const result = await query(`SELECT ${projection} FROM ${quote(entity.table)} e ${joins} ${where} ORDER BY ${orderColumns} OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY; SELECT COUNT(*) AS total FROM ${quote(entity.table)} e ${where};`, params);
  const sets = result.recordsets as import('mssql').IRecordSet<Row>[];
  if (entity.table === 'MATCHES' && sets[0].length) {
    const matchIds = sets[0].map(row => Number(row.Match_ID));
    const teams = await query(`SELECT mt.*, t.Name AS Team_Name FROM MATCH_TEAM mt JOIN TEAM t ON mt.Team_ID=t.Team_ID WHERE mt.Match_ID IN (${matchIds.map((_, i) => `@m${i}`).join(',')})`, Object.fromEntries(matchIds.map((value, i) => [`m${i}`, value])));
    for (const row of sets[0]) row.teams = teams.recordset.filter(t => t.Match_ID === row.Match_ID);
  }
  return { data: sets[0], pagination: { page, limit, total: sets[1][0].total } };
}

export async function insert(entity: Entity, data: Row, context: DbContext) {
  const fields = Object.keys(data).filter(k => data[k] !== undefined);
  const result = await query(`INSERT INTO ${quote(entity.table)} (${fields.map(quote).join(',')}) OUTPUT INSERTED.* VALUES (${fields.map(k => `@${k}`).join(',')})`, sqlValues(entity, data), context);
  return result.recordset[0] as Row;
}

export async function update(entity: Entity, keys: Row, data: Row, context: DbContext) {
  const fields = Object.keys(data).filter(k => data[k] !== undefined);
  if (!fields.length) throw new ApiError(400, 'EMPTY_UPDATE', 'Supply at least one editable field.');
  const result = await query(`UPDATE ${quote(entity.table)} SET ${fields.map(k => `${quote(k)}=@${k}`).join(',')} OUTPUT INSERTED.* WHERE ${whereKeys(keys)}`, { ...sqlValues(entity, data), ...keyParams(keys) }, context);
  if (!result.recordset.length) throw new ApiError(404, 'RECORD_NOT_FOUND', 'Record not found.');
  return result.recordset[0] as Row;
}

export async function assertStatsEligibility(playerId: number, matchId: number, context: DbContext) {
  const result = await query(`SELECT p.Player_ID FROM PLAYER p WITH (UPDLOCK,HOLDLOCK) JOIN MATCH_TEAM mt WITH (UPDLOCK,HOLDLOCK) ON mt.Team_ID=p.Team_ID WHERE p.Player_ID=@playerId AND mt.Match_ID=@matchId`, { playerId, matchId }, context);
  if (!result.recordset.length) throw new ApiError(400, 'PLAYER_NOT_ELIGIBLE', 'Only players on one of the two participating teams can have match statistics.');
}

export async function assertMatchIntegrity(matchId: number, context: DbContext) {
  const result = await query(`SELECT COUNT(*) AS teams, COALESCE(SUM(CAST(Is_Winner AS INT)),0) AS winners FROM MATCH_TEAM WITH (UPDLOCK,HOLDLOCK) WHERE Match_ID=@matchId`, { matchId }, context);
  const row = result.recordset[0];
  if (row.teams !== 2 || row.winners !== 1) throw new ApiError(409, 'MATCH_INTEGRITY', 'Every match must retain exactly two distinct teams and one winner. Use the atomic match result endpoint.');
  const inconsistent = await query(`SELECT 1 FROM MATCH_TEAM a JOIN MATCH_TEAM b ON a.Match_ID=b.Match_ID AND a.Team_ID<>b.Team_ID WHERE a.Match_ID=@matchId AND a.Is_Winner=1 AND a.Score<=b.Score`, { matchId }, context);
  if (inconsistent.recordset.length) throw new ApiError(400, 'WINNER_SCORE_MISMATCH', 'The winner must have the higher score. Use PUT /api/matches/:id/teams to update both scores together.');
}

export async function createRecord(entity: Entity, input: unknown) {
  if (entity.table === 'MATCH_TEAM') throw new ApiError(400, 'ATOMIC_RESULT_REQUIRED', 'Create both team results together with POST /api/matches or PUT /api/matches/:id/teams.');
  const data = entity.schema.parse(input) as Row;
  verifyDates(data);
  return transaction(async tx => {
    if (entity.table === 'PLAYER_STATS') await assertStatsEligibility(Number(data.Player_ID), Number(data.Match_ID), tx);
    return insert(entity, data, tx);
  });
}

export async function updateRecord(entity: Entity, keys: Row, input: unknown, replace = false) {
  const shape = Object.fromEntries(Object.entries(entity.schema.shape).filter(([key]) => !entity.keys.includes(key)));
  const schema = z.object(shape as z.ZodRawShape).strict();
  const data = (replace ? schema : schema.partial()).parse(input) as Row;
  return transaction(async tx => {
    const old = await readOne(entity, keys, tx, true);
    verifyDates({ ...old, ...data });
    if (entity.table === 'PLAYER' && data.Team_ID !== undefined && data.Team_ID !== old.Team_ID) {
      const invalid = await query(`SELECT TOP 1 ps.Match_ID FROM PLAYER_STATS ps WITH (UPDLOCK,HOLDLOCK) WHERE ps.Player_ID=@playerId AND NOT EXISTS (SELECT 1 FROM MATCH_TEAM mt WITH (UPDLOCK,HOLDLOCK) WHERE mt.Match_ID=ps.Match_ID AND mt.Team_ID=@teamId)`, { playerId: keys.Player_ID, teamId: data.Team_ID }, tx);
      if (invalid.recordset.length) throw new ApiError(409, 'ROSTER_HISTORY_CONFLICT', 'Changing this team would invalidate existing player statistics. Resolve those statistics first.');
    }
    if (entity.table === 'PLAYER_STATS') await assertStatsEligibility(Number(keys.Player_ID), Number(keys.Match_ID), tx);
    const updated = await update(entity, keys, data, tx);
    if (entity.table === 'MATCH_TEAM') await assertMatchIntegrity(Number(keys.Match_ID), tx);
    return updated;
  });
}

export async function deleteRecord(entity: Entity, keys: Row) {
  if (entity.table === 'MATCH_TEAM') throw new ApiError(409, 'MATCH_INTEGRITY', 'Remove the complete match or replace both participating teams atomically. A single team cannot be removed.');
  return transaction(async tx => {
    await readOne(entity, keys, tx, true);
    await query(`DELETE FROM ${quote(entity.table)} WHERE ${whereKeys(keys)}`, keyParams(keys), tx);
  });
}

export const metadata = Object.entries(entities).map(([resource, e]) => ({ resource, table: e.table, keys: e.keys, identity: e.identity, fields: Object.keys(e.schema.shape), ...(e.table === 'MATCH_TEAM' ? { writeMode: 'atomic-match-result' } : {}) }));
