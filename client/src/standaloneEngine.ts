import { changed } from './demoEvents';
import seedSnapshot from './seedSnapshot.json';
import catalog from './queryCatalog.json';
import type { AnalyticalQuery, QueryResult, Row } from './api';

type Store = Record<string, Row[]>;
type Collection = { data: Row[]; pagination: { page: number; limit: number; total: number } };
function clone<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
const STORAGE_KEY = 'arena-ops-demo-db-v1';
const DATABASE = 'EsportsTournamentDB_Reviewed';
const seed = seedSnapshot as Store;
const queryCatalog = catalog as { sections: { id: number; title: string }[]; data: AnalyticalQuery[] };
const tableFor: Record<string, string> = { games: 'GAME', teams: 'TEAM', referees: 'REFEREE', sponsors: 'SPONSOR', players: 'PLAYER', tournaments: 'TOURNAMENT', matches: 'MATCHES', prizes: 'PRIZE', registrations: 'REGISTRATION', 'match-teams': 'MATCH_TEAM', 'player-stats': 'PLAYER_STATS', sponsorships: 'SPONSORSHIP' };
const keyFor: Record<string, string[]> = { games: ['Game_ID'], teams: ['Team_ID'], referees: ['Referee_ID'], sponsors: ['Sponsor_ID'], players: ['Player_ID'], tournaments: ['Tournament_ID'], matches: ['Match_ID'], prizes: ['Tournament_ID', 'Placement'], registrations: ['Team_ID', 'Tournament_ID'], 'match-teams': ['Match_ID', 'Team_ID'], 'player-stats': ['Player_ID', 'Match_ID'], sponsorships: ['Sponsor_ID', 'Tournament_ID'] };
const identityFor: Record<string, string> = { games: 'Game_ID', teams: 'Team_ID', referees: 'Referee_ID', sponsors: 'Sponsor_ID', players: 'Player_ID', tournaments: 'Tournament_ID', matches: 'Match_ID' };
const stages = ['Group Stage', 'Quarter Final', 'Semi Final', 'Final'];
let data: Store = clone(seed);
let initialized = false;
let writing: Promise<void> = Promise.resolve();
export { subscribeDemo, demoRevision } from './demoEvents';
export function resetDemoData() { data = clone(seed); initialized = true; persist(); changed(); return health(); }
export function demoRowCounts() { return Object.fromEntries(Object.entries(data).map(([table, rows]) => [table, rows.length])); }
export function demoTotalRows() { return Object.values(data).reduce((sum, rows) => sum + rows.length, 0); }

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), data })); }
  catch (error) { console.warn('Demo database could not be persisted in localStorage.', error); }
}
function validSnapshot(value: unknown): value is Store {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return Object.keys(seed).every(table => Array.isArray(candidate[table])) && Object.keys(seed).length === Object.keys(candidate).length;
}
export async function initializeDemo() {
  if (initialized || typeof window === 'undefined') { initialized = true; return; }
  initialized = true;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as { version?: number; data?: unknown };
      if (parsed.version === 1 && validSnapshot(parsed.data)) data = parsed.data;
      else persist();
    }
  } catch { data = clone(seed); persist(); }
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try { const parsed = JSON.parse(event.newValue) as { data?: unknown }; if (validSnapshot(parsed.data)) { data = parsed.data; changed(); } } catch { /* Ignore an incomplete cross-tab write. */ }
  });
}

