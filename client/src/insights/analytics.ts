import { Match, resource, Row, Tournament } from '../api';

async function all<T extends Row>(name: string) {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const result = await resource<T>(name, `page=${page}&limit=500`);
    rows.push(...result.data);
    if (!result.data.length || rows.length >= result.pagination.total) return rows;
  }
}

type Amount = { Tournament_ID: number; Amount: number };
export async function loadInsights() {
  const [events, matches, teams, players, entries, scores, stats, prizes, sponsors] = await Promise.all([
    all<Tournament>('tournaments'), all<Match>('matches'),
    all<{Team_ID: number; Name: string}>('teams'),
    all<{Team_ID: number; Player_ID: number; Nickname: string}>('players'),
    all<{Team_ID: number; Tournament_ID: number; Registration_Date: string; Status: string}>('registrations'),
    all<{Match_ID: number; Team_ID: number; Is_Winner: boolean; Score: number}>('match-teams'),
    all<{Match_ID: number; Player_ID: number}>('player-stats'),
    all<Amount>('prizes'), all<Amount>('sponsorships')
  ]);
  return { events, matches, teams, players, entries, scores, stats, prizes, sponsors };
}

type Data = Awaited<ReturnType<typeof loadInsights>>;
const sampleSlots = new Map([['CS2 World Series', 4], ['Valorant Winter Cup', 8]]);
const fixtures = [
  { event: 'CS2 World Series', stage: 'Semi Final', date: '2026-12-19', status: 'Live' },
  { event: 'CS2 World Series', stage: 'Final', date: '2026-12-20', status: 'Scheduled' },
  { event: 'Valorant Winter Cup', stage: 'Group Stage', date: '2026-12-21', status: 'Scheduled' },
  { event: 'Valorant Winter Cup', stage: 'Group Stage', date: '2026-12-22', status: 'Scheduled' },
  { event: 'Valorant Winter Cup', stage: 'Final', date: '2027-01-05', status: 'Scheduled' }
] as const;

