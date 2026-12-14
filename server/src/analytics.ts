import { performance } from 'node:perf_hooks';
import { query } from './db';
import { getAnalyticalQuery } from './queries';
import { entities } from './schema';
import { readOne } from './repository';

export async function runAnalyticalQuery(id: number) {
  const item = getAnalyticalQuery(id);
  const started = performance.now();
  const result = await query(item.sql);
  return { queryId: id, data: result.recordset, columns: Object.keys(result.recordset.columns ?? {}), rowCount: result.recordset.length, executionTimeMs: Math.round((performance.now() - started) * 100) / 100, ...(item.isQualityCheck ? { passed: result.recordset.length === 0 } : {}) };
}

export const financialSql = `SELECT t.Tournament_ID,t.Name AS Tournament,t.Status,
COALESCE(sp.Income,0) AS Sponsorship_Income,COALESCE(pz.Pool,0) AS Prize_Pool,
COALESCE(reg.Approved,0) AS Approved,COALESCE(reg.Pending,0) AS Pending,COALESCE(reg.Rejected,0) AS Rejected,
COALESCE(reg.Approved,0)*t.Registration_Fee AS Fees_From_Approved_Teams,
COALESCE(sp.Income,0)-COALESCE(pz.Pool,0) AS Balance,
COALESCE(sp.Income,0)+COALESCE(reg.Approved,0)*t.Registration_Fee-COALESCE(pz.Pool,0) AS Financial_Balance
FROM TOURNAMENT t
LEFT JOIN (SELECT Tournament_ID,SUM(Amount) AS Income FROM SPONSORSHIP GROUP BY Tournament_ID) sp ON sp.Tournament_ID=t.Tournament_ID
LEFT JOIN (SELECT Tournament_ID,SUM(Amount) AS Pool FROM PRIZE GROUP BY Tournament_ID) pz ON pz.Tournament_ID=t.Tournament_ID
LEFT JOIN (SELECT Tournament_ID,SUM(CASE WHEN Status='Approved' THEN 1 ELSE 0 END) AS Approved,SUM(CASE WHEN Status='Pending' THEN 1 ELSE 0 END) AS Pending,SUM(CASE WHEN Status='Rejected' THEN 1 ELSE 0 END) AS Rejected FROM REGISTRATION GROUP BY Tournament_ID) reg ON reg.Tournament_ID=t.Tournament_ID`;

export async function standings() {
  return (await query(`SELECT t.Team_ID,t.Name AS Team,t.Country,COUNT(mt.Match_ID) AS Matches_Played,COALESCE(SUM(CAST(mt.Is_Winner AS INT)),0) AS Wins,COUNT(mt.Match_ID)-COALESCE(SUM(CAST(mt.Is_Winner AS INT)),0) AS Losses,CAST(COALESCE(100.0*SUM(CAST(mt.Is_Winner AS INT))/NULLIF(COUNT(mt.Match_ID),0),0) AS DECIMAL(5,2)) AS Win_Rate_Percent,COALESCE(SUM(mt.Score),0) AS Total_Score,COALESCE(SUM(CASE WHEN m.Stage='Final' AND mt.Is_Winner=1 THEN 1 ELSE 0 END),0) AS Championships FROM TEAM t LEFT JOIN MATCH_TEAM mt ON mt.Team_ID=t.Team_ID LEFT JOIN MATCHES m ON m.Match_ID=mt.Match_ID GROUP BY t.Team_ID,t.Name,t.Country ORDER BY Wins DESC,Total_Score DESC,t.Name`)).recordset;
}

export async function quality() {
  const [q26, q27, missing] = await Promise.all([
    runAnalyticalQuery(26), runAnalyticalQuery(27),
    query('SELECT m.Match_ID FROM MATCHES m LEFT JOIN MATCH_TEAM mt ON mt.Match_ID=m.Match_ID WHERE mt.Match_ID IS NULL')
  ]);
  // The exact reference Query 26 cannot detect matches having no MATCH_TEAM rows.
  return { checks: [q26, q27], matchesWithoutTeams: missing.recordset, passed: q26.passed && q27.passed && missing.recordset.length === 0 };
}

