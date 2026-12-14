import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { entities, date, matchResult, routeId } from '../src/schema';
import { analyticalQueries, parseQueries } from '../src/queries';
import { splitSqlBatches } from '../src/system';
import { seedPath } from '../src/config';
import { DatabaseGate } from '../src/lock';
import { keyValues } from '../src/repository';

test('all 27 catalog statements match the bundled SQL byte for byte', () => {
  const source = fs.readFileSync(seedPath, 'utf8');
  assert.equal(analyticalQueries.length, 27);
  for (const item of analyticalQueries) {
    assert.ok(source.includes(item.sql));
    assert.ok(item.sql.startsWith('SELECT'));
    assert.equal(item.isQualityCheck, item.id >= 26);
  }
  assert.throws(() => parseQueries('-- Query 1: Broken\nSELECT 1;'));
});

test('GO splitter preserves quoted text, multiline comments, escaped delimiters and repetition', () => {
  const source = "SELECT 'a\nGO\nb''c';\nGO -- delimiter\n/* outer\n/* nested */\nGO\n*/\nSELECT [GO]]x];\nGO 2\nSELECT 3;";
  const batches = splitSqlBatches(source);
  assert.equal(batches.length, 4);
  assert.equal(batches[1], batches[2]);
  assert.ok(batches[0].includes('\nGO\n'));
  assert.throws(() => splitSqlBatches("SELECT 'unterminated"));
  assert.equal(splitSqlBatches(fs.readFileSync(seedPath, 'utf8')).length, 6);
});

test('schema validates calendar dates, composite keys, scalar constraints and immutable attributes', () => {
  assert.ok(date.safeParse('2024-02-29').success);
  for (const value of ['2026-02-29', '2026-04-31', 'bad', '0000-01-01']) assert.equal(date.safeParse(value).success, false);
  assert.throws(() => routeId.parse('1 OR 1=1'));
  assert.deepEqual(keyValues(entities.prizes, ['2', '1']), { Tournament_ID: 2, Placement: 1 });
  assert.throws(() => keyValues(entities.prizes, ['2']));
  assert.equal(entities['player-stats'].schema.safeParse({ Player_ID: 1, Match_ID: 1, Points_Scored: -1, Assists: 0, Rating: 11 }).success, false);
  assert.equal(entities.prizes.schema.safeParse({ Tournament_ID: 1, Placement: 4, Amount: 1 }).success, false);
  assert.equal(entities.registrations.schema.safeParse({ Team_ID: 1, Tournament_ID: 2, Status: 'Pending' }).success, true);
});

test('atomic match requires exactly two different teams, unequal scores and a valid format', () => {
  const match = { Match_Date: '2026-12-13', Stage: 'Final', Format: 5, Tournament_ID: 1, Referee_ID: 1, teams: [{ Team_ID: 1, Score: 3 }, { Team_ID: 2, Score: 1 }] };
  assert.ok(matchResult.safeParse(match).success);
  for (const teams of [[], [match.teams[0]], [...match.teams, { Team_ID: 3, Score: 0 }], [{ Team_ID: 1, Score: 3 }, { Team_ID: 1, Score: 1 }], [{ Team_ID: 1, Score: 1 }, { Team_ID: 2, Score: 1 }]]) assert.equal(matchResult.safeParse({ ...match, teams }).success, false);
  assert.equal(matchResult.safeParse({ ...match, Format: 2 }).success, false);
});

test('database gate waits for active reads and gives a queued reset priority', async () => {
  const gate = new DatabaseGate();
  const release1 = await gate.acquire();
  const release2 = await gate.acquire();
  const events: string[] = [];
  const reset = gate.acquire(true).then(release => { events.push('reset'); return release; });
  const later = gate.acquire().then(release => { events.push('read'); return release; });
  release1(); await Promise.resolve(); assert.deepEqual(events, []);
  release2(); const releaseReset = await reset; assert.deepEqual(events, ['reset']);
  releaseReset(); releaseReset(); const releaseLater = await later; assert.deepEqual(events, ['reset', 'read']); releaseLater();
});
