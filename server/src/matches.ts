import { z } from 'zod';
import { query, transaction, Row, DbContext } from './db';
import { entities, matchResult, teamsResult } from './schema';
import { insert, readOne, update, assertMatchIntegrity } from './repository';
import { ApiError } from './errors';

async function saveTeams(matchId: number, teams: z.infer<typeof teamsResult>, context: DbContext) {
  const invalidStats = await query(`SELECT TOP 1 ps.Player_ID FROM PLAYER_STATS ps WITH (UPDLOCK,HOLDLOCK) JOIN PLAYER p WITH (UPDLOCK,HOLDLOCK) ON ps.Player_ID=p.Player_ID WHERE ps.Match_ID=@matchId AND p.Team_ID NOT IN (@a,@b)`, { matchId, a: teams[0].Team_ID, b: teams[1].Team_ID }, context);
  if (invalidStats.recordset.length) throw new ApiError(409, 'STATS_TEAM_CONFLICT', 'These teams would invalidate recorded player statistics. Remove the affected statistics first.');
  await query('DELETE FROM MATCH_TEAM WHERE Match_ID=@matchId', { matchId }, context);
  const highest = Math.max(...teams.map(t => t.Score));
  for (const team of teams) await insert(entities['match-teams'], { Match_ID: matchId, ...team, Is_Winner: team.Score === highest }, context);
  await assertMatchIntegrity(matchId, context);
}

export async function saveMatch(input: unknown, matchId?: number): Promise<Row> {
  const { teams, ...data } = matchResult.parse(input);
  return transaction(async tx => {
    if (matchId !== undefined) await readOne(entities.matches, { Match_ID: matchId }, tx, true);
    const match = matchId === undefined ? await insert(entities.matches, data, tx) : await update(entities.matches, { Match_ID: matchId }, data, tx);
    await saveTeams(Number(match.Match_ID), teams, tx);
    return { ...match, teams: teams.map(t => ({ Match_ID: match.Match_ID, ...t, Is_Winner: t.Score === Math.max(...teams.map(v => v.Score)) })) };
  });
}

export async function replaceTeams(matchId: number, input: unknown) {
  const { teams } = z.object({ teams: teamsResult }).strict().parse(input);
  return transaction(async tx => {
    await readOne(entities.matches, { Match_ID: matchId }, tx, true);
    await saveTeams(matchId, teams, tx);
    return (await query('SELECT mt.*, t.Name AS Team_Name FROM MATCH_TEAM mt JOIN TEAM t ON t.Team_ID=mt.Team_ID WHERE mt.Match_ID=@matchId ORDER BY mt.Team_ID', { matchId }, tx)).recordset;
  });
}

export async function deleteMatch(matchId: number) {
  return transaction(async tx => {
    await readOne(entities.matches, { Match_ID: matchId }, tx, true);
    await query('DELETE FROM PLAYER_STATS WHERE Match_ID=@matchId; DELETE FROM MATCH_TEAM WHERE Match_ID=@matchId; DELETE FROM MATCHES WHERE Match_ID=@matchId;', { matchId }, tx);
  });
}

export async function matchDetail(matchId: number) {
  const match = await readOne(entities.matches, { Match_ID: matchId });
  const [teams, players] = await Promise.all([
    query('SELECT mt.*, t.Name AS Team_Name FROM MATCH_TEAM mt JOIN TEAM t ON mt.Team_ID=t.Team_ID WHERE mt.Match_ID=@matchId ORDER BY mt.Team_ID', { matchId }),
    query(`SELECT p.Player_ID,p.Nickname,p.First_Name,p.Last_Name,p.Team_ID,t.Name AS Team_Name,ps.Points_Scored,ps.Assists,ps.Rating,CASE WHEN ps.Player_ID IS NULL THEN CAST(0 AS BIT) ELSE CAST(1 AS BIT) END AS Has_Stats FROM PLAYER p JOIN TEAM t ON t.Team_ID=p.Team_ID JOIN MATCH_TEAM mt ON mt.Team_ID=p.Team_ID AND mt.Match_ID=@matchId LEFT JOIN PLAYER_STATS ps ON ps.Player_ID=p.Player_ID AND ps.Match_ID=@matchId ORDER BY p.Team_ID,p.Nickname`, { matchId })
  ]);
  return { ...match, teams: teams.recordset, players: players.recordset };
}

export async function upsertMatchStats(matchId: number, input: unknown) {
  const statSchema = entities['player-stats'].schema.omit({ Match_ID: true });
  const { stats } = z.object({ stats: z.array(statSchema).min(1).max(100) }).strict().parse(input) as { stats: Row[] };
  if (new Set(stats.map(s => s.Player_ID)).size !== stats.length) throw new ApiError(400, 'DUPLICATE_PLAYER', 'Each player can appear only once in a stats update.');
  return transaction(async tx => {
    await readOne(entities.matches, { Match_ID: matchId }, tx, true);
    const { assertStatsEligibility } = await import('./repository');
    for (const stat of stats) {
      await assertStatsEligibility(Number(stat.Player_ID), matchId, tx);
      const { Player_ID, ...values } = stat;
      const exists = await query('SELECT Player_ID FROM PLAYER_STATS WITH (UPDLOCK,HOLDLOCK) WHERE Player_ID=@playerId AND Match_ID=@matchId', { playerId: Player_ID, matchId }, tx);
      if (exists.recordset.length) await update(entities['player-stats'], { Player_ID, Match_ID: matchId }, values, tx);
      else await insert(entities['player-stats'], { ...stat, Match_ID: matchId }, tx);
    }
    return (await query('SELECT * FROM PLAYER_STATS WHERE Match_ID=@matchId ORDER BY Player_ID', { matchId }, tx)).recordset;
  });
}