export async function dashboard() {
  const [counts, finance, status, teams, champions, topPlayers, checks, noMatches] = await Promise.all([
    runAnalyticalQuery(1), query(financialSql + ' ORDER BY t.Tournament_ID'),
    query('SELECT Status,COUNT(*) AS Count FROM TOURNAMENT GROUP BY Status'),
    standings(), runAnalyticalQuery(16), runAnalyticalQuery(9), quality(), runAnalyticalQuery(21)
  ]);
  const rowCounts = Object.fromEntries(counts.data.map(r => [r.Table_Name, r.Row_Count]));
  const sum = (field: string) => finance.recordset.reduce((total, row) => total + Number(row[field]), 0);
  return { snapshotDate: '2026-12-19', generatedAt: new Date().toISOString(), kpis: { tournaments: rowCounts.TOURNAMENT, teams: rowCounts.TEAM, players: rowCounts.PLAYER, matches: rowCounts.MATCHES, sponsorshipIncome: sum('Sponsorship_Income'), prizePools: sum('Prize_Pool'), netSurplus: sum('Balance'), registrationFees: sum('Fees_From_Approved_Teams'), financialBalance: sum('Financial_Balance') }, statusOverview: status.recordset, finances: finance.recordset, standings: teams, champions: champions.data, topPlayers: topPlayers.data, quality: checks, tournamentsWithoutMatches: noMatches.data };
}

export async function tournamentDetail(tournamentId: number) {
  const tournament = await readOne(entities.tournaments, { Tournament_ID: tournamentId });
  const params = { tournamentId };
  const [registrations, sponsors, prizes, schedule, financials, champions] = await Promise.all([
    query('SELECT r.*,t.Name AS Team_Name,t.Country FROM REGISTRATION r JOIN TEAM t ON t.Team_ID=r.Team_ID WHERE r.Tournament_ID=@tournamentId ORDER BY t.Name', params),
    query('SELECT s.*,sp.Name AS Sponsor_Name,sp.Sponsor_Type,sp.Industry FROM SPONSORSHIP s JOIN SPONSOR sp ON sp.Sponsor_ID=s.Sponsor_ID WHERE s.Tournament_ID=@tournamentId ORDER BY s.Amount DESC', params),
    query('SELECT * FROM PRIZE WHERE Tournament_ID=@tournamentId ORDER BY Placement', params),
    query('SELECT m.*,r.Full_Name AS Referee_Name,mt.Team_ID,t.Name AS Team_Name,mt.Score,mt.Is_Winner FROM MATCHES m JOIN REFEREE r ON r.Referee_ID=m.Referee_ID LEFT JOIN MATCH_TEAM mt ON mt.Match_ID=m.Match_ID LEFT JOIN TEAM t ON t.Team_ID=mt.Team_ID WHERE m.Tournament_ID=@tournamentId ORDER BY m.Match_Date,m.Match_ID,mt.Team_ID', params),
    query(financialSql + ' WHERE t.Tournament_ID=@tournamentId', params),
    query("SELECT t.Team_ID,t.Name AS Champion,m.Match_ID FROM MATCHES m JOIN MATCH_TEAM mt ON mt.Match_ID=m.Match_ID AND mt.Is_Winner=1 JOIN TEAM t ON t.Team_ID=mt.Team_ID WHERE m.Tournament_ID=@tournamentId AND m.Stage='Final' ORDER BY m.Match_Date DESC,m.Match_ID DESC", params)
  ]);
  const breakdown = ['Gold', 'Silver', 'Bronze'].map(type => ({ type, amount: sponsors.recordset.filter(s => s.Sponsor_Type === type).reduce((sum, row) => sum + Number(row.Amount), 0) }));
  return { ...tournament, Duration_Days: Math.round((new Date(String(tournament.End_Date)).valueOf() - new Date(String(tournament.Start_Date)).valueOf()) / 86400000), registrations: registrations.recordset, sponsorships: sponsors.recordset, sponsorBreakdown: breakdown, prizes: prizes.recordset, schedule: schedule.recordset, financials: financials.recordset[0], champions: champions.recordset };
}
