import source from './defenseSql.json';

export const schemaTables = source.tables;
export const schemaEdges = schemaTables.flatMap(table => table.foreignKeys.map(fk => ({ ...fk, source: table.name, id: fk.name })));
export { source as defenseSql };

export type ConceptAttribute = { name: string; pk?: boolean; partial?: boolean; derived?: boolean; children?: string[] };
export type ConceptEntity = { name: string; x: number; y: number; weak?: boolean; attributes: ConceptAttribute[]; rules: string[] };
const attrs = (...names: string[]): ConceptAttribute[] => names.map(name => ({ name }));
export const entities: ConceptEntity[] = [
  { name: 'GAME', x: 330, y: 230, attributes: [{ name: 'Game_ID', pk: true }, ...attrs('Title', 'Genre', 'Publisher')], rules: ['A game may host zero or many tournaments.', 'Each tournament references exactly one game (NOT NULL Game_ID).'] },
  { name: 'TOURNAMENT', x: 850, y: 230, attributes: [{ name: 'Tournament_ID', pk: true }, ...attrs('Name', 'Start_Date', 'End_Date', 'Location', 'Registration_Fee', 'Status')], rules: ['Mandatory game membership; partial participation in registrations, sponsorships, and awards.', 'End_Date >= Start_Date; Registration_Fee >= 0.', "Status: Upcoming / Ongoing / Finished; default Upcoming."] },
  { name: 'SPONSOR', x: 1450, y: 230, attributes: [{ name: 'Sponsor_ID', pk: true }, ...attrs('Name', 'Industry', 'Sponsor_Type')], rules: ['A sponsor may contribute to multiple tournaments.', 'Sponsors is M:N with Amount on the relationship.', 'Sponsor_Type: Gold / Silver / Bronze.'] },
  { name: 'TEAM', x: 330, y: 800, attributes: [{ name: 'Team_ID', pk: true }, ...attrs('Name', 'Country', 'Founded_Date')], rules: ['A team can have multiple players, registrations, and match appearances.', 'Team name is UNIQUE after ALTER TABLE.', 'A team may exist before its first player or registration.'] },
  { name: 'MATCHES', x: 850, y: 800, attributes: [{ name: 'Match_ID', pk: true }, ...attrs('Match_Date', 'Stage', 'Format')], rules: ['Every match references one tournament and one referee (NOT NULL FKs).', 'Format: 1 / 3 / 5; Stage: Group Stage / Quarter Final / Semi Final / Final.', 'Exactly two teams and one winner are checked by query 26 and the atomic match workflow.'] },
  { name: 'REFEREE', x: 1450, y: 800, attributes: [{ name: 'Referee_ID', pk: true }, ...attrs('Full_Name', 'License_Level', 'Country')], rules: ['A referee may officiate many matches; each match has exactly one referee.', 'License_Level: Local / National / International.'] },
  { name: 'PLAYER', x: 330, y: 1370, attributes: [{ name: 'Player_ID', pk: true }, { name: 'Name', children: ['First_Name', 'Last_Name'] }, ...attrs('Nickname', 'Email', 'Birth_Date'), { name: 'Age', derived: true }, ...attrs('Salary')], rules: ['Total participation in Plays_For: one mandatory Team_ID.', 'Composite Name is stored as First_Name and Last_Name.', 'Age is derived from Birth_Date; it is not stored.', 'Email UNIQUE; Salary > 0; match participation must follow the roster (query 27).'] },
  { name: 'PRIZE', x: 1450, y: 1370, weak: true, attributes: [{ name: 'Placement', partial: true }, ...attrs('Amount')], rules: ['Existence depends on a tournament; total participation in identifying Awards.', 'Placement is a partial key; SQL PK = (Tournament_ID, Placement).', 'ON DELETE CASCADE removes prizes with their tournament.', 'Placement: 1 / 2 / 3; Amount > 0.'] }
];
export type ConceptRelationship = { name: string; a: string; b: string; x: number; y: number; cards: [string, string]; total?: string[]; identifying?: boolean; attributes?: string[]; via?: [number, number] };
export const relationships: ConceptRelationship[] = [
  { name: 'Hosts', a: 'GAME', b: 'TOURNAMENT', x: 550, y: 230, cards: ['1', 'N'], total: ['TOURNAMENT'] },
  { name: 'Sponsors', a: 'TOURNAMENT', b: 'SPONSOR', x: 1150, y: 230, cards: ['M', 'N'], attributes: ['Amount'] },
  { name: 'Registers', a: 'TEAM', b: 'TOURNAMENT', x: 550, y: 505, cards: ['M', 'N'], attributes: ['Registration_Date', 'Status'] },
  { name: 'Contains', a: 'TOURNAMENT', b: 'MATCHES', x: 850, y: 505, cards: ['1', 'N'], total: ['MATCHES'] },
  { name: 'Officiates', a: 'REFEREE', b: 'MATCHES', x: 1150, y: 800, cards: ['1', 'N'], total: ['MATCHES'] },
  { name: 'Competes_In', a: 'TEAM', b: 'MATCHES', x: 550, y: 800, cards: ['M', 'N'], total: ['MATCHES'], attributes: ['Score', 'Is_Winner'] },
  { name: 'Plays_For', a: 'TEAM', b: 'PLAYER', x: 330, y: 1085, cards: ['1', 'N'], total: ['PLAYER'] },
  { name: 'Plays_In', a: 'PLAYER', b: 'MATCHES', x: 850, y: 1085, cards: ['M', 'N'], attributes: ['Points_Scored', 'Assists', 'Rating'] },
  { name: 'Awards', a: 'TOURNAMENT', b: 'PRIZE', x: 1740, y: 1085, cards: ['1', 'N'], total: ['PRIZE'], identifying: true, via: [1820, 25] }
];

export const tablePositions: Record<string, [number, number]> = {
  GAME: [70, 70], TOURNAMENT: [510, 70], SPONSORSHIP: [950, 70], SPONSOR: [1390, 70],
  REGISTRATION: [70, 570], MATCHES: [510, 570], PRIZE: [950, 570], REFEREE: [1390, 570],
  TEAM: [70, 1070], MATCH_TEAM: [510, 1070], PLAYER_STATS: [950, 1070], PLAYER: [1390, 1070]
};