export function summarize(data: Data, events: Tournament[], demo: boolean) {
  const selected = new Map(events.map(t => [t.Tournament_ID, t]));
  const included = (row: {Tournament_ID: number}) => selected.has(row.Tournament_ID);
  const entries = data.entries.filter(e => included(e) && e.Status === 'Approved');
  const ids = new Set(entries.map(e => e.Team_ID));
  const roster = data.players.filter(p => ids.has(p.Team_ID));
  const lastDate = entries.reduce((date, e) => e.Registration_Date > date ? e.Registration_Date : date, '');
  const prior = new Set(entries.filter(e => e.Registration_Date < lastDate).map(e => e.Team_ID));
  const addedPlayers = roster.filter(p => !prior.has(p.Team_ID)).length;
  const registration = events.filter(t => t.Status !== 'Finished').map(t => {
    const capacity = Number(t.Max_Teams ?? t.maxTeams);
    const known = Number.isInteger(capacity) && capacity > 0;
    return { id: t.Tournament_ID, name: t.Name, status: t.Status,
      registered: entries.filter(e => e.Tournament_ID === t.Tournament_ID).length,
      capacity: known ? capacity : demo ? sampleSlots.get(t.Name) : undefined, sample: !known && demo };
  });

  const scores = new Map<number, Data['scores']>();
  for (const score of data.scores) {
    if (!scores.has(score.Match_ID)) scores.set(score.Match_ID, []);
    scores.get(score.Match_ID)!.push(score);
  }
  const stages = ['Group Stage', 'Quarter Final', 'Semi Final', 'Final'].map(name =>
    ({ name, Scheduled: 0, Live: 0, Completed: 0 }));
  const hours = new Map<number, number>();
  const schedule = new Map<string, number>();
  function record(stage: string, status: 'Scheduled' | 'Live' | 'Completed', timestamp: string) {
    const day = timestamp.slice(0,10);
    schedule.set(day, (schedule.get(day) ?? 0) + 1);
    const time = /T00:00:00(?:\.0+)?Z?$/.test(timestamp) ? null : timestamp.match(/[T ](\d{2}):\d{2}/);
    const hour = time ? Number(time[1]) : undefined;
    const row = stages.find(s => s.name === stage);
    if (row) row[status]++;
    if (hour !== undefined) hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }

  const divisions = [...new Set(events.map(t => t.Game_Title))].map(title => {
    const tournaments = events.filter(t => t.Game_Title === title);
    const registered = entries.filter(e => selected.get(e.Tournament_ID)?.Game_Title === title);
    const amount = (rows: Amount[]) => rows.reduce((sum, r) =>
      selected.has(r.Tournament_ID) && selected.get(r.Tournament_ID)?.Game_Title === title ? sum + Number(r.Amount) : sum, 0);
    const fees = registered.reduce((sum, e) => sum + Number(selected.get(e.Tournament_ID)!.Registration_Fee), 0);
    const sponsors = amount(data.sponsors);
    return { fees, sponsors, revenue: sponsors + fees, prizes: amount(data.prizes), name: title ?? 'Unknown', Tournaments: tournaments.length,
      Teams: new Set(registered.map(e => e.Team_ID)).size, played: 0, close: 0 };
  });
  const rankings = new Map(data.teams.map(t => [t.Team_ID,
    { name: t.Name, Wins: 0, played: 0, run: 0, streak: 0 }]));
  const days = new Map<string, { Matches: number; players: Set<number>; events: Set<number> }>();
  const participation = new Map<number, { participants: Set<number>; game: string }>();
  const players = new Map(roster.map(p => [p.Player_ID, { id: p.Player_ID, handle: p.Nickname,
    teamId: p.Team_ID, team: rankings.get(p.Team_ID)?.name, games: new Set<string>(), wins: 0, played: 0 }]));
  const matches = data.matches.filter(included).sort((a,b) =>
    a.Match_Date.localeCompare(b.Match_Date) || a.Match_ID - b.Match_ID);
  let played = 0;
  for (const m of matches) {
    const sides = scores.get(m.Match_ID) ?? [];
    const completed = sides.length === 2 && sides.some(s => s.Is_Winner);
    record(m.Stage, completed ? 'Completed' : 'Scheduled', m.Match_Date);
    if (!completed) continue;
    played++;
    const date = m.Match_Date.slice(0,10);
    if (!days.has(date)) days.set(date, { Matches: 0, players: new Set(), events: new Set() });
    const day = days.get(date)!;
    day.Matches++;
    day.events.add(m.Tournament_ID);
    participation.set(m.Match_ID, { participants: day.players, game: selected.get(m.Tournament_ID)?.Game_Title ?? 'Unknown' });
    const division = divisions.find(d => d.name === selected.get(m.Tournament_ID)?.Game_Title);
    if (division) {
      division.played++;
      if (Math.abs(sides[0].Score - sides[1].Score) === 1) division.close++;
    }
    for (const side of sides) {
      const team = rankings.get(side.Team_ID);
      if (!team) continue;
      team.played++;
      team.run = side.Is_Winner ? team.run + 1 : 0;
      team.streak = Math.max(team.streak, team.run);
      if (side.Is_Winner) team.Wins++;
    }
  }
  if (demo) for (const f of fixtures) {
    const event = events.find(t => t.Name === f.event && t.Status !== 'Finished' &&
      t.Start_Date.slice(0,10) <= f.date && f.date <= t.End_Date.slice(0,10));
    if (event && !matches.some(m => m.Tournament_ID === event.Tournament_ID &&
      m.Stage === f.stage && m.Match_Date.startsWith(f.date))) record(f.stage, f.status, f.date);
  }
  for (const stat of data.stats) {
    const match = participation.get(stat.Match_ID);
    if (!match) continue;
    match.participants.add(stat.Player_ID);
    const player = players.get(stat.Player_ID);
    if (!player) continue;
    const result = scores.get(stat.Match_ID)?.find(side => side.Team_ID === player.teamId);
    if (!result) continue;
    player.played++;
    if (result.Is_Winner) player.wins++;
    player.games.add(match.game);
  }
  const leaders = [...players.values()].filter(p => p.played).sort((a,b) =>
    b.wins / b.played - a.wins / a.played || b.played - a.played || a.handle.localeCompare(b.handle)).slice(0,5);
  const peakDay = [...schedule].sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const activity = Array.from(days, ([date, d]) => ({
    date, Matches: d.Matches, Players: d.players.size, Tournaments: d.events.size
  }));
  const teams = [...rankings.values()].filter(t => t.played).sort((a,b) =>
    b.Wins - a.Wins || a.played - b.played || a.name.localeCompare(b.name));
  const rate = teams.length ? Math.round(100 * teams.reduce((sum,t) => sum + t.Wins / t.played, 0) / teams.length) : null;
  const streak = [...teams].sort((a,b) => b.streak - a.streak)[0];
  const competitive = divisions.filter(d => d.played).sort((a,b) =>
    b.close / b.played - a.close / a.played || b.played - a.played)[0];
  const peak = [...hours].sort((a,b) => b[1] - a[1])[0];
  const count = (status: Tournament['Status']) => events.filter(t => t.Status === status).length;
  return { registration, leaders, peakDay, teams, rate, played, streak, competitive, peak, activity, divisions, stages,
    registered: ids.size, players: roster.length, addedTeams: ids.size - prior.size, addedPlayers,
    revenue: divisions.reduce((sum,d) => sum + d.revenue, 0),
    prizes: divisions.reduce((sum,d) => sum + d.prizes, 0), active: count('Ongoing'), upcoming: count('Upcoming'), completed: count('Finished') };
}

export type Summary = ReturnType<typeof summarize>;