function persistMutation() {
  writing = writing.then(() => { persist(); changed(); }).catch(error => console.warn('Demo database persistence failed.', error));
}
function nowDate() { return new Date().toISOString().slice(0, 10); }
function dateAge(birth: string, on = nowDate()) {
  const b = new Date(`${birth.slice(0, 10)}T00:00:00Z`), today = new Date(`${on.slice(0, 10)}T00:00:00Z`);
  let age = today.getUTCFullYear() - b.getUTCFullYear();
  if (today.getUTCMonth() < b.getUTCMonth() || today.getUTCMonth() === b.getUTCMonth() && today.getUTCDate() < b.getUTCDate()) age--;
  return age;
}
function iso(value: unknown) { const s = String(value ?? '').slice(0, 10); return `${s}T00:00:00.000Z`; }
function duration(start: unknown, end: unknown) { return Math.round((new Date(iso(end)).getTime() - new Date(iso(start)).getTime()) / 86400000); }
function sqlDate(value: unknown) { return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) ? iso(value) : value; }
function outputRow(row: Row) {
  const out = { ...row };
  for (const key of Object.keys(out)) if (key.endsWith('_Date') && out[key] != null) out[key] = sqlDate(out[key]);
  return out;
}
function rows(table: string) { return data[table] ?? []; }
function find(table: string, keys: Row) { return rows(table).find(row => Object.entries(keys).every(([k, v]) => Number(row[k]) === Number(v))); }
function requireRow(table: string, keys: Row) { const row = find(table, keys); if (!row) throw new Error(`${table} record not found.`); return row; }
function idSequence(resource: string) { const key = identityFor[resource]; return Math.max(0, ...rows(tableFor[resource]).map(r => Number(r[key]))) + 1; }
function fail(message: string): never { throw new Error(message); }
function fk(table: string, key: string, value: unknown) { if (!rows(table).some(r => Number(r[key]) === Number(value))) fail(`Referenced ${table} record (${String(value)}) does not exist.`); }
function unique(table: string, key: string, value: unknown, except?: Row) { if (rows(table).some(r => r !== except && String(r[key]).toLowerCase() === String(value).toLowerCase())) fail(`${key} must be unique.`); }
function validDate(value: unknown, field: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value || value < '0001-01-01') fail(`${field} must be a real date in YYYY-MM-DD format.`);
}
function validate(resource: string, row: Row, replacing?: Row) {
  const textFields: Record<string, [string, number][]> = { games: [['Title', 100], ['Genre', 50], ['Publisher', 100]], teams: [['Name', 100], ['Country', 50]], referees: [['Full_Name', 100], ['Country', 50]], sponsors: [['Name', 100], ['Industry', 100]], players: [['First_Name', 50], ['Last_Name', 50], ['Nickname', 50], ['Email', 100]], tournaments: [['Name', 100], ['Location', 100]] };
  for (const [field, max] of textFields[resource] ?? []) if (typeof row[field] !== 'string' || !(row[field] as string).trim() || (row[field] as string).trim().length > max) fail(`${field} is required and must be at most ${max} characters.`);
  if (resource === 'games') for (const f of ['Title', 'Genre', 'Publisher']) row[f] = String(row[f]).trim();
  if (resource === 'teams') {
    row.Name = String(row.Name).trim(); row.Country = String(row.Country).trim(); validDate(row.Founded_Date, 'Founded_Date'); unique('TEAM', 'Name', row.Name, replacing);
  }
  if (resource === 'referees' && !['Local', 'National', 'International'].includes(String(row.License_Level))) fail('License_Level must be Local, National, or International.');
  if (resource === 'sponsors' && !['Gold', 'Silver', 'Bronze'].includes(String(row.Sponsor_Type))) fail('Sponsor_Type must be Gold, Silver, or Bronze.');
  if (resource === 'players') {
    for (const f of ['First_Name', 'Last_Name', 'Nickname', 'Email']) row[f] = String(row[f]).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.Email))) fail('Enter a valid email address.');
    unique('PLAYER', 'Email', row.Email, replacing); validDate(row.Birth_Date, 'Birth_Date');
    if (String(row.Birth_Date) > nowDate()) fail('Birth date cannot be in the future.');
    if (!Number.isFinite(Number(row.Salary)) || Number(row.Salary) <= 0 || Number(row.Salary) > 99999999.99 || Math.round(Number(row.Salary) * 100) !== Number(row.Salary) * 100) fail('Salary must be greater than zero with at most two decimal places.');
    fk('TEAM', 'Team_ID', row.Team_ID); row.Salary = Number(row.Salary); row.Team_ID = Number(row.Team_ID);
  }
  if (resource === 'tournaments') {
    validDate(row.Start_Date, 'Start_Date'); validDate(row.End_Date, 'End_Date');
    if (String(row.End_Date) < String(row.Start_Date)) fail('End_Date must be on or after Start_Date.');
    if (!Number.isFinite(Number(row.Registration_Fee)) || Number(row.Registration_Fee) < 0 || Number(row.Registration_Fee) > 99999999.99) fail('Registration_Fee must be zero or greater.');
    if (!['Upcoming', 'Ongoing', 'Finished'].includes(String(row.Status))) fail('Status must be Upcoming, Ongoing, or Finished.');
    fk('GAME', 'Game_ID', row.Game_ID); row.Registration_Fee = Number(row.Registration_Fee); row.Game_ID = Number(row.Game_ID);
  }
  if (resource === 'matches') {
    validDate(row.Match_Date, 'Match_Date');
    if (!stages.includes(String(row.Stage))) fail('Stage must be a supported tournament stage.');
    if (![1, 3, 5].includes(Number(row.Format))) fail('Format must be 1, 3, or 5.');
    fk('TOURNAMENT', 'Tournament_ID', row.Tournament_ID); fk('REFEREE', 'Referee_ID', row.Referee_ID);
  }
  if (resource === 'prizes') {
    fk('TOURNAMENT', 'Tournament_ID', row.Tournament_ID);
    if (![1, 2, 3].includes(Number(row.Placement))) fail('Placement must be 1, 2, or 3.');
    if (!Number.isFinite(Number(row.Amount)) || Number(row.Amount) <= 0) fail('Prize amount must be greater than zero.');
  }
  if (resource === 'registrations') {
    fk('TEAM', 'Team_ID', row.Team_ID); fk('TOURNAMENT', 'Tournament_ID', row.Tournament_ID);
    if (!['Approved', 'Pending', 'Rejected'].includes(String(row.Status))) fail('Registration Status must be Approved, Pending, or Rejected.');
    if (row.Registration_Date !== undefined) validDate(row.Registration_Date, 'Registration_Date');
  }
  if (resource === 'sponsorships') {
    fk('SPONSOR', 'Sponsor_ID', row.Sponsor_ID); fk('TOURNAMENT', 'Tournament_ID', row.Tournament_ID);
    if (!Number.isFinite(Number(row.Amount)) || Number(row.Amount) <= 0) fail('Sponsorship amount must be greater than zero.');
  }
  if (resource === 'player-stats') {
    const points = Number(row.Points_Scored), assists = Number(row.Assists), rating = Number(row.Rating);
    if (!Number.isInteger(points) || points < 0 || !Number.isInteger(assists) || assists < 0 || !Number.isFinite(rating) || rating < 0 || rating > 10 || Math.round(rating * 100) !== rating * 100) fail('Points and assists must be nonnegative integers; rating must be between 0 and 10.');
    fk('PLAYER', 'Player_ID', row.Player_ID); fk('MATCHES', 'Match_ID', row.Match_ID);
    eligible(Number(row.Player_ID), Number(row.Match_ID)); row.Points_Scored = points; row.Assists = assists; row.Rating = rating;
  }
}
function eligible(playerId: number, matchId: number) {
  const player = rows('PLAYER').find(r => Number(r.Player_ID) === playerId);
  if (!player || !rows('MATCH_TEAM').some(mt => Number(mt.Match_ID) === matchId && Number(mt.Team_ID) === Number(player.Team_ID))) fail('Only players on one of the two participating teams can have match statistics.');
}

