import { DecryptedText } from '../motion/DecryptedText';
import { lazy, ReactNode, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { Health } from '../../api';
import { Badge } from '../../ui';
import { ChromaSpotlightCard } from '../motion/ChromaSpotlightCard';
import { CountUpMetric } from '../motion/CountUpMetric';
import { SlidingChromaTabs } from '../motion/SlidingChromaTabs';
const InteractiveErdCanvas = lazy(() => import('../diagrams/InteractiveErdCanvas').then(m => ({ default: m.InteractiveErdCanvas })));
const InteractiveSchemaCanvas = lazy(() => import('../diagrams/InteractiveSchemaCanvas').then(m => ({ default: m.InteractiveSchemaCanvas })));
import { defenseSql, schemaTables } from '../diagrams/diagramModel';
import { LiveQuerySlide } from './LiveQuerySlide';
import { TeamRosterSlide } from './TeamRosterSlide';
import { SqlCodeBlock } from './SqlCodeBlock';

export const defenseSlides = [
  {
    label: 'Cover',
    section: 'DATABASE SYSTEMS — PRACTICAL LAB PROJECT',
    title: 'Esports Tournament Management System',
    subtitle: 'Database Systems — Practical Lab Project | Conceptual Design (ERD), Relational Mapping & Microsoft SQL Server Implementation'
  },
  {
    label: 'Introduction',
    section: 'THE MINI-WORLD',
    title: 'Introduction — The Mini-World',
    subtitle: 'Modeling competitive esports tournaments, teams, players, referees, matches, sponsors, and prize pools from scratch.'
  },
  {
    label: 'System Objectives',
    section: 'DESIGN INTENT',
    title: 'System Objectives',
    subtitle: 'Five core goals guiding our relational database design and SQL Server implementation.'
  },
  {
    label: 'System Scope',
    section: 'BOUNDARIES',
    title: 'System Scope',
    subtitle: 'Clear separation between relational database operations and external platform services.'
  },
  {
    label: 'ERD Concepts',
    section: 'PHASE 2 // CONCEPTUAL DESIGN',
    title: 'Conceptual Design Rules (ERD Concepts)',
    subtitle: 'Chen notation elements used to capture structure, keys, cardinalities, and participation.'
  },
  {
    label: 'Interactive Chen ERD',
    section: 'PHASE 2 // CONCEPTUAL DESIGN',
    title: 'Interactive Chen ERD',
    subtitle: '7 strong entities · 1 weak entity (Prize) · 9 relationships · zoom, pan, and inspect.'
  },
  {
    label: 'Relational Mapping',
    section: 'PHASE 3 // LOGICAL DESIGN',
    title: 'Relational Mapping Rules',
    subtitle: 'Transforming our conceptual Chen ERD into a normalized 12-table relational schema.'
  },
  {
    label: 'Interactive Schema',
    section: 'PHASE 3 // LOGICAL DESIGN',
    title: 'Interactive Relational Schema (12 Tables)',
    subtitle: 'Underlined PKs · composite keys · (FK) references · hover or click to trace connectors.'
  },
  {
    label: 'SQL Server Overview',
    section: 'PHASE 4 // IMPLEMENTATION',
    title: 'SQL Server Implementation Overview',
    subtitle: 'Physical implementation in Microsoft SQL Server (SSMS) across DDL, DML, and DQL.'
  },
  {
    label: 'DDL Concepts',
    section: 'PHASE 4 // DDL',
    title: 'DDL — Data Definition Language',
    subtitle: 'Creating the database schema, SQL Server data types, integrity constraints, and ALTER TABLE.'
  },
  {
    label: 'DDL Code Showcase',
    section: 'PHASE 4 // DDL',
    title: 'DDL Code Showcase',
    subtitle: 'Exact CREATE TABLE, constraints, and ALTER TABLE excerpts from Project_Final_v3.sql.'
  },
  {
    label: 'DML Concepts',
    section: 'PHASE 4 // DML',
    title: 'DML — Data Manipulation Language',
    subtitle: 'Authoring realistic test records via INSERT INTO in PK→FK order, plus UPDATE and DELETE.'
  },
  {
    label: 'DML Code Showcase',
    section: 'PHASE 4 // DML',
    title: 'DML Code Showcase',
    subtitle: 'Real INSERT INTO, UPDATE ... WHERE, and DELETE ... WHERE statements from Project_Final_v3.sql.'
  },
  {
    label: 'DQL Coverage',
    section: 'PHASE 4 // DQL',
    title: 'DQL — Data Query Language Coverage',
    subtitle: 'Complete query coverage across filtering, sorting, aggregations, joins, and subqueries.'
  },
  {
    label: 'DQL Showcase',
    section: 'PHASE 4 // DQL',
    title: 'DQL Interactive Queries Showcase',
    subtitle: 'Explore and execute real SELECT queries from Project_Final_v3.sql by category.'
  },
  {
    label: 'Team Members',
    section: 'PROJECT TEAM',
    title: 'Team Members',
    subtitle: 'EELU — Computers & Information Technology · Level 2 · Database Systems.'
  },
  {
    label: 'Thank You & Demo',
    section: 'QUESTIONS & LIVE DEMO',
    title: 'Thank You',
    subtitle: 'Ready for live Microsoft SQL Server (SSMS) execution and system walkthrough.'
  }
];

function Card({ index, title, children, className = '' }: { index: string; title: string; children: ReactNode; className?: string }) {
  return (
    <ChromaSpotlightCard className={`academic-card ${className}`}>
      <span className="academic-card-index">{index} //</span>
      <h2><DecryptedText text={title} /></h2>
      <div className="academic-card-body">{children}</div>
    </ChromaSpotlightCard>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="academic-list">
      {items.map(item => <li key={item}>{item}</li>)}
    </ul>
  );
}

const getTableDdl = (name: string) =>
  schemaTables.find(t => t.name === name)?.ddl ?? '';

const ddlTabs = [
  {
    id: 'core',
    label: 'Core Tables',
    title: 'TOURNAMENT · PLAYER · PRIZE',
    code: `${getTableDdl('PLAYER')}\n\n${getTableDdl('TOURNAMENT')}`,
    notes: [
      'Parent PK tables (GAME, TEAM, REFEREE, SPONSOR) are created first.',
      'PLAYER enforces UNIQUE NOT NULL Email and CHECK (Salary > 0).',
      'TOURNAMENT enforces End_Date >= Start_Date, Registration_Fee >= 0, and DEFAULT \'Upcoming\'.',
      'Age and Duration_Days are derived in queries — never stored.'
    ]
  },
  {
    id: 'junction',
    label: 'Junction Tables',
    title: 'REGISTRATION · MATCH_TEAM · PLAYER_STATS',
    code: `${getTableDdl('REGISTRATION')}\n\n${getTableDdl('PLAYER_STATS')}`,
    notes: [
      'Each M:N relationship becomes a junction table with a composite PRIMARY KEY.',
      'REGISTRATION uses DEFAULT GETDATE() for Registration_Date and CHECK on Status.',
      'PLAYER_STATS enforces Rating BETWEEN 0 AND 10 and non-negative points/assists.',
      'Composite PKs prevent duplicate (Player_ID, Match_ID) or (Team_ID, Tournament_ID) pairs.'
    ]
  },
  {
    id: 'constraints',
    label: 'Constraints & ALTER TABLE',
    title: 'PRIZE (Weak Entity) & ALTER TABLE TEAM',
    code: `${getTableDdl('PRIZE')}\n\n-- PART 2: DDL - ALTER TABLE\n${defenseSql.alter}`,
    notes: [
      'PRIZE uses composite PK (Tournament_ID, Placement) with Placement IN (1, 2, 3).',
      'ON DELETE CASCADE removes owned prize rows if their parent tournament is deleted.',
      'ALTER TABLE upgrades TEAM.Name and TEAM.Country to NVARCHAR.',
      'ADD CONSTRAINT team_name_uq UNIQUE (Name) prevents duplicate team names.'
    ]
  }
];

function DdlShowcase() {
  const [selected, setSelected] = useState(0);
  const current = ddlTabs[selected];
  return (
    <div className="code-showcase">
      <SlidingChromaTabs activeKey={selected} className="showcase-tabs">
        {ddlTabs.map((tab, index) => (
          <button key={tab.id} className={selected === index ? 'active' : ''} onClick={() => setSelected(index)}>
            0{index + 1} // {tab.label}
          </button>
        ))}
      </SlidingChromaTabs>
      <div className="showcase-content">
        <SqlCodeBlock code={current.code} label={current.title} />
        <div className="showcase-notes">
          <div className="eyebrow">INTEGRITY CONTRACT</div>
          <h3>{current.label}</h3>
          <List items={current.notes} />
          <div className="source-citation">
            SOURCE // Project_Final_v3.sql<br />
            PART 1 &amp; PART 2: DDL
          </div>
        </div>
      </div>
    </div>
  );
}

function DmlShowcase() {
  const entries = defenseSql.dml;
  const [selected, setSelected] = useState(0);
  const noteSets = [
    [
      'Multi-row INSERT INTO populates all 5 game titles first.',
      'Parent tables (GAME, TEAM, REFEREE, SPONSOR) are loaded before FK child tables.',
      'IDENTITY(1,1) automatically assigns sequential Game_ID values.'
    ],
    [
      'Team-authored realistic test data: 18 player rows linked via Team_ID.',
      'Every row satisfies NOT NULL, UNIQUE Email, and CHECK (Salary > 0).',
      'Age is omitted from INSERT because it is derived from Birth_Date in DQL.'
    ],
    [
      'UPDATE targets exactly one record using WHERE Player_ID = 1.',
      'New salary (5500) is validated against the CHECK (Salary > 0) constraint.',
      'Prevents accidental mass updates across the PLAYER table.'
    ],
    [
      'DELETE targets a single composite key pair in REGISTRATION.',
      'Uses both Team_ID = 3 AND Tournament_ID = 3 in the WHERE clause.',
      'Demonstrates safe, targeted removal of a junction-table record.'
    ]
  ];
  return (
    <div className="code-showcase">
      <SlidingChromaTabs activeKey={selected} className="showcase-tabs">
        {entries.map((item, index) => (
          <button key={item.title} className={selected === index ? 'active' : ''} onClick={() => setSelected(index)}>
            0{index + 1} // {item.title}
          </button>
        ))}
      </SlidingChromaTabs>
      <div className="showcase-content">
        <SqlCodeBlock code={entries[selected].code} label={entries[selected].title} />
        <div className="showcase-notes">
          <div className="eyebrow">DATA MANIPULATION</div>
          <h3>{entries[selected].title}</h3>
          <List items={noteSets[selected]} />
          <div className="source-citation">
            SOURCE // Project_Final_v3.sql<br />
            PART 3, 4 &amp; 5: DML
          </div>
        </div>
      </div>
    </div>
  );
}

function DatabaseOverview({ health, loading, error, mode }: { health?: Health; loading: boolean; error: string; mode: string }) {
  const ready = mode === 'demo' || health?.connected;
  return (
    <div className="sql-overview-slide">
      <div className="architecture-bridge">
        <div>
          <span>01 // DDL</span>
          <strong>Define Schema</strong>
          <small>CREATE DATABASE · 12 Tables · Constraints</small>
        </div>
        <b>→</b>
        <div>
          <span>02 // DML</span>
          <strong>Populate &amp; Maintain</strong>
          <small>Parent PK → Child FK INSERTs · UPDATE · DELETE</small>
        </div>
        <b>→</b>
        <div>
          <span>03 // DQL</span>
          <strong>Query &amp; Analyze</strong>
          <small>Filtering · Aggregates · JOINs · Subqueries</small>
        </div>
      </div>
      <div className="academic-grid three">
        <Card index="ORDER" title="Strict Execution Order">
          <p>Parent PK tables (GAME, TEAM, REFEREE, SPONSOR) are created and seeded before child FK tables and junction tables.</p>
        </Card>
        <Card index="ENV" title="Microsoft SQL Server">
          <p>Script runs cleanly end-to-end inside SQL Server Management Studio (SSMS) on <code>EsportsTournamentDB_Reviewed</code>.</p>
        </Card>
        <Card index="DATA" title="Custom Test Records">
          <p>All records were authored directly by our team using <code>INSERT INTO</code> statements (5–10+ rows per core entity).</p>
        </Card>
      </div>
      <div className="database-live-block">
        <div className="database-live-header">
          <div className="eyebrow">ACTIVE DATABASE / {mode === 'demo' ? 'IN-MEMORY DEMO' : 'LIVE SQL SERVER'}</div>
          <Badge tone={ready ? 'mint' : 'red'}>{loading ? 'CHECKING' : ready ? 'READY' : 'OFFLINE'}</Badge>
        </div>
        {loading ? (
          <p>Reading database table counts…</p>
        ) : error || !ready ? (
          <p className="database-unavailable">{error || 'SQL Server is offline. Showing reference script architecture.'}</p>
        ) : (
          <div className="live-table-counts">
            {health?.tables.map(table => (
              <span key={table.Table_Name}>
                {table.Table_Name}
                <b><CountUpMetric value={table.Row_Count} /></b>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function DefenseSlideContent({ slide, health, healthLoading, healthError, mode }: { slide: number; health?: Health; healthLoading: boolean; healthError: string; mode: string }) {
  switch (slide) {
    case 0:
      return (
        <div className="cover-content">
          <div className="cover-course">
            EELU — COMPUTERS &amp; INFORMATION TECHNOLOGY <span>[ PRACTICAL LAB ]</span>
          </div>
          <p className="cover-statement">
            An academic Database Systems project built from scratch in Microsoft SQL Server (SSMS),<br />
            covering conceptual Chen ERD design, 12-table relational mapping, and complete DDL / DML / DQL execution.
          </p>
          <div className="cover-tech">
            <span>Microsoft SQL Server (SSMS)</span>
            <span><CountUpMetric value={12} /> Tables</span>
            <span><CountUpMetric value={8} /> Entities</span>
            <span>10+ SQL Queries</span>
          </div>
          <div className="cover-footer">
            <span>SOURCE SCRIPT: Project_Final_v3.sql</span>
            <span>DATABASE: EsportsTournamentDB_Reviewed</span>
          </div>
          <div className="closing-ribbon" aria-hidden="true"><i /><i /><i /><i /></div>
        </div>
      );

    case 1:
      return (
        <>
          <div className="academic-lead">
            Our mini-world models a complete esports tournament ecosystem — managing games, tournaments, teams, players, referees, matches, sponsors, and prize pools inside a single consistent relational database.
          </div>
          <div className="workflow-strip">
            <div><span>PHASE 01</span><strong>System Analysis</strong><small>Mini-world rules &amp; scope</small></div>
            <b>→</b>
            <div><span>PHASE 02</span><strong>Conceptual ERD</strong><small>Chen entities &amp; diamonds</small></div>
            <b>→</b>
            <div><span>PHASE 03</span><strong>Relational Mapping</strong><small>12 normalized tables &amp; keys</small></div>
            <b>→</b>
            <div><span>PHASE 04</span><strong>SQL Server</strong><small>DDL · DML · DQL in SSMS</small></div>
          </div>
          <div className="academic-grid three">
            <Card index="01" title="Competition Lifecycle">
              <List items={['Games host structured tournaments', 'Teams register with approval statuses', 'Matches follow Bo1 / Bo3 / Bo5 formats']} />
            </Card>
            <Card index="02" title="People & Roles">
              <List items={['Players belong to one competing team', 'Referees hold license levels & officiate', 'Individual player stats per match']} />
            </Card>
            <Card index="03" title="Custom Academic Data">
              <List items={['Schema engineered from scratch', 'Realistic test data authored via INSERT', 'No external dataset ingestion']} />
            </Card>
          </div>
        </>
      );

    case 2:
      return (
        <div className="academic-grid objectives-grid">
          {[
            ['Centralize game catalogs & tournament schedules', 'Maintain one structured repository linking every esports tournament to its game title, dates, location, fee, and status.'],
            ['Organize teams, player rosters & salaries', 'Track team foundations, mandatory player membership, composite player names, contact emails, and payroll records.'],
            ['Track registrations, sponsorships & prize pools', 'Manage team approval workflows, corporate sponsor contributions, and placement-based tournament prize distributions.'],
            ['Record multi-format match results & player stats', 'Capture Bo1 / Bo3 / Bo5 match scores, winners, assigned referees, and per-match player points, assists, and ratings.'],
            ['Enforce integrity & eliminate redundancy', 'Apply primary keys, foreign keys, CHECK constraints, UNIQUE indexes, and derived attributes to guarantee reliable data.']
          ].map(([title, text], index) => (
            <Card key={title} index={String(index + 1).padStart(2, '0')} title={title}>
              <p>{text}</p>
            </Card>
          ))}
        </div>
      );

    case 3:
      return (
        <div className="academic-grid scope-grid">
          <Card index="IN" title="In Scope" className="scope-in">
            <List items={[
              'Tournament scheduling & status tracking',
              'Team registration approval workflows',
              'Referee assignments & license levels',
              'Bo1 / Bo3 / Bo5 match scorecards',
              'Individual player performance statistics',
              'Sponsorship & prize pool accounting'
            ]} />
          </Card>
          <Card index="OUT" title="Out of Scope" className="scope-out">
            <List items={[
              'Live video streaming infrastructure',
              'Real-time in-game telemetry APIs',
              'Automated payment gateway checkout',
              'Public event ticket sales & seating'
            ]} />
            <p className="academic-footnote">
              Financial figures are recorded and analyzed in SQL Server; external payment processing and broadcast systems are outside the database boundary.
            </p>
          </Card>
        </div>
      );

    case 4:
      return (
        <div className="academic-grid three">
          <Card index="01" title="7 Strong Entities">
            <p><code>Game</code>, <code>Tournament</code>, <code>Sponsor</code>, <code>Matches</code>, <code>Referee</code>, <code>Team</code>, and <code>Player</code> each have an independent primary key.</p>
            <Badge tone="cyan">SINGLE RECTANGLE</Badge>
          </Card>
          <Card index="02" title="1 Weak Entity (Prize)">
            <p><code>Prize</code> depends on <code>Tournament</code> for existence. <code>Placement</code> is its partial key (dashed underline), paired via identifying diamond <code>awards</code>.</p>
            <Badge tone="red">DOUBLE RECTANGLE</Badge>
          </Card>
          <Card index="03" title="Composite Attribute">
            <p><code>Player.Name</code> decomposes into atomic attributes <code>First_Name</code> and <code>Last_Name</code> so names are cleanly queried and sorted.</p>
            <code>Name → First_Name, Last_Name</code>
          </Card>
          <Card index="04" title="Derived Attributes">
            <p><code>Player.Age</code> (from <code>Birth_Date</code>) and <code>Tournament.Duration_Days</code> (from start/end dates) are calculated in queries — never stored.</p>
            <Badge tone="mint">DASHED OVAL</Badge>
          </Card>
          <Card index="05" title="Cardinality (1:N & M:N)">
            <p>Five <code>1:N</code> relationships place FKs on the <code>N</code> side. Four <code>M:N</code> relationships (<code>Sponsorship</code>, <code>Registration</code>, <code>Match_Team</code>, <code>Player_Stats</code>) carry attributes.</p>
            <Badge tone="violet">9 RELATIONSHIPS</Badge>
          </Card>
          <Card index="06" title="Total vs. Partial Participation">
            <p>Double lines enforce mandatory links: every <code>Tournament</code> has a <code>Game</code>, every <code>Player</code> a <code>Team</code>, every <code>Match</code> a <code>Tournament</code> &amp; <code>Referee</code>, and every <code>Prize</code> a <code>Tournament</code>.</p>
          </Card>
        </div>
      );

    case 5:
      return (
        <Suspense fallback={<div className="route-loading">LOADING INTERACTIVE CHEN ERD...</div>}>
          <InteractiveErdCanvas />
        </Suspense>
      );

    case 6:
      return (
        <div className="mapping-steps">
          {[
            ['Strong Entities → Base Tables', 'Each of the 7 strong entities maps directly to a table with its own primary key (GAME, TOURNAMENT, SPONSOR, MATCHES, REFEREE, TEAM, PLAYER).'],
            ['1:N Relationships → Foreign Keys', 'Place the primary key of the 1-side as a foreign key on the N-side (e.g., Game_ID in TOURNAMENT, Team_ID in PLAYER, Tournament_ID & Referee_ID in MATCHES).'],
            ['Weak Entity (Prize) → Composite PK', 'PRIZE combines the owner FK (Tournament_ID) with its partial key (Placement) into composite PK (Tournament_ID, Placement) with ON DELETE CASCADE.'],
            ['4 M:N Relationships → Junction Tables', 'Registration, Match_Team, Player_Stats, and Sponsorship become junction tables with composite PKs plus their relationship attributes.'],
            ['Composite & Derived Attributes', 'Flatten Player.Name into First_Name and Last_Name columns. Exclude Age and Duration_Days from storage — compute them dynamically via DATEDIFF in SQL.']
          ].map(([title, text], index) => (
            <Card key={title} index={String(index + 1).padStart(2, '0')} title={title}>
              <p>{text}</p>
            </Card>
          ))}
        </div>
      );

    case 7:
      return (
        <Suspense fallback={<div className="route-loading">LOADING INTERACTIVE SCHEMA...</div>}>
          <InteractiveSchemaCanvas />
        </Suspense>
      );

    case 8:
      return <DatabaseOverview health={health} loading={healthLoading} error={healthError} mode={mode} />;

    case 9:
      return (
        <>
          <div className="academic-grid four">
            {[
              ['CREATE DATABASE', 'Initializes EsportsTournamentDB_Reviewed cleanly in SSMS.'],
              ['CREATE TABLE', 'Declares all 12 tables with columns, IDENTITY keys, and FKs.'],
              ['Data Types', 'INT, VARCHAR, NVARCHAR, DATE, DECIMAL(10,2), and BIT.'],
              ['ALTER TABLE', 'Upgrades TEAM column types and adds UNIQUE constraint on Name.']
            ].map(([title, text], index) => (
              <Card key={title} index={`0${index + 1}`} title={title}><p>{text}</p></Card>
            ))}
          </div>
          <div className="constraint-matrix">
            {[
              ['PRIMARY KEY', 'Unique, non-null identity (including composite PKs on weak & junction tables).'],
              ['FOREIGN KEY', 'Referential integrity linking every child row to a valid parent key.'],
              ['NOT NULL', 'Prevents missing mandatory values such as titles, dates, and team links.'],
              ['UNIQUE', 'Prevents duplicate PLAYER.Email and TEAM.Name values.'],
              ['CHECK', 'Enforces Salary > 0, Prize Amount > 0, Rating BETWEEN 0 AND 10, End_Date >= Start_Date.'],
              ['DEFAULT', "Assigns Status = 'Upcoming' and Registration_Date = GETDATE() automatically."]
            ].map(([title, text]) => (
              <div key={title}>
                <Badge tone={title === 'CHECK' ? 'violet' : title === 'UNIQUE' ? 'mint' : 'cyan'}>{title}</Badge>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </>
      );

    case 10:
      return <DdlShowcase />;

    case 11:
      return (
        <>
          <div className="academic-grid three">
            <Card index="01" title="INSERT INTO (PK → FK)">
              <p>Our team authored realistic esports test records (5–10+ rows per main table) directly inside <code>Project_Final_v3.sql</code> — no external dataset imports.</p>
              <Badge tone="cyan">DEPENDENCY ORDER</Badge>
            </Card>
            <Card index="02" title="UPDATE ... WHERE">
              <p>Targeted salary adjustment for a single player using <code>WHERE Player_ID = 1</code>, automatically re-checked against <code>Salary &gt; 0</code>.</p>
              <Badge tone="violet">PRECISION EDIT</Badge>
            </Card>
            <Card index="03" title="DELETE ... WHERE">
              <p>Demonstrates removing a single registration using a composite predicate: <code>WHERE Team_ID = 3 AND Tournament_ID = 3</code>.</p>
              <Badge tone="red">SAFE REMOVAL</Badge>
            </Card>
          </div>
          <div className="academic-banner">
            <strong>Realistic academic test dataset built from scratch.</strong>
            <span>5 GAMES · 6 TEAMS · 5 REFEREES · 5 SPONSORS · 18 PLAYERS · 6 TOURNAMENTS · 19 MATCHES</span>
          </div>
        </>
      );

    case 12:
      return <DmlShowcase />;

    case 13:
      return (
        <div className="academic-grid dql-coverage-grid">
          {[
            ['Filtering', 'WHERE, AND / OR, BETWEEN, IN, and LIKE for targeted lookups by stage, date range, location, and title pattern.', 'cyan'],
            ['Sorting & Uniqueness', 'ORDER BY, DISTINCT, and TOP to rank records, eliminate duplicate pairs, and isolate top/youngest entries.', 'mint'],
            ['Aggregations', 'COUNT, SUM, AVG, MAX, and MIN combined with GROUP BY and HAVING to summarize payroll, matches, and close scores.', 'violet'],
            ['Multi-Table JOINs', 'INNER JOIN (up to 5 tables) and LEFT JOIN to combine tournaments, games, champions, referees, and prizes.', 'cyan'],
            ['Subqueries', 'Scalar MAX subquery, correlated per-team max salary, IN champion filter, and nested HAVING above-average pools.', 'red']
          ].map(([title, text, tone], index) => (
            <Card key={title} index={`0${index + 1}`} title={title}>
              <p>{text}</p>
              <Badge tone={tone as 'cyan' | 'mint' | 'violet' | 'red'}>SQL SERVER DQL</Badge>
            </Card>
          ))}
        </div>
      );

    case 14:
      return <LiveQuerySlide />;

    case 15:
      return <TeamRosterSlide />;

    case 16:
      return (
        <div className="closing-slide">
          <p className="closing-statement">
            Esports Tournament Management System is ready.<br />
            Let&apos;s begin the live Microsoft SQL Server (SSMS) &amp; GUI walkthrough.
          </p>
          <div className="demo-launch-grid">
            {[
              { title: 'Overview Dashboard', path: '/', label: 'SYSTEM SUMMARY' },
              { title: 'Record Match Workflow', path: '/matches?new=1', label: 'TRANSACTION DEMO' },
              { title: 'Live SQL Explorer', path: '/sql-lab', label: 'INTERACTIVE DQL' }
            ].map((item, index) => (
              <Link className="demo-launch-card" to={item.path} key={item.path}>
                <span>0{index + 1} // {item.label}</span>
                <h2>{item.title}</h2>
                <strong>OPEN →</strong>
              </Link>
            ))}
          </div>
          <div className="closing-ribbon" aria-hidden="true"><i /><i /><i /><i /></div>
          <p className="academic-footnote">EELU — Computers &amp; Information Technology · Database Systems Practical Lab Project</p>
        </div>
      );

    default:
      return null;
  }
}
