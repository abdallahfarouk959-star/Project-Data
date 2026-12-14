import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app';
import { closePool } from '../src/db';
import { config } from '../src/config';

test('live SQL Server: all queries, all tables, transactions, validation and cleanup', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  async function api(path: string, method = 'GET', body?: unknown, expected = 200) {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(config.ADMIN_API_TOKEN ? { Authorization: `Bearer ${config.ADMIN_API_TOKEN}` } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    const result = response.status === 204 ? null : await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(result)}`);
    return result;
  }
  const cleanup: string[] = [];
  const tag = randomUUID().slice(0, 8);
  async function create(resource: string, body: unknown, keyFields: string[]) {
    const result = await api(`/${resource}`, 'POST', body, 201);
    const path = `/${resource}/${keyFields.map(k => result.data[k]).join('/')}`;
    cleanup.push(path);
    return { row: result.data, path };
  }
  let before: any;
  try {
    before = await api('/system/health');
    assert.equal(before.connected, true);
    assert.equal(before.tables.length, 12);
    const metadata = await api('');
    for (const entity of metadata.resources) {
      const result = await api(`/${entity.resource}?limit=2`);
      assert.ok(Array.isArray(result.data));
    }
    const catalog = await api('/queries');
    assert.equal(catalog.data.length, 27);
    for (let n = 1; n <= 27; n++) {
      const result = await api(`/queries/${n}/run`, 'POST', {});
      assert.ok(Array.isArray(result.columns));
      assert.equal(result.rowCount, result.data.length);
      if (n >= 26) assert.equal(result.passed, true);
    }
    const board = await api('/dashboard');
    if (before.totalRows === 273) assert.deepEqual(board.kpis, { tournaments: 6, teams: 6, players: 18, matches: 19, sponsorshipIncome: 940000, prizePools: 907000, netSurplus: 33000, registrationFees: 7200, financialBalance: 40200 });
    assert.equal((await api('/analytics/quality')).passed, true);
    await api('/system/reset-db', 'POST', { confirm: 'wrong' }, 400);
    await api('/queries/1/run', 'POST', { sql: 'DROP TABLE GAME' }, 400);
    await api('/games?sort=Name%3BDROP', 'GET', undefined, 400);
    const game = await create('games', { Title: `Test ${tag}`, Genre: 'FPS', Publisher: 'Test' }, ['Game_ID']);
    const a = await create('teams', { Name: `Test A ${tag}`, Country: 'Egypt', Founded_Date: '2020-01-01' }, ['Team_ID']);
    const b = await create('teams', { Name: `Test B ${tag}`, Country: 'Egypt', Founded_Date: '2020-01-01' }, ['Team_ID']);
    const ref = await create('referees', { Full_Name: `Test ${tag}`, License_Level: 'International', Country: 'Egypt' }, ['Referee_ID']);
    const sponsor = await create('sponsors', { Name: `Test ${tag}`, Industry: 'Technology', Sponsor_Type: 'Gold' }, ['Sponsor_ID']);
    const tournament = await create('tournaments', { Name: `Test ${tag}`, Start_Date: '2026-12-01', End_Date: '2026-12-31', Location: 'Egypt', Registration_Fee: 100, Status: 'Ongoing', Game_ID: game.row.Game_ID }, ['Tournament_ID']);
    const player = await create('players', { First_Name: 'Test', Last_Name: tag, Nickname: tag, Email: `${tag}@example.com`, Birth_Date: '2000-01-01', Salary: 2000, Team_ID: a.row.Team_ID }, ['Player_ID']);
    const outsider = await create('players', { First_Name: 'Other', Last_Name: tag, Nickname: `O${tag}`, Email: `o${tag}@example.com`, Birth_Date: '2000-01-01', Salary: 2000, Team_ID: 1 }, ['Player_ID']);
    assert.equal(typeof (await api(player.path)).data.Age, 'number');
    await api(player.path, 'PATCH', { Salary: 2500.25 });
    await api(tournament.path, 'PATCH', { End_Date: '2026-11-30' }, 400);
    await api(game.path, 'DELETE', undefined, 409);
    const registration = await create('registrations', { Team_ID: a.row.Team_ID, Tournament_ID: tournament.row.Tournament_ID, Status: 'Pending' }, ['Team_ID', 'Tournament_ID']);
    assert.ok(registration.row.Registration_Date);
    await api(registration.path, 'PATCH', { Status: 'Approved' });
    const prize = await create('prizes', { Tournament_ID: tournament.row.Tournament_ID, Placement: 1, Amount: 500 }, ['Tournament_ID', 'Placement']);
    await api(prize.path, 'PATCH', { Amount: 600 });
    const sponsorship = await create('sponsorships', { Sponsor_ID: sponsor.row.Sponsor_ID, Tournament_ID: tournament.row.Tournament_ID, Amount: 1000 }, ['Sponsor_ID', 'Tournament_ID']);
    await api(sponsorship.path, 'PATCH', { Amount: 1200 });
    const result = { Tournament_ID: tournament.row.Tournament_ID, Referee_ID: ref.row.Referee_ID, Match_Date: '2026-12-13', Stage: 'Final', Format: 3, teams: [{ Team_ID: a.row.Team_ID, Score: 2 }, { Team_ID: b.row.Team_ID, Score: 1 }] };
    const match = await create('matches', result, ['Match_ID']);
    await api('/matches', 'POST', { ...result, teams: [{ Team_ID: a.row.Team_ID, Score: 2 }, { Team_ID: a.row.Team_ID, Score: 1 }] }, 400);
    // FK failure must roll back both the match header and its first team.
    await api('/matches', 'POST', { ...result, teams: [{ Team_ID: a.row.Team_ID, Score: 2 }, { Team_ID: 2147483647, Score: 1 }] }, 409);
    const stats = await create('player-stats', { Player_ID: player.row.Player_ID, Match_ID: match.row.Match_ID, Points_Scored: 20, Assists: 5, Rating: 8.75 }, ['Player_ID', 'Match_ID']);
    await api(stats.path, 'PATCH', { Rating: 9 });
    await api('/player-stats', 'POST', { Player_ID: outsider.row.Player_ID, Match_ID: match.row.Match_ID, Points_Scored: 1, Assists: 1, Rating: 5 }, 400);
    await api(player.path, 'PATCH', { Team_ID: 1 }, 409);
    await api(`/match-teams/${match.row.Match_ID}/${a.row.Team_ID}`, 'DELETE', undefined, 409);
    await api(`/match-teams/${match.row.Match_ID}/${a.row.Team_ID}`, 'PATCH', { Is_Winner: false }, 409);
    await api(`/matches/${match.row.Match_ID}/teams`, 'PUT', { teams: [{ Team_ID: a.row.Team_ID, Score: 1 }, { Team_ID: b.row.Team_ID, Score: 2 }] });
    await api(`/matches/${match.row.Match_ID}/stats`, 'PUT', { stats: [{ Player_ID: player.row.Player_ID, Points_Scored: 22, Assists: 7, Rating: 9.25 }] });
    assert.equal((await api(`/matches/${match.row.Match_ID}/detail`)).data.players[0].Rating, 9.25);
    const detail = (await api(`/tournaments/${tournament.row.Tournament_ID}/detail`)).data;
    assert.equal(detail.financials.Financial_Balance, 700);
    assert.equal(detail.champions[0].Team_ID, b.row.Team_ID);
    assert.equal((await api('/analytics/quality')).passed, true);
    console.log('Live queries, dashboard, constraints, atomic rollback, all 12 resources and dependent record cleanup verified.');
  } finally {
    try {
      for (const path of cleanup.reverse()) await api(path, 'DELETE', undefined, 204);
      if (before) {
        const after = await api('/system/health');
        assert.deepEqual(after.tables, before.tables, 'Temporary test records must be removed.');
      }
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
      await closePool();
    }
  }
});