function queryRun(id: number): QueryResult {
  const started = performance.now(); const q = queryCatalog.data.find(x => x.id === id); if (!q) fail('Select a query numbered 1 through 27.');
  const games = rows('GAME'), teams = rows('TEAM'), players = rows('PLAYER'), tournaments = rows('TOURNAMENT'), matches = rows('MATCHES'), mt = rows('MATCH_TEAM'), regs = rows('REGISTRATION'), prizes = rows('PRIZE'), sponsors = rows('SPONSOR'), sponsorhips = rows('SPONSORSHIP'), stats = rows('PLAYER_STATS'), referees = rows('REFEREE');
  const team = (id: unknown) => teams.find(r => Number(r.Team_ID) === Number(id)); const player = (id: unknown) => players.find(r => Number(r.Player_ID) === Number(id)); const match = (id: unknown) => matches.find(r => Number(r.Match_ID) === Number(id)); const tour = (id: unknown) => tournaments.find(r => Number(r.Tournament_ID) === Number(id)); const sponsor = (id: unknown) => sponsors.find(r => Number(r.Sponsor_ID) === Number(id));
  const qResult = (records: Row[], columns: string[], passed?: boolean): QueryResult => ({ queryId: id, data: records, columns, rowCount: records.length, executionTimeMs: Math.round((performance.now() - started) * 100) / 100, ...(q.isQualityCheck ? { passed: passed ?? records.length === 0 } : {}) });
  let out: Row[] = []; let cols: string[] = [];
  switch (id) {
    case 1: {
      const names = ['GAME', 'TEAM', 'REFEREE', 'SPONSOR', 'PLAYER', 'TOURNAMENT', 'MATCHES', 'PRIZE', 'REGISTRATION', 'MATCH_TEAM', 'PLAYER_STATS', 'SPONSORSHIP'];
      out = names.map(Table_Name => ({ Table_Name, Row_Count: rows(Table_Name).length })); cols = ['Table_Name', 'Row_Count']; break;
    }
    case 2: {
      out = tournaments.map(t => { const game = games.find(x => x.Game_ID === t.Game_ID)!; return { Tournament_ID: t.Tournament_ID, Tournament: t.Name, Game: game.Title, Location: t.Location, Status: t.Status, Start_Date: sqlDate(t.Start_Date), End_Date: sqlDate(t.End_Date), Duration_Days: duration(t.Start_Date, t.End_Date), Registration_Fee: t.Registration_Fee }; }).sort((a,b) => String(a.Start_Date).localeCompare(String(b.Start_Date)));
      cols = ['Tournament_ID','Tournament','Game','Location','Status','Start_Date','End_Date','Duration_Days','Registration_Fee']; break;
    }
    case 3: {
      out = [...new Set(matches.map(m => String(m.Stage)))].map(Stage => { const ms=matches.filter(m=>m.Stage===Stage).sort((a,b)=>String(a.Match_Date).localeCompare(String(b.Match_Date))); return { Stage, Matches_Count:ms.length, First_Match:sqlDate(ms[0].Match_Date), Last_Match:sqlDate(ms[ms.length-1].Match_Date) }; }).sort((a,b)=>stages.indexOf(String(a.Stage))-stages.indexOf(String(b.Stage)));
      cols=['Stage','Matches_Count','First_Match','Last_Match']; break;
    }
    case 4: {
      const uniqueRows=new Map<string,Row>(); for(const m of matches) uniqueRows.set(`${m.Stage}:${m.Format}`,{Stage:m.Stage,Format:m.Format}); out=[...uniqueRows.values()].sort((a,b)=>String(a.Stage).localeCompare(String(b.Stage))||Number(a.Format)-Number(b.Format)); cols=['Stage','Format']; break;
    }
    case 5: {
      out=matches.filter(m=>(Number(m.Format)===5||m.Stage==='Final')&&String(m.Match_Date)>='2026-11-01'&&String(m.Match_Date)<='2026-11-30').map(m=>({Match_ID:m.Match_ID,Match_Date:sqlDate(m.Match_Date),Stage:m.Stage,Format:m.Format,Tournament:tour(m.Tournament_ID)?.Name})).sort((a,b)=>String(a.Match_Date).localeCompare(String(b.Match_Date)));
      cols=['Match_ID','Match_Date','Stage','Format','Tournament']; break;
    }
    case 6: {
      out=tournaments.filter(t=>(String(t.Name).includes('Cup')||String(t.Name).includes('Championship'))&&['Egypt','UAE'].includes(String(t.Location))).map(t=>({Tournament_ID:t.Tournament_ID,Name:t.Name,Location:t.Location,Status:t.Status,Registration_Fee:t.Registration_Fee})); cols=['Tournament_ID','Name','Location','Status','Registration_Fee']; break;
    }
    case 7: {
      out=[...players].sort((a,b)=>String(b.Birth_Date).localeCompare(String(a.Birth_Date))).slice(0,5).map(p=>({Nickname:p.Nickname,Full_Name:`${p.First_Name} ${p.Last_Name}`,Birth_Date:sqlDate(p.Birth_Date),Age:dateAge(String(p.Birth_Date)),Salary:p.Salary})); cols=['Nickname','Full_Name','Birth_Date','Age','Salary']; break;
    }
    case 8: {
      const bands=[{Salary_Band:'High (4500+)',fn:(n:number)=>n>=4500},{Salary_Band:'Medium (3000-4499)',fn:(n:number)=>n>=3000&&n<4500},{Salary_Band:'Low (below 3000)',fn:(n:number)=>n<3000}];
      out=bands.map(b=>{const ps=players.filter(p=>b.fn(Number(p.Salary)));return{Salary_Band:b.Salary_Band,Players_Count:ps.length,Avg_Salary:average(ps.map(p=>Number(p.Salary)),2)};}).filter(r=>r.Players_Count>0).sort((a,b)=>Number(b.Avg_Salary)-Number(a.Avg_Salary)); cols=['Salary_Band','Players_Count','Avg_Salary']; break;
    }
    case 9: {
      out=players.map(p=>{const ss=stats.filter(x=>x.Player_ID===p.Player_ID);return{p,ss};}).filter(x=>x.ss.length).map(({p,ss})=>({Nickname:p.Nickname,Team:team(p.Team_ID)?.Name,Matches_Played:ss.length,Avg_Rating:average(ss.map(x=>Number(x.Rating)),2),Total_Points:ss.reduce((a,x)=>a+Number(x.Points_Scored),0),Total_Assists:ss.reduce((a,x)=>a+Number(x.Assists),0)})).sort((a,b)=>Number(b.Avg_Rating)-Number(a.Avg_Rating)||Number(b.Total_Points)-Number(a.Total_Points)).slice(0,5); cols=['Nickname','Team','Matches_Played','Avg_Rating','Total_Points','Total_Assists']; break;
    }
    case 10: {
      const max=Math.max(...stats.map(x=>Number(x.Rating))); out=stats.filter(s=>Number(s.Rating)===max).map(s=>({Nickname:player(s.Player_ID)?.Nickname,Team:team(player(s.Player_ID)?.Team_ID)?.Name,Match_ID:s.Match_ID,Points_Scored:s.Points_Scored,Assists:s.Assists,Rating:s.Rating})); cols=['Nickname','Team','Match_ID','Points_Scored','Assists','Rating']; break;
    }
    case 11: {
      out=teams.flatMap(t=>{const ps=players.filter(p=>p.Team_ID===t.Team_ID), max=Math.max(...ps.map(p=>Number(p.Salary)));return ps.filter(p=>Number(p.Salary)===max).map(p=>({Team:t.Name,Nickname:p.Nickname,Salary:p.Salary}));}).sort((a,b)=>Number(b.Salary)-Number(a.Salary)); cols=['Team','Nickname','Salary']; break;
    }
    case 12: {
      const champs=new Set(mt.filter(x=>x.Is_Winner&&match(x.Match_ID)?.Stage==='Final').map(x=>Number(x.Team_ID)));
      out=players.filter(p=>!champs.has(Number(p.Team_ID))).map(p=>({Player_ID:p.Player_ID,Nickname:p.Nickname,Team:team(p.Team_ID)?.Name,Salary:p.Salary})).sort((a,b)=>String(a.Team).localeCompare(String(b.Team))||String(a.Nickname).localeCompare(String(b.Nickname))); cols=['Player_ID','Nickname','Team','Salary']; break;
    }
    case 13: {
      out=teams.map(t=>{const ps=players.filter(p=>p.Team_ID===t.Team_ID);return{Team:t.Name,Players_Count:ps.length,Total_Payroll:ps.reduce((s,p)=>s+Number(p.Salary),0),Avg_Salary:average(ps.map(p=>Number(p.Salary)),2)};}).filter(x=>Number(x.Total_Payroll)>10000).sort((a,b)=>Number(b.Total_Payroll)-Number(a.Total_Payroll)); cols=['Team','Players_Count','Total_Payroll','Avg_Salary']; break;
    }
    case 14: { out=standings(); cols=['Team','Matches_Played','Wins','Losses','Win_Rate_Percent','Total_Score']; break; }
    case 15: {
      out=teams.map(t=>({Team:t.Name,Country:t.Country,Tournaments_Registered:regs.filter(r=>r.Team_ID===t.Team_ID&&r.Status==='Approved').length})).filter(x=>Number(x.Tournaments_Registered)>=3).sort((a,b)=>Number(b.Tournaments_Registered)-Number(a.Tournaments_Registered)||String(a.Team).localeCompare(String(b.Team))); cols=['Team','Country','Tournaments_Registered']; break;
    }
    case 16: {
      out=matches.filter(m=>m.Stage==='Final').flatMap(m=>mt.filter(x=>x.Match_ID===m.Match_ID&&x.Is_Winner).map(x=>({Tournament:tour(m.Tournament_ID)?.Name,Game:games.find(g=>g.Game_ID===tour(m.Tournament_ID)?.Game_ID)?.Title,Champion:team(x.Team_ID)?.Name,First_Place_Prize:prizes.find(p=>p.Tournament_ID===m.Tournament_ID&&p.Placement===1)?.Amount}))); cols=['Tournament','Game','Champion','First_Place_Prize']; break;
    }
    case 17: {
      out=matches.flatMap(m=>{const scores=mt.filter(x=>x.Match_ID===m.Match_ID).map(x=>Number(x.Score)); if(scores.length<2||Math.max(...scores)-Math.min(...scores)!==1)return[]; return[{Match_ID:m.Match_ID,Match_Date:sqlDate(m.Match_Date),Stage:m.Stage,Tournament:tour(m.Tournament_ID)?.Name,Winner_Score:Math.max(...scores),Loser_Score:Math.min(...scores)}];}).sort((a,b)=>String(a.Match_Date).localeCompare(String(b.Match_Date))); cols=['Match_ID','Match_Date','Stage','Tournament','Winner_Score','Loser_Score']; break;
    }
    case 18: {
      const champs=new Set(mt.filter(x=>x.Is_Winner&&match(x.Match_ID)?.Stage==='Final').map(x=>Number(x.Team_ID)));
      out=players.filter(p=>champs.has(Number(p.Team_ID))).map(p=>({Nickname:p.Nickname,Team:team(p.Team_ID)?.Name,Salary:p.Salary})).sort((a,b)=>String(a.Team).localeCompare(String(b.Team))||Number(b.Salary)-Number(a.Salary)); cols=['Nickname','Team','Salary']; break;
    }
    case 19: {
      out=[...new Set(matches.map(m=>String(m.Stage)))].map(Stage=>{const ss=matches.filter(m=>m.Stage===Stage).flatMap(m=>stats.filter(s=>s.Match_ID===m.Match_ID));return{Stage,Stat_Records:ss.length,Avg_Rating:average(ss.map(s=>Number(s.Rating)),2),Avg_Points:average(ss.map(s=>Number(s.Points_Scored)),2),Avg_Assists:average(ss.map(s=>Number(s.Assists)),2)};}).sort((a,b)=>Number(b.Avg_Rating)-Number(a.Avg_Rating)); cols=['Stage','Stat_Records','Avg_Rating','Avg_Points','Avg_Assists']; break;
    }
    case 20: {
      out=referees.map(r=>{const ms=matches.filter(m=>m.Referee_ID===r.Referee_ID);return{Referee:r.Full_Name,License_Level:r.License_Level,Matches_Officiated:ms.length,Finals_Officiated:ms.filter(m=>m.Stage==='Final').length};}).sort((a,b)=>Number(b.Matches_Officiated)-Number(a.Matches_Officiated)||Number(b.Finals_Officiated)-Number(a.Finals_Officiated)); cols=['Referee','License_Level','Matches_Officiated','Finals_Officiated']; break;
    }
    case 21: {
      out=tournaments.filter(t=>!matches.some(m=>m.Tournament_ID===t.Tournament_ID)).map(t=>({Tournament_ID:t.Tournament_ID,Name:t.Name,Status:t.Status,Start_Date:sqlDate(t.Start_Date)})); cols=['Tournament_ID','Name','Status','Start_Date']; break;
    }
    case 22: {
      out=tournaments.map(t=>{const rs=regs.filter(r=>r.Tournament_ID===t.Tournament_ID);return{Tournament:t.Name,Approved:rs.filter(r=>r.Status==='Approved').length,Pending:rs.filter(r=>r.Status==='Pending').length,Rejected:rs.filter(r=>r.Status==='Rejected').length,Fees_From_Approved_Teams:rs.filter(r=>r.Status==='Approved').length*Number(t.Registration_Fee)};}); cols=['Tournament','Approved','Pending','Rejected','Fees_From_Approved_Teams']; break;
    }
    case 23: {
      out=sponsors.map(s=>{const ss=sponsorhips.filter(x=>x.Sponsor_ID===s.Sponsor_ID);return{Sponsor:s.Name,Sponsor_Type:s.Sponsor_Type,Tournaments_Sponsored:ss.length,Total_Contribution:ss.reduce((a,x)=>a+Number(x.Amount),0)};}).filter(x=>Number(x.Tournaments_Sponsored)>0).sort((a,b)=>Number(b.Total_Contribution)-Number(a.Total_Contribution)).slice(0,3); cols=['Sponsor','Sponsor_Type','Tournaments_Sponsored','Total_Contribution']; break;
    }
    case 24: { out=financeRows(); cols=['Tournament','Sponsorship_Income','Prize_Pool','Balance']; break; }
    case 25: {
      const pools=tournaments.map(t=>({Tournament:t.Name,Prize_Pool:prizes.filter(p=>p.Tournament_ID===t.Tournament_ID).reduce((s,p)=>s+Number(p.Amount),0)})).filter(x=>x.Prize_Pool>0), avg=average(pools.map(p=>p.Prize_Pool),2);
      out=pools.filter(p=>p.Prize_Pool>avg).sort((a,b)=>b.Prize_Pool-a.Prize_Pool); cols=['Tournament','Prize_Pool']; break;
    }
    case 26: {
      out=[...new Set(mt.map(x=>Number(x.Match_ID)))].map(mid=>{const rowsFor=mt.filter(x=>Number(x.Match_ID)===mid);return{Match_ID:mid,Teams_Count:rowsFor.length,Winners_Count:rowsFor.filter(x=>x.Is_Winner).length};}).filter(x=>x.Teams_Count!==2||x.Winners_Count!==1); cols=['Match_ID','Teams_Count','Winners_Count']; break;
    }
    case 27: {
      out=stats.filter(s=>{const p=player(s.Player_ID);return !mt.some(x=>x.Match_ID===s.Match_ID&&x.Team_ID===p?.Team_ID);}).map(s=>({Player_ID:s.Player_ID,Match_ID:s.Match_ID})); cols=['Player_ID','Match_ID']; break;
    }
  }
  return qResult(out,cols);
}

