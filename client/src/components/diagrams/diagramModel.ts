import source from './defenseSql.json';

export const schemaTables = source.tables;
export const schemaEdges = schemaTables.flatMap(table =>
  table.foreignKeys.map(fk => ({ ...fk, source: table.name, id: fk.name }))
);
export { source as defenseSql };

export type ConceptAttribute = {
  name: string;
  pk?: boolean;
  partial?: boolean;
  derived?: boolean;
  children?: string[];
};

export type ConceptEntity = {
  name: string;
  x: number;
  y: number;
  weak?: boolean;
  group: 'tournaments' | 'matches' | 'teams';
  attributes: ConceptAttribute[];
  rules: string[];
};

const attrs = (...names: string[]): ConceptAttribute[] =>
  names.map(name => ({ name }));

// Spacious horizontal layout (canvas: 2240 x 1540) to prevent any overlapping ovals or labels.
export const entities: ConceptEntity[] = [
  {
    name: 'Game',
    x: 260,
    y: 260,
    group: 'tournaments',
    attributes: [
      { name: 'Game_ID', pk: true },
      ...attrs('Title', 'Genre', 'Publisher')
    ],
    rules: [
      'Strong entity with independent primary key Game_ID.',
      'A game may host zero or many tournaments (partial participation in is played in).',
      'Each tournament references exactly one game (NOT NULL Game_ID).'
    ]
  },
  {
    name: 'Tournament',
    x: 960,
    y: 260,
    group: 'tournaments',
    attributes: [
      { name: 'Tournament_ID', pk: true },
      ...attrs('Name', 'Start_Date', 'End_Date', 'Status'),
      { name: 'Duration_Days', derived: true },
      ...attrs('Location', 'Registration_Fee')
    ],
    rules: [
      'Mandatory participation in is played in (Game_ID NOT NULL).',
      'Duration_Days is a derived attribute calculated as DATEDIFF(DAY, Start_Date, End_Date) — not stored.',
      'CHECK constraints enforce End_Date >= Start_Date and Registration_Fee >= 0.',
      "Status defaults to 'Upcoming' and allows 'Upcoming', 'Ongoing', or 'Finished'."
    ]
  },
  {
    name: 'Sponsor',
    x: 1680,
    y: 260,
    group: 'tournaments',
    attributes: [
      { name: 'Sponsor_ID', pk: true },
      ...attrs('Name', 'Industry', 'Sponsor_Type')
    ],
    rules: [
      'Strong entity storing corporate sponsors of tournaments.',
      'Sponsorship is an M:N relationship carrying Amount.',
      "Sponsor_Type allows 'Gold', 'Silver', or 'Bronze'."
    ]
  },
  {
    name: 'Team',
    x: 260,
    y: 800,
    group: 'teams',
    attributes: [
      { name: 'Team_ID', pk: true },
      ...attrs('Name', 'Country', 'Founded_Date')
    ],
    rules: [
      'Strong entity representing competing esports organizations.',
      'ALTER TABLE adds UNIQUE(Name) and upgrades Name/Country to NVARCHAR.',
      'Partial participation in has, Registration, and Match_Team.'
    ]
  },
  {
    name: 'Matches',
    x: 960,
    y: 800,
    group: 'matches',
    attributes: [
      { name: 'Match_ID', pk: true },
      ...attrs('Match_Date', 'Stage', 'Format')
    ],
    rules: [
      'Total participation in contains (one Tournament), officiates (one Referee), and Match_Team.',
      'Format stores Best-of count: 1, 3, or 5.',
      "Stage allows 'Group Stage', 'Quarter Final', 'Semi Final', or 'Final'."
    ]
  },
  {
    name: 'Referee',
    x: 1680,
    y: 800,
    group: 'matches',
    attributes: [
      { name: 'Referee_ID', pk: true },
      ...attrs('Full_Name', 'License_Level', 'Country')
    ],
    rules: [
      'Strong entity representing match officials.',
      'One referee may officiate many matches; each match has exactly one referee.',
      "License_Level allows 'Local', 'National', or 'International'."
    ]
  },
  {
    name: 'Player',
    x: 260,
    y: 1290,
    group: 'teams',
    attributes: [
      { name: 'Player_ID', pk: true },
      ...attrs('Birth_Date'),
      { name: 'Age', derived: true },
      ...attrs('Salary', 'Nickname', 'Email'),
      { name: 'Name', children: ['First_Name', 'Last_Name'] }
    ],
    rules: [
      'Total participation in has: every player belongs to exactly one Team (Team_ID NOT NULL).',
      'Composite attribute Name splits into stored columns First_Name and Last_Name.',
      'Derived attribute Age is calculated from Birth_Date in queries — never stored.',
      'Email is UNIQUE NOT NULL; Salary CHECK (Salary > 0).'
    ]
  },
  {
    name: 'Prize',
    x: 1680,
    y: 1290,
    weak: true,
    group: 'tournaments',
    attributes: [
      { name: 'Placement', partial: true },
      ...attrs('Amount')
    ],
    rules: [
      'Weak entity (double rectangle): cannot exist without an owner Tournament.',
      'Partial key Placement (dashed underline); SQL composite PK = (Tournament_ID, Placement).',
      'Total participation in identifying relationship awards (double diamond).',
      'ON DELETE CASCADE removes owned Prize rows when their Tournament is deleted.'
    ]
  }
];

