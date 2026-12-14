import { CountUpMetric } from './components/motion/CountUpMetric';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { useLive } from './useLive';
import { Badge, Metric, Money, PageTitle, Panel } from './ui';
import { BrandLogo } from './components/BrandLogo';
import { DeferredChart } from './components/charts/DeferredChart';
import initialDashboard from './initialDashboard.json';
const FinanceChart = lazy(() => import('./components/charts/DashboardCharts').then(module => ({ default: module.FinanceChart })));
const StandingsChart = lazy(() => import('./components/charts/DashboardCharts').then(module => ({ default: module.StandingsChart })));
const num = (value: unknown) => Number(value ?? 0);
const fmtDate = (value: unknown) => value ? new Date(String(value)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '\u2014';
function dashboardRows<T extends object>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) && value.every(row => row && typeof row === 'object') ? value : fallback;
}

export function Dashboard() {
  const { data, loading, error, refresh } = useLive(() => api<typeof initialDashboard>('/dashboard'), [], initialDashboard);
  const snapshot = initialDashboard.kpis;
  const k = data?.kpis;
  const tournaments = k?.tournaments ?? snapshot.tournaments;
  const finances = dashboardRows(data?.finances, initialDashboard.finances);
  const standings = dashboardRows(data?.standings, initialDashboard.standings);
  const statuses = dashboardRows(data?.statusOverview, initialDashboard.statusOverview);
  const noMatches = dashboardRows(data?.tournamentsWithoutMatches, initialDashboard.tournamentsWithoutMatches);
  const champions = dashboardRows(data?.champions, initialDashboard.champions);
  const checks = data?.quality?.checks;
  const healthy = Array.isArray(checks) && checks.length > 0 && checks.every(check => check?.passed);
  const kpis = [
    { label: 'Tournaments', value: String(tournaments), note: 'Across all game titles', accent: 'violet' },
    { label: 'Teams', value: String(k?.teams ?? snapshot.teams), note: 'Competition roster' },
    { label: 'Players', value: String(k?.players ?? snapshot.players), note: 'Active registered talent', accent: 'mint' },
    { label: 'Matches', value: String(k?.matches ?? snapshot.matches), note: 'Results on record', accent: 'violet' },
    { label: 'Sponsorship income', value: <Money value={k?.sponsorshipIncome ?? snapshot.sponsorshipIncome} compact/>, note: 'Across every tournament', accent: 'mint' },
    { label: 'Prize pools', value: <Money value={k?.prizePools ?? snapshot.prizePools} compact/>, note: 'Committed prize money', accent: 'violet' },
    { label: 'Net surplus', value: <Money value={k?.netSurplus ?? snapshot.netSurplus} compact/>, note: 'After tournament prizes' }
  ];
  const statusColors: Record<string, string> = { Finished: '#7F00FF', Ongoing: '#00F2FE', Upcoming: '#00FF87' };
  return <div className="page-stack"><PageTitle eyebrow="COMMAND CENTER / OVERVIEW" title="Tournament intelligence" description="A live view of competition operations, financial health, and team performance."/><section className="broadcast-hero"><span className="rgb-frame" aria-hidden="true"/><div className="hero-copy"><div className="eyebrow"><span className="chroma-dot"/>01 // COMPETITIVE INTELLIGENCE NETWORK</div><h2>ALL SIGNAL.<br/><span>NO LIMITS.</span></h2><p>Every match. Every roster. Every competitive edge.<br/>Your entire circuit, on one frequency.</p><div className="hero-actions"><Link to="/matches?new=1" className="btn btn-primary">+ RECORD MATCH <span aria-hidden="true">↗</span></Link><Link to="/tournaments" className="hero-text-link">EXPLORE THE CIRCUIT →</Link></div></div><div className="hero-telemetry"><div className="hero-orbit" aria-hidden="true"><span className="orbit-ring ring-one"/><span className="orbit-ring ring-two"/><span className="orbit-ring ring-three"/><div className="orbit-core clutchgrid-orbit"><BrandLogo compact/><small>CLUTCHGRID / 01</small></div><span className="orbit-coordinate coordinate-one">[ 30.0444 N ]</span><span className="orbit-coordinate coordinate-two">[ SIGNAL LOCKED ]</span></div><div className="hero-frequency"><span>COMPETITION HEALTH</span><strong>{healthy ? 'ALL SYSTEMS NOMINAL' : 'MONITORING ACTIVE'}</strong><div className="spectrum-track"><i/></div><div className="frequency-labels"><span><CountUpMetric value={12}/> TABLES</span><span><CountUpMetric value={27}/> QUERIES</span><span>DUAL MODE</span></div></div></div><div className="hero-bottom"><span><i/> {loading ? 'SYNCING ACTIVE DATABASE' : error ? 'DATABASE UNAVAILABLE' : 'OPERATIONS ONLINE'}</span><span>CYBER CHROMA FLOW / 01</span><span>CLUTCHGRID / COMMAND</span></div></section>{(loading || error) && <div className="dashboard-data-state" role="status">{error ? <><span>{error}</span><button onClick={() => void refresh()}>RETRY</button></> : 'SYNCING / Showing the reviewed snapshot until the active database responds.'}</div>}<div className="metric-grid">{kpis.map((item, index) => <Metric key={item.label} {...item} index={index + 1}/>)}</div>
    <div className="chart-grid"><Panel><div className="panel-heading"><div><div className="eyebrow">FINANCIALS / USD</div><h2>Sponsorship & prize coverage</h2></div><Badge tone="cyan">All tournaments</Badge></div><div className="chart-box"><DeferredChart><Suspense fallback={<div className="chart-placeholder">FINANCIAL TELEMETRY / LOADING</div>}><FinanceChart finances={finances}/></Suspense></DeferredChart></div></Panel>
    <Panel><div className="panel-heading"><div><div className="eyebrow">COMPETITION / STATUS</div><h2>Snapshot · December 19</h2></div><span aria-hidden="true" className="muted-icon">[DATE]</span></div><div className="status-stack">{['Finished', 'Ongoing', 'Upcoming'].map(status => { const value = statuses.find(s => s.Status === status); return <div className="status-row" key={status}><span className={`status-led ${status.toLowerCase()}`}/><span>{status}</span><strong><CountUpMetric value={num(value?.Count)} format={n => Math.round(n).toString().padStart(2, '0')}/></strong><span className="status-bar"><i style={{ width: `${tournaments > 0 ? Math.max(8, num(value?.Count) / tournaments * 100) : 0}%`, background: statusColors[status] }}/></span></div>; })}</div><div className="panel-divider"/><div className="alert-list">{noMatches.map(item => <div className="notice" key={String(item.Tournament_ID)}><span className="notice-icon"><span aria-hidden="true" className="telemetry-glyph">[T]</span></span><span><strong>{String(item.Name)}</strong><small>Starts {fmtDate(item.Start_Date)} · Schedule not published</small></span><Badge tone="amber">0 matches</Badge></div>)}</div><div className="snapshot-foot"><span><i/> Reference data snapshot</span><strong>2026-12-19</strong></div></Panel></div>
    <Panel><div className="panel-heading"><div><div className="eyebrow">POWER RANKINGS / GLOBAL</div><h2>Team win-rate standings</h2></div><Link to="/teams" className="text-link">Full leaderboard <span aria-hidden="true" className="telemetry-glyph">→</span></Link></div><div className="standings-chart"><DeferredChart><Suspense fallback={<div className="chart-placeholder">STANDINGS TELEMETRY / LOADING</div>}><StandingsChart standings={standings}/></Suspense></DeferredChart></div><div className="champion-strip">{champions.map(champion => <Badge key={String(champion.Tournament)} tone="violet"><span aria-hidden="true" className="telemetry-glyph">[01]</span>{String(champion.Champion)}</Badge>)}</div></Panel>
  </div>;
}