function average(values: number[], digits = 2) { return values.length ? Number((values.reduce((sum,v)=>sum+v,0)/values.length).toFixed(digits)) : 0; }
function standings(): Row[] {
  const teams=rows('TEAM'), matches=rows('MATCHES'), mt=rows('MATCH_TEAM');
  return teams.map(team=>{const played=mt.filter(x=>x.Team_ID===team.Team_ID), wins=played.filter(x=>x.Is_Winner).length;return{Team_ID:team.Team_ID,Team:team.Name,Country:team.Country,Matches_Played:played.length,Wins:wins,Losses:played.length-wins,Win_Rate_Percent:played.length?Number((100*wins/played.length).toFixed(2)):0,Total_Score:played.reduce((s,x)=>s+Number(x.Score),0),Championships:played.filter(x=>x.Is_Winner&&matches.find(m=>m.Match_ID===x.Match_ID)?.Stage==='Final').length};}).sort((a,b)=>Number(b.Wins)-Number(a.Wins)||Number(b.Total_Score)-Number(a.Total_Score)||String(a.Team).localeCompare(String(b.Team)));
}
function financeRows() {
  return rows('TOURNAMENT').map(t=>{const sponsorship=rows('SPONSORSHIP').filter(s=>s.Tournament_ID===t.Tournament_ID).reduce((sum,s)=>sum+Number(s.Amount),0), prize=rows('PRIZE').filter(p=>p.Tournament_ID===t.Tournament_ID).reduce((sum,p)=>sum+Number(p.Amount),0), approved=rows('REGISTRATION').filter(r=>r.Tournament_ID===t.Tournament_ID&&r.Status==='Approved').length, pending=rows('REGISTRATION').filter(r=>r.Tournament_ID===t.Tournament_ID&&r.Status==='Pending').length, rejected=rows('REGISTRATION').filter(r=>r.Tournament_ID===t.Tournament_ID&&r.Status==='Rejected').length, fees=approved*Number(t.Registration_Fee);return{Tournament_ID:t.Tournament_ID,Tournament:t.Name,Status:t.Status,Sponsorship_Income:sponsorship,Prize_Pool:prize,Approved:approved,Pending:pending,Rejected:rejected,Fees_From_Approved_Teams:fees,Balance:sponsorship-prize,Financial_Balance:sponsorship+fees-prize};});
}
function quality() { const q26=queryRun(26), q27=queryRun(27), noTeams=rows('MATCHES').filter(m=>!rows('MATCH_TEAM').some(x=>x.Match_ID===m.Match_ID)).map(m=>({Match_ID:m.Match_ID}));return{checks:[q26,q27],matchesWithoutTeams:noTeams,passed:q26.rowCount===0&&q27.rowCount===0&&noTeams.length===0}; }
function dashboard() {
  const counts=Object.entries(data).map(([Table_Name,rs])=>({Table_Name,Row_Count:rs.length})), finance=financeRows(), champs=queryRun(16).data, top=queryRun(9).data, qualityResults=quality(), status=['Finished','Ongoing','Upcoming'].map(s=>({Status:s,Count:rows('TOURNAMENT').filter(t=>t.Status===s).length}));
  const sum=(field:string)=>finance.reduce((total,r)=>total+Number((r as Row)[field]??0),0), rowCount=(name:string)=>counts.find(r=>r.Table_Name===name)?.Row_Count??0;
  return {snapshotDate:'2026-12-19',generatedAt:new Date().toISOString(),kpis:{tournaments:rowCount('TOURNAMENT'),teams:rowCount('TEAM'),players:rowCount('PLAYER'),matches:rowCount('MATCHES'),sponsorshipIncome:sum('Sponsorship_Income'),prizePools:sum('Prize_Pool'),netSurplus:sum('Balance'),registrationFees:sum('Fees_From_Approved_Teams'),financialBalance:sum('Financial_Balance')},statusOverview:status,finances:finance,standings:standings(),champions:champs,topPlayers:top,quality:qualityResults,tournamentsWithoutMatches:queryRun(21).data};
}
function tournamentDetail(tournamentId:number) {
  const t=requireRow('TOURNAMENT',{Tournament_ID:tournamentId}), game=rows('GAME').find(g=>g.Game_ID===t.Game_ID);
  const registrations=rows('REGISTRATION').filter(r=>r.Tournament_ID===tournamentId).map(r=>({...r,Team_Name:rows('TEAM').find(x=>x.Team_ID===r.Team_ID)?.Name,Country:rows('TEAM').find(x=>x.Team_ID===r.Team_ID)?.Country})).sort((a,b)=>String(a.Team_Name).localeCompare(String(b.Team_Name)));
  const sponsorships:Row[]=rows('SPONSORSHIP').filter(s=>s.Tournament_ID===tournamentId).map(s=>{const sponsor=rows('SPONSOR').find(x=>x.Sponsor_ID===s.Sponsor_ID)!;return{...s,Sponsor_Name:sponsor.Name,Sponsor_Type:sponsor.Sponsor_Type,Industry:sponsor.Industry} as Row;}).sort((a,b)=>Number(b.Amount)-Number(a.Amount));
  const prizes=rows('PRIZE').filter(p=>p.Tournament_ID===tournamentId).sort((a,b)=>Number(a.Placement)-Number(b.Placement));
  const schedule:Row[]=rows('MATCHES').filter(m=>m.Tournament_ID===tournamentId).sort((a,b)=>String(a.Match_Date).localeCompare(String(b.Match_Date))||Number(a.Match_ID)-Number(b.Match_ID)).flatMap(m=>{const referee=rows('REFEREE').find(r=>r.Referee_ID===m.Referee_ID);const sides=rows('MATCH_TEAM').filter(x=>x.Match_ID===m.Match_ID);return sides.length?sides.map(side=>({...m,Referee_Name:referee?.Full_Name,Team_ID:side.Team_ID,Team_Name:rows('TEAM').find(x=>x.Team_ID===side.Team_ID)?.Name,Score:side.Score,Is_Winner:side.Is_Winner})): [{...m,Referee_Name:referee?.Full_Name,Team_ID:null,Team_Name:null,Score:null,Is_Winner:null}];});
  const champions=rows('MATCHES').filter(m=>m.Tournament_ID===tournamentId&&m.Stage==='Final').flatMap(m=>rows('MATCH_TEAM').filter(mt=>mt.Match_ID===m.Match_ID&&mt.Is_Winner).map(mt=>({Team_ID:mt.Team_ID,Champion:rows('TEAM').find(x=>x.Team_ID===mt.Team_ID)?.Name,Match_ID:m.Match_ID}))).sort((a,b)=>Number(b.Match_ID)-Number(a.Match_ID));
  const f=financeRows().find(x=>x.Tournament_ID===tournamentId); const breakdown=['Gold','Silver','Bronze'].map(type=>({type,amount:sponsorships.filter(x=>x.Sponsor_Type===type).reduce((s,x)=>s+Number(x.Amount),0)}));
  return {...outputRow(t),Game_Title:game?.Title,Duration_Days:duration(t.Start_Date,t.End_Date),registrations:registrations.map(outputRow),sponsorships:sponsorships.map(outputRow),sponsorBreakdown:breakdown,prizes:prizes.map(outputRow),schedule:schedule.map(outputRow),financials:f,champions};
}
function matchDetail(matchId:number) {
  const m=requireRow('MATCHES',{Match_ID:matchId}), teams:Row[]=rows('MATCH_TEAM').filter(x=>x.Match_ID===matchId).map(mt=>({...mt,Team_Name:rows('TEAM').find(t=>t.Team_ID===mt.Team_ID)?.Name}));
  const players=teams.flatMap(side=>rows('PLAYER').filter(p=>p.Team_ID===side.Team_ID).map(p=>{const stats=rows('PLAYER_STATS').find(s=>s.Player_ID===p.Player_ID&&s.Match_ID===matchId);return{Player_ID:p.Player_ID,Nickname:p.Nickname,First_Name:p.First_Name,Last_Name:p.Last_Name,Team_ID:p.Team_ID,Team_Name:side.Team_Name,Points_Scored:stats?.Points_Scored??null,Assists:stats?.Assists??null,Rating:stats?.Rating??null,Has_Stats:Boolean(stats)};})).sort((a,b)=>Number(a.Team_ID)-Number(b.Team_ID)||String(a.Nickname).localeCompare(String(b.Nickname)));
  return {...outputRow(m),teams,players};
}