export type ConceptRelationship = {
  name: string;
  a: string;
  b: string;
  x: number;
  y: number;
  cards: [string, string];
  total?: string[];
  identifying?: boolean;
  attributes?: string[];
  via?: [number, number];
};

// Exact 9 relationships with exact names, cardinalities, and participation lines.
export const relationships: ConceptRelationship[] = [
  { name: 'is played in', a: 'Game', b: 'Tournament', x: 580, y: 260, cards: ['1', 'N'], total: ['Tournament'] },
  { name: 'Sponsorship', a: 'Tournament', b: 'Sponsor', x: 1320, y: 260, cards: ['M', 'N'], attributes: ['Amount'] },
  { name: 'awards', a: 'Tournament', b: 'Prize', x: 1995, y: 980, cards: ['1', 'N'], total: ['Prize'], identifying: true, via: [2040, 260] },
  { name: 'contains', a: 'Tournament', b: 'Matches', x: 960, y: 530, cards: ['1', 'N'], total: ['Matches'] },
  { name: 'officiates', a: 'Matches', b: 'Referee', x: 1320, y: 800, cards: ['N', '1'], total: ['Matches'] },
  { name: 'Registration', a: 'Tournament', b: 'Team', x: 580, y: 530, cards: ['M', 'N'], attributes: ['Registration_Date', 'Status'] },
  { name: 'Match_Team', a: 'Team', b: 'Matches', x: 600, y: 800, cards: ['N', 'M'], total: ['Matches'], attributes: ['Score', 'Is_Winner'] },
  { name: 'Player_Stats', a: 'Matches', b: 'Player', x: 960, y: 1120, cards: ['M', 'N'], attributes: ['Points_Scored', 'Rating', 'Assists'] },
  { name: 'has', a: 'Team', b: 'Player', x: 260, y: 1050, cards: ['1', 'N'], total: ['Player'] }
];

export const tablePositions: Record<string, [number, number]> = {
  GAME: [70, 70],
  TOURNAMENT: [510, 70],
  SPONSORSHIP: [950, 70],
  SPONSOR: [1390, 70],
  REGISTRATION: [70, 560],
  MATCHES: [510, 560],
  PRIZE: [950, 560],
  REFEREE: [1390, 560],
  TEAM: [70, 1040],
  MATCH_TEAM: [510, 1040],
  PLAYER_STATS: [950, 1040],
  PLAYER: [1390, 1040]
};
