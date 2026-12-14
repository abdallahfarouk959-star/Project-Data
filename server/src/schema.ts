import { z } from 'zod';
import { ApiError } from './errors';

export const id = z.number().int().positive().max(2147483647);
export const routeId = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(id);
const text = (max: number) => z.string().trim().min(1).max(max);
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.').refine(value => {
  const parsed = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value && value >= '0001-01-01';
}, 'Enter a real calendar date.');
const money = z.number().finite().min(0).max(99999999.99).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < 0.00001, 'Use at most two decimal places.');
const positiveMoney = money.refine(n => n > 0, 'Must be greater than zero.');
const count = z.number().int().min(0).max(2147483647);
export const stages = ['Group Stage', 'Quarter Final', 'Semi Final', 'Final'] as const;

export interface Entity {
  table: string;
  keys: string[];
  identity?: string;
  schema: z.AnyZodObject;
  dates?: string[];
}
export const entities: Record<string, Entity> = {
  games: { table: 'GAME', keys: ['Game_ID'], identity: 'Game_ID', schema: z.object({ Title: text(100), Genre: text(50), Publisher: text(100) }).strict() },
  teams: { table: 'TEAM', keys: ['Team_ID'], identity: 'Team_ID', schema: z.object({ Name: text(100), Country: text(50), Founded_Date: date }).strict(), dates: ['Founded_Date'] },
  referees: { table: 'REFEREE', keys: ['Referee_ID'], identity: 'Referee_ID', schema: z.object({ Full_Name: text(100), License_Level: z.enum(['Local', 'National', 'International']), Country: text(50) }).strict() },
  sponsors: { table: 'SPONSOR', keys: ['Sponsor_ID'], identity: 'Sponsor_ID', schema: z.object({ Name: text(100), Industry: text(100), Sponsor_Type: z.enum(['Gold', 'Silver', 'Bronze']) }).strict() },
  players: { table: 'PLAYER', keys: ['Player_ID'], identity: 'Player_ID', schema: z.object({ First_Name: text(50), Last_Name: text(50), Nickname: text(50), Email: z.string().email().max(100), Birth_Date: date.refine(v => v <= new Date().toISOString().slice(0, 10), 'Birth date cannot be in the future.'), Salary: positiveMoney, Team_ID: id }).strict(), dates: ['Birth_Date'] },
  tournaments: { table: 'TOURNAMENT', keys: ['Tournament_ID'], identity: 'Tournament_ID', schema: z.object({ Name: text(100), Start_Date: date, End_Date: date, Location: text(100), Registration_Fee: money, Status: z.enum(['Upcoming', 'Ongoing', 'Finished']).default('Upcoming'), Game_ID: id }).strict(), dates: ['Start_Date', 'End_Date'] },
  matches: { table: 'MATCHES', keys: ['Match_ID'], identity: 'Match_ID', schema: z.object({ Match_Date: date, Stage: z.enum(stages), Format: z.union([z.literal(1), z.literal(3), z.literal(5)]), Tournament_ID: id, Referee_ID: id }).strict(), dates: ['Match_Date'] },
  prizes: { table: 'PRIZE', keys: ['Tournament_ID', 'Placement'], schema: z.object({ Tournament_ID: id, Placement: z.union([z.literal(1), z.literal(2), z.literal(3)]), Amount: positiveMoney }).strict() },
  registrations: { table: 'REGISTRATION', keys: ['Team_ID', 'Tournament_ID'], schema: z.object({ Team_ID: id, Tournament_ID: id, Registration_Date: date.optional(), Status: z.enum(['Approved', 'Pending', 'Rejected']) }).strict(), dates: ['Registration_Date'] },
  'match-teams': { table: 'MATCH_TEAM', keys: ['Match_ID', 'Team_ID'], schema: z.object({ Match_ID: id, Team_ID: id, Score: count, Is_Winner: z.boolean() }).strict() },
  'player-stats': { table: 'PLAYER_STATS', keys: ['Player_ID', 'Match_ID'], schema: z.object({ Player_ID: id, Match_ID: id, Points_Scored: count, Assists: count, Rating: z.number().min(0).max(10).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < 0.00001, 'Use at most two decimal places.') }).strict() },
  sponsorships: { table: 'SPONSORSHIP', keys: ['Sponsor_ID', 'Tournament_ID'], schema: z.object({ Sponsor_ID: id, Tournament_ID: id, Amount: positiveMoney }).strict() }
};

export const teamResult = z.object({ Team_ID: id, Score: count }).strict();
export const teamsResult = z.array(teamResult).length(2).superRefine((teams, ctx) => {
  if (teams.length !== 2) return;
  if (teams[0].Team_ID === teams[1].Team_ID) ctx.addIssue({ code: 'custom', message: 'Choose two distinct teams.' });
  if (teams[0].Score === teams[1].Score) ctx.addIssue({ code: 'custom', message: 'A completed match must have one winner; ties are not allowed.' });
});
export const matchResult = z.object({ Match_Date: date, Stage: z.enum(stages), Format: z.union([z.literal(1), z.literal(3), z.literal(5)]), Tournament_ID: id, Referee_ID: id, teams: teamsResult }).strict();

export function getEntity(resource: string) {
  const entity = Object.hasOwn(entities, resource) ? entities[resource] : undefined;
  if (!entity) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Unknown API resource.');
  return entity;
}

export function verifyDates(data: Record<string, unknown>) {
  const normalize = (value: unknown) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  if (data.Start_Date && data.End_Date && normalize(data.End_Date) < normalize(data.Start_Date)) {
    throw new ApiError(400, 'INVALID_DATE_RANGE', 'End_Date must be on or after Start_Date.');
  }
}