function keysFromPath(resource:string, parts:string[]) {
  const keys=keyFor[resource]; if(!keys||parts.length!==keys.length) fail(`Expected ${keys?.join(', ')??'a valid resource key'} in the URL.`);
  const values:Row={}; keys.forEach((key,i)=>{if(!/^[1-9]\d*$/.test(parts[i])||Number(parts[i])>2147483647)fail(`Invalid ${key}.`);values[key]=Number(parts[i]);}); return values;
}
function validateEntity(resource:string,input:unknown,partial=false) {
  if(!input||typeof input!=='object'||Array.isArray(input))fail('Request body must be a JSON object.');
  const body=input as Row, keys=keyFor[resource]??[], allowed:Record<string,string[]>={games:['Title','Genre','Publisher'],teams:['Name','Country','Founded_Date'],referees:['Full_Name','License_Level','Country'],sponsors:['Name','Industry','Sponsor_Type'],players:['First_Name','Last_Name','Nickname','Email','Birth_Date','Salary','Team_ID'],tournaments:['Name','Start_Date','End_Date','Location','Registration_Fee','Status','Game_ID'],matches:['Match_Date','Stage','Format','Tournament_ID','Referee_ID'],prizes:['Tournament_ID','Placement','Amount'],registrations:['Team_ID','Tournament_ID','Registration_Date','Status'],'match-teams':['Match_ID','Team_ID','Score','Is_Winner'],'player-stats':['Player_ID','Match_ID','Points_Scored','Assists','Rating'],sponsorships:['Sponsor_ID','Tournament_ID','Amount']};
  const allowedFields=(allowed[resource]??[]).filter(k=>!keys.includes(k));
  for(const name of Object.keys(body)) if(!allowedFields.includes(name)&&!(resource==='registrations'&&name==='Registration_Date'))fail(`Unrecognized field ${name}.`);
  if(!partial)for(const field of allowedFields)if(body[field]===undefined && !(resource==='tournaments'&&field==='Status'))fail(`${field} is required.`);
  const out:Row={...body}; if(resource==='tournaments'&&out.Status===undefined&&!partial)out.Status='Upcoming';
  if(resource==='registrations'&&out.Registration_Date===undefined&&!partial)out.Registration_Date=nowDate();
  if(resource==='matches')out.Format=out.Format===undefined?out.Format:Number(out.Format);
  return out;
}
function insert(resource:string,raw:unknown) {
  if(resource==='match-teams')fail('Create both team results together with POST /api/matches.');
  const row=validateEntity(resource,raw); validate(resource,row);
  const idKey=identityFor[resource]; if(idKey)row[idKey]=idSequence(resource);
  for(const key of keyFor[resource])if(row[key]===undefined)fail(`${key} is required.`);
  if(find(tableFor[resource],Object.fromEntries(keyFor[resource].map(k=>[k,row[k]]))))fail('A record with this primary key already exists.');
  if(resource==='player-stats')eligible(Number(row.Player_ID),Number(row.Match_ID));
  rows(tableFor[resource]).push(row); persistMutation(); return outputRow(row);
}
function patch(resource:string,keys:Row,raw:unknown,replace=false) {
  if(resource==='match-teams')fail('Match participants must be updated together with PUT /api/matches/:id/teams.');
  const old=requireRow(tableFor[resource],keys); const fields=validateEntity(resource,raw,true);
  if(replace)for(const key of (Object.keys(old).filter(k=>!keyFor[resource].includes(k))))if(fields[key]===undefined)fail(`${key} is required for a full replacement.`);
  const next={...old,...fields};
  if(resource==='players'&&fields.Team_ID!==undefined&&Number(fields.Team_ID)!==Number(old.Team_ID)) {
    const stats=rows('PLAYER_STATS').filter(s=>Number(s.Player_ID)===Number(old.Player_ID));
    if(stats.some(s=>!rows('MATCH_TEAM').some(mt=>Number(mt.Match_ID)===Number(s.Match_ID)&&Number(mt.Team_ID)===Number(fields.Team_ID))))fail('Changing this team would invalidate existing player statistics.');
  }
  validate(resource,next,old); Object.assign(old,next); persistMutation(); return outputRow(old);
}
function canDelete(resource:string,row:Row) {
  const id=Number(row[identityFor[resource]]);
  if(resource==='teams'&&(rows('PLAYER').some(x=>Number(x.Team_ID)===id)||rows('REGISTRATION').some(x=>Number(x.Team_ID)===id)||rows('MATCH_TEAM').some(x=>Number(x.Team_ID)===id)))fail('This operation conflicts with a related record or database constraint.');
  if(resource==='games'&&rows('TOURNAMENT').some(x=>Number(x.Game_ID)===id))fail('This operation conflicts with a related record or database constraint.');
  if(resource==='referees'&&rows('MATCHES').some(x=>Number(x.Referee_ID)===id))fail('This operation conflicts with a related record or database constraint.');
  if(resource==='sponsors'&&rows('SPONSORSHIP').some(x=>Number(x.Sponsor_ID)===id))fail('This operation conflicts with a related record or database constraint.');
  if(resource==='players'&&rows('PLAYER_STATS').some(x=>Number(x.Player_ID)===id))fail('This operation conflicts with a related record or database constraint.');
  if(resource==='tournaments'&&(rows('REGISTRATION').some(x=>Number(x.Tournament_ID)===id)||rows('MATCHES').some(x=>Number(x.Tournament_ID)===id)||rows('SPONSORSHIP').some(x=>Number(x.Tournament_ID)===id)))fail('This operation conflicts with a related record or database constraint.');
}
function remove(resource:string,keys:Row) {
  if(resource==='match-teams')fail('Remove the whole match or replace both teams atomically. A single team cannot be removed.');
  const record=requireRow(tableFor[resource],keys);
  if(resource==='matches') {
    const id=Number(record.Match_ID); data.PLAYER_STATS=data.PLAYER_STATS.filter(x=>Number(x.Match_ID)!==id);data.MATCH_TEAM=data.MATCH_TEAM.filter(x=>Number(x.Match_ID)!==id);
  } else {
    if(identityFor[resource])canDelete(resource,record);
    if(resource==='tournaments')data.PRIZE=data.PRIZE.filter(x=>Number(x.Tournament_ID)!==Number(record.Tournament_ID));
    if(resource==='teams'&&rows('PLAYER').some(p=>Number(p.Team_ID)===Number(record.Team_ID)))fail('Changing or deleting this team would invalidate the player roster.');
  }
  data[tableFor[resource]]=rows(tableFor[resource]).filter(x=>!Object.entries(keys).every(([k,v])=>Number(x[k])===Number(v)));
  persistMutation();
}
function saveMatch(input:unknown,matchId?:number) {
  if(!input||typeof input!=='object')fail('Match payload must be a JSON object.'); const body=input as Row;
  const payload=validateEntity('matches',Object.fromEntries(Object.entries(body).filter(([k])=>k!=='teams')));
  validate('matches',payload);
  const sides=body.teams; if(!Array.isArray(sides)||sides.length!==2)fail('A match must have exactly two participating teams.');
  const normalized=sides.map((t:unknown)=>{if(!t||typeof t!=='object')fail('Each match team must include Team_ID and Score.');const side=t as Row;fk('TEAM','Team_ID',side.Team_ID);const score=Number(side.Score);if(!Number.isInteger(score)||score<0)fail('Scores must be nonnegative integers.');return{Team_ID:Number(side.Team_ID),Score:score};});
  if(normalized[0].Team_ID===normalized[1].Team_ID)fail('Choose two distinct teams.');if(normalized[0].Score===normalized[1].Score)fail('A completed match must have one winner; ties are not allowed.');
  let header:Row;
  if(matchId===undefined){header={...payload,Match_ID:idSequence('matches')};data.MATCHES.push(header);}else{header=requireRow('MATCHES',{Match_ID:matchId});const oldStats=rows('PLAYER_STATS').filter(s=>Number(s.Match_ID)===matchId);const teamIds=normalized.map(s=>s.Team_ID);if(oldStats.some(s=>!teamIds.includes(Number(rows('PLAYER').find(p=>p.Player_ID===s.Player_ID)?.Team_ID))))fail('These teams would invalidate recorded player statistics. Remove affected statistics first.');Object.assign(header,payload);data.MATCH_TEAM=data.MATCH_TEAM.filter(x=>Number(x.Match_ID)!==matchId);}
  const high=Math.max(...normalized.map(x=>x.Score));for(const side of normalized)data.MATCH_TEAM.push({Match_ID:header.Match_ID,...side,Is_Winner:side.Score===high});
  persistMutation();return{...outputRow(header),teams:normalized.map(side=>({Match_ID:header.Match_ID,...side,Is_Winner:side.Score===high}))};
}
function updateMatchTeams(matchId:number,input:unknown) {
  requireRow('MATCHES',{Match_ID:matchId});if(!input||typeof input!=='object'||!Array.isArray((input as Row).teams))fail('Expected a teams array.');const sides=(input as {teams:Row[]}).teams;
  if(sides.length!==2)fail('A match must have exactly two participating teams.');
  const normalized=(sides as Row[]).map(s=>{fk('TEAM','Team_ID',s.Team_ID);const score=Number(s.Score);if(!Number.isInteger(score)||score<0)fail('Scores must be nonnegative integers.');return{Team_ID:Number(s.Team_ID),Score:score};});
  if(normalized[0].Team_ID===normalized[1].Team_ID||normalized[0].Score===normalized[1].Score)fail('Choose two distinct teams and provide a score with exactly one winner.');
  const oldStats=rows('PLAYER_STATS').filter(s=>Number(s.Match_ID)===matchId);const teamIds=normalized.map(s=>s.Team_ID);if(oldStats.some(s=>!teamIds.includes(Number(rows('PLAYER').find(p=>p.Player_ID===s.Player_ID)?.Team_ID))))fail('These teams would invalidate recorded player statistics. Remove affected statistics first.');
  data.MATCH_TEAM=data.MATCH_TEAM.filter(x=>Number(x.Match_ID)!==matchId);const high=Math.max(...normalized.map(x=>x.Score));const result=normalized.map(s=>({Match_ID:matchId,...s,Is_Winner:s.Score===high}));data.MATCH_TEAM.push(...result);persistMutation();return result.map(outputRow);
}
function upsertStats(matchId:number,input:unknown) {
  requireRow('MATCHES',{Match_ID:matchId});if(!input||typeof input!=='object'||!Array.isArray((input as {stats?:unknown}).stats))fail('Supply at least one player stat.');const stats=(input as {stats:Row[]}).stats;if(stats.length<1)fail('Supply at least one player stat.');
  if(new Set(stats.map(s=>Number(s.Player_ID))).size!==stats.length)fail('Each player can appear only once in a stats update.');
  const validated=stats.map(values=>{const next={...values,Match_ID:matchId,Player_ID:Number(values.Player_ID)};validate('player-stats',next);return next;});
  for(const next of validated){const old=find('PLAYER_STATS',{Player_ID:next.Player_ID,Match_ID:matchId});if(old)Object.assign(old,next);else data.PLAYER_STATS.push(next);}
  persistMutation();return rows('PLAYER_STATS').filter(s=>Number(s.Match_ID)===matchId).sort((a,b)=>Number(a.Player_ID)-Number(b.Player_ID)).map(outputRow);
}

