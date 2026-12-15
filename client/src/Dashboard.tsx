import { Link } from 'react-router-dom';
import './home.css';

const lifecycleSteps = [
  {
    step: '01 // Mini-World & Rules',
    title: 'Domain & Business Rules',
    description: '13 business rules governing eligibility, formats, and integrity.'
  },
  {
    step: '02 // Conceptual ERD',
    title: 'Chen Entity-Relationship Model',
    description: 'Chen notation model with 7 strong entities, 1 weak entity (Prize), and 9 relationships.'
  },
  {
    step: '03 // Relational Mapping',
    title: 'Normalized Relational Schema',
    description: '12 normalized tables resolving all 1:N and M:N relationships.'
  },
  {
    step: '04 // SQL Server (SSMS)',
    title: 'Physical SQL Implementation',
    description: 'Complete DDL constraints, realistic INSERT seed records, and 27 analytical queries.'
  }
];

const modules = [
  {
    title: 'Insights & Analytics',
    path: '/insights',
    accent: 'cyan',
    tables: ['TOURNAMENT', 'SPONSORSHIP', 'PRIZE', 'MATCH_TEAM'],
    description: 'Financial coverage, win rates, and tournament metrics.'
  },
  {
    title: 'Tournaments & Brackets',
    path: '/tournaments',
    accent: 'emerald',
    tables: ['GAME', 'TOURNAMENT', 'REGISTRATION', 'PRIZE'],
    description: 'Multi-game event schedules, entry approvals, and prize pools.'
  },
  {
    title: 'Matches & Scorecards',
    path: '/matches',
    accent: 'purple',
    tables: ['MATCHES', 'MATCH_TEAM', 'REFEREE', 'PLAYER_STATS'],
    description: 'Match fixtures, referee assignments, and individual player ratings.'
  },
  {
    title: 'Teams, Rosters & Sponsors',
    path: '/teams',
    accent: 'cyan',
    tables: ['TEAM', 'PLAYER', 'SPONSOR', 'SPONSORSHIP'],
    description: 'Team lineups, player salaries, and tier-based sponsorships.'
  },
  {
    title: 'Live SQL Explorer',
    path: '/sql-lab',
    accent: 'emerald',
    tables: ['27 Queries'],
    description: 'Interactive query runner covering JOIN, GROUP BY, HAVING, and subqueries.'
  },
  {
    title: 'Project Presentation',
    path: '/presentation',
    accent: 'purple',
    tables: ['17 Slides'],
    description: 'Full-screen academic walkthrough of the ERD, Relational Schema, and SQL code.'
  }
];

const techStack = [
  { label: 'React 18', tone: '' },
  { label: 'TypeScript', tone: '' },
  { label: 'Tailwind CSS', tone: '' },
  { label: 'Microsoft SQL Server (SSMS)', tone: 'highlight-cyan' },
  { label: '12 Tables', tone: 'highlight-emerald' },
  { label: '273 Records', tone: 'highlight-purple' },
  { label: '27 Queries', tone: 'highlight-cyan' }
];

export function Dashboard() {
  return (
    <div className="home-page max-w-full overflow-x-hidden pb-6 sm:pb-0">
      {/* 1. Hero Section */}
      <section className="home-hero pt-6 pb-8 px-4 sm:px-9 sm:py-9">
        <div className="home-eyebrow">
          <span className="home-eyebrow-dot" aria-hidden="true" />
          DATABASE SYSTEMS PROJECT // MICROSOFT SQL SERVER (SSMS)
        </div>
        <h1>Esports Tournament Management System</h1>
        <p className="home-subtitle">
          A full-stack relational database platform modeling end-to-end competitive esports operations—from game catalogs,
          team registrations, and referee assignments to Bo1/Bo3/Bo5 match results, player scorecards, sponsorships, and prize distributions.
        </p>
        <div className="home-cta-row flex flex-col sm:flex-row gap-2.5 w-full">
          <Link to="/insights" className="home-btn-primary w-full sm:w-auto justify-center">
            Explore Insights <span aria-hidden="true">→</span>
          </Link>
          <Link to="/sql-lab" className="home-btn-accent w-full sm:w-auto justify-center">
            Live SQL Explorer <span aria-hidden="true">→</span>
          </Link>
          <Link to="/presentation" className="home-btn-secondary w-full sm:w-auto justify-center">
            Defense Presentation
          </Link>
        </div>
      </section>

      {/* 2. Database Engineering Lifecycle (4-Step Horizontal Flow) */}
      <section aria-label="Database Engineering Lifecycle">
        <div className="home-section-head flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="eyebrow">ARCHITECTURE // ENGINEERING WORKFLOW</div>
          <span>4-PHASE DATABASE LIFECYCLE</span>
        </div>
        <div className="lifecycle-grid gap-3 sm:gap-3.5">
          {lifecycleSteps.map(item => (
            <article className="lifecycle-card p-4 sm:p-5" key={item.step}>
              <span className="lifecycle-step">{item.step}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 3. System Modules Quick-Access Grid (3x2) */}
      <section aria-label="System Modules Quick-Access Grid">
        <div className="home-section-head flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="eyebrow">MODULES // WORKSPACE NAVIGATION</div>
          <span>6 INTERACTIVE MODULES</span>
        </div>
        <div className="modules-grid gap-3 sm:gap-3.5">
          {modules.map((mod, index) => (
            <Link
              to={mod.path}
              key={mod.path}
              className={`module-card p-4 sm:p-5 accent-${mod.accent}`}
            >
              <div>
                <div className="module-card-top">
                  <span className="module-card-index">0{index + 1} // MODULE</span>
                  <span className="module-card-arrow" aria-hidden="true">→</span>
                </div>
                <h3>{mod.title}</h3>
                <p>{mod.description}</p>
              </div>
              <div className="module-tables flex flex-wrap gap-1.5 mt-3">
                {mod.tables.map(table => (
                  <span key={table}>{table}</span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Compact Tech Stack & Architecture Strip */}
      <footer className="home-tech-strip px-4 pb-6 pt-4 sm:px-5 sm:py-3.5" aria-label="Technology Stack and Database Scale">
        <span className="home-tech-label">STACK &amp; SCHEMA SUMMARY</span>
        <div className="home-tech-badges">
          {techStack.map(item => (
            <span key={item.label} className={item.tone}>{item.label}</span>
          ))}
        </div>
      </footer>
    </div>
  );
}
