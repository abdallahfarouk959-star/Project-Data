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

// The diagram is grouped into a compact three-row layout for projector-sized labels.
export const entities: ConceptEntity[] = [
  {
    name: 'Game',
    x: 500,
    y: 300,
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
    x: 1600,
    y: 300,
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
    x: 2700,
    y: 300,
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
    x: 500,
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
    x: 1600,
    y: 800,
    group: 'matches',
    attributes: [
      { name: 'Match_ID', pk: true },
      ...attrs('Match_Date', 'Stage', 'Format')
    ],
    rules: [
      'Total participation in contains (one Tournament) and officiates (one Referee).',
      'Partial participation in Match_Team (a match may have no team assignments recorded).',
      'Format stores Best-of count: 1, 3, or 5.',
      "Stage allows 'Group Stage', 'Quarter Final', 'Semi Final', or 'Final'."
    ]
  },
  {
    name: 'Referee',
    x: 2700,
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
    x: 700,
    y: 1350,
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
    x: 2700,
    y: 1600,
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
};

const midpointRelationship = (
  relationship: Omit<ConceptRelationship, 'x' | 'y'>
): ConceptRelationship => {
  const a = entities.find(entity => entity.name === relationship.a);
  const b = entities.find(entity => entity.name === relationship.b);
  if (!a || !b) throw new Error(`Unknown entity in relationship "${relationship.name}"`);
  return {
    ...relationship,
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2
  };
};

export const relationships: ConceptRelationship[] = [
  midpointRelationship({ name: 'is played in', a: 'Game', b: 'Tournament', cards: ['1', 'N'], total: ['Tournament'] }),
  midpointRelationship({ name: 'Sponsorship', a: 'Tournament', b: 'Sponsor', cards: ['M', 'N'], attributes: ['Amount'] }),
  midpointRelationship({ name: 'awards', a: 'Tournament', b: 'Prize', cards: ['1', 'N'], total: ['Prize'], identifying: true }),
  midpointRelationship({ name: 'contains', a: 'Tournament', b: 'Matches', cards: ['1', 'N'], total: ['Matches'] }),
  midpointRelationship({ name: 'officiates', a: 'Matches', b: 'Referee', cards: ['N', '1'], total: ['Matches'] }),
  midpointRelationship({ name: 'Registration', a: 'Tournament', b: 'Team', cards: ['M', 'N'], attributes: ['Registration_Date', 'Status'] }),
  midpointRelationship({ name: 'Match_Team', a: 'Team', b: 'Matches', cards: ['N', 'M'], attributes: ['Score', 'Is_Winner'] }),
  midpointRelationship({ name: 'Player_Stats', a: 'Matches', b: 'Player', cards: ['M', 'N'], attributes: ['Points_Scored', 'Rating', 'Assists'] }),
  midpointRelationship({ name: 'has', a: 'Team', b: 'Player', cards: ['1', 'N'], total: ['Player'] })
];

export const tablePositions: Record<string, [number, number]> = {
  GAME: [60, 50],
  TOURNAMENT: [570, 50],
  SPONSOR: [1080, 50],
  SPONSORSHIP: [1590, 50],
  REGISTRATION: [60, 440],
  MATCHES: [570, 440],
  PRIZE: [1080, 440],
  REFEREE: [1590, 440],
  TEAM: [60, 830],
  PLAYER: [570, 830],
  MATCH_TEAM: [1080, 830],
  PLAYER_STATS: [1590, 830]
};