function compare(a:unknown,b:unknown) { if(a==null)return b==null?0:-1;if(b==null)return 1;const an=Number(a),bn=Number(b);if(a!==''&&b!==''&&Number.isFinite(an)&&Number.isFinite(bn))return an-bn;return String(a).localeCompare(String(b)); }
function collection(resource:string,query:URLSearchParams):Collection {
  const table=tableFor[resource];if(!table)fail('Unknown API resource.');const fields=new Set(Object.keys(rows(table)[0]??{}));
  let selected=[...rows(table)];
  for(const [key,value] of query.entries()){
    if(['page','limit','sort','order','search','salaryBand','closest'].includes(key))continue;
    if(!fields.has(key))fail(`Unknown filter ${key}.`); selected=selected.filter(r=>String(r[key])===value);
  }
  if(query.has('search')){
    const needle=(query.get('search')??'').toLowerCase();const searchable=['Name','Title','Nickname','First_Name','Last_Name','Full_Name'].filter(k=>fields.has(k));
    if(needle.length>100)fail('Search text must be at most 100 characters.'); if(searchable.length)selected=selected.filter(r=>searchable.some(k=>String(r[k]??'').toLowerCase().includes(needle)));
  }
  if(query.has('salaryBand')){if(table!=='PLAYER')fail('Salary bands apply to players.');const band=query.get('salaryBand');selected=selected.filter(r=>band==='High'?Number(r.Salary)>=4500:band==='Medium'?Number(r.Salary)>=3000&&Number(r.Salary)<4500:band==='Low'?Number(r.Salary)<3000:fail('Choose High, Medium, or Low salary band.'));}
  if(query.has('closest')){if(table!=='MATCHES')fail('Closest applies to matches.');if(query.get('closest')==='true')selected=selected.filter(m=>{const ss=rows('MATCH_TEAM').filter(t=>t.Match_ID===m.Match_ID).map(t=>Number(t.Score));return ss.length===2&&Math.max(...ss)-Math.min(...ss)===1;});}
  const allowed=new Set([...fields,...keyFor[resource]]);const sort=query.get('sort')??keyFor[resource][0];if(!allowed.has(sort))fail('Choose a stored column for sorting.');const dir=query.get('order')??'asc';if(!['asc','desc'].includes(dir))fail('Choose ascending or descending order.');const keyList=keyFor[resource];selected.sort((a,b)=>{let c=compare(a[sort],b[sort]);for(const key of keyList)if(!c&&key!==sort)c=compare(a[key],b[key]);return dir==='desc'?-c:c;});
  const total=selected.length,page=Number(query.get('page')??1),limit=Number(query.get('limit')??100);if(!Number.isInteger(page)||page<1||page>1000000||!Number.isInteger(limit)||limit<1||limit>500)fail('Invalid pagination values.');
  const projection=(selected.slice((page-1)*limit,page*limit)).map(original=>{
    const r={...original};
    if(table==='PLAYER'){r.Team_Name=rows('TEAM').find(t=>t.Team_ID===r.Team_ID)?.Name;r.Age=dateAge(String(r.Birth_Date));}
    if(table==='TOURNAMENT'){r.Game_Title=rows('GAME').find(g=>g.Game_ID===r.Game_ID)?.Title;r.Duration_Days=duration(r.Start_Date,r.End_Date);r.Matches_Count=rows('MATCHES').filter(m=>m.Tournament_ID===r.Tournament_ID).length;}
    if(table==='MATCHES'){const tr=rows('TOURNAMENT').find(t=>t.Tournament_ID===r.Tournament_ID),ref=rows('REFEREE').find(x=>x.Referee_ID===r.Referee_ID);r.Tournament_Name=tr?.Name;r.Referee_Name=ref?.Full_Name;r.teams=rows('MATCH_TEAM').filter(m=>m.Match_ID===r.Match_ID).map(m=>({...m,Team_Name:rows('TEAM').find(t=>t.Team_ID===m.Team_ID)?.Name}));}
    if(table==='REFEREE'){const ms=rows('MATCHES').filter(m=>m.Referee_ID===r.Referee_ID);r.Matches_Officiated=ms.length;r.Finals_Officiated=ms.filter(m=>m.Stage==='Final').length;}
    return outputRow(r);
  });
  return{data:projection,pagination:{page,limit,total}};
}

function health() {
  const counts=Object.entries(data).map(([Table_Name,rs])=>({Table_Name,Row_Count:rs.length}));
  return{status:'demo',mode:'demo',connected:false,database:DATABASE,server:'standalone',authentication:'in-memory',snapshotDate:'2026-12-19',tables:counts,totalRows:counts.reduce((sum,r)=>sum+r.Row_Count,0),checkedAt:new Date().toISOString(),message:'Standalone demo data is stored locally in this browser.'};
}
function errorsRoute(code:number,message:string):never{const error=new Error(message) as Error&{status:number};error.status=code;throw error;}
function listAll(resource:string) { const table=tableFor[resource];return rows(table).map(outputRow); }

export async function standaloneRequest(path:string,method='GET',body?:unknown):Promise<unknown> {
  await initializeDemo(); await writing;
  const url=new URL(path,'http://standalone.local');const clean=url.pathname.replace(/^\/api/,'').replace(/\/$/,'')||'/';const parts=clean.split('/').filter(Boolean).map(decodeURIComponent);const verb=method.toUpperCase();
  try {
    if(clean==='/system/health'&&verb==='GET')return health();
    if(clean==='/system/reset-db'&&verb==='POST'){const b=body as Row;if(b?.confirm!=='RESET EsportsTournamentDB_Reviewed')errorsRoute(400,'Confirmation phrase did not match.');return{message:'Standalone data restored to the original reviewed 273-row seed.',batchesExecuted:0,executionTimeMs:0,health:resetDemoData()};}
    if(clean==='/dashboard'&&verb==='GET')return dashboard();
    if(clean==='/analytics/standings'&&verb==='GET')return{data:standings()};
    if(clean==='/analytics/quality'&&verb==='GET')return quality();
    if(clean==='/queries'&&verb==='GET')return queryCatalog;
    if(parts[0]==='queries'&&parts.length===2&&verb==='GET'){const id=Number(parts[1]);const q=queryCatalog.data.find(x=>x.id===id);if(!q)errorsRoute(404,'Select a query numbered 1 through 27.');return{data:q};}
    if(parts[0]==='queries'&&parts.length===3&&parts[2]==='run'&&verb==='POST')return queryRun(Number(parts[1]));
    if(parts[0]==='tournaments'&&parts[2]==='detail'&&verb==='GET')return{data:tournamentDetail(Number(parts[1]))};
    if(parts[0]==='matches'&&parts[2]==='detail'&&verb==='GET')return{data:matchDetail(Number(parts[1]))};
    if(parts[0]==='matches'&&parts.length===1&&verb==='POST')return{data:saveMatch(body)};
    if(parts[0]==='matches'&&parts.length===3&&parts[2]==='result'&&verb==='PUT')return{data:saveMatch(body,Number(parts[1]))};
    if(parts[0]==='matches'&&parts.length===3&&parts[2]==='teams'&&verb==='PUT')return{data:updateMatchTeams(Number(parts[1]),body)};
    if(parts[0]==='matches'&&parts.length===3&&parts[2]==='stats'&&verb==='PUT')return{data:upsertStats(Number(parts[1]),body)};
    const resource=parts[0],table=tableFor[resource];if(!table)errorsRoute(404,'Unknown API resource.');
    if(parts.length===1&&verb==='GET')return collection(resource,url.searchParams);
    if(parts.length===1&&verb==='POST')return{data:insert(resource,body)};
    if(parts.length>=2&&parts.length<=3){const keys=keysFromPath(resource,parts.slice(1));if(verb==='GET'){const row=requireRow(table,keys);const result={...row};if(table==='PLAYER')result.Age=dateAge(String(result.Birth_Date));if(table==='TOURNAMENT')result.Duration_Days=duration(result.Start_Date,result.End_Date);return{data:outputRow(result)};}if(verb==='PATCH'||verb==='PUT')return{data:patch(resource,keys,body,verb==='PUT')};if(verb==='DELETE'){remove(resource,keys);return undefined;}}
    errorsRoute(404,'API route not found.');
  } catch(error) {
    if((error as Error&{status?:number}).status)throw error;
    const message=error instanceof Error?error.message:'Standalone operation failed.';
    if(/not found|does not exist/i.test(message))errorsRoute(404,message);
    if(/unique|already exists|primary key|related record|constraint|invalidat|conflicts/i.test(message))errorsRoute(409,message);
    errorsRoute(400,message);
  }
}

