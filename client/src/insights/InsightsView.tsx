import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, resource, Tournament, useConnectionState } from '../api';
import { DeferredChart } from '../components/charts/DeferredChart';
import { EntityLogo } from '../components/EntityLogo';
import { mediaSlug } from '../components/mediaPaths';
import { CountUpMetric } from '../components/motion/CountUpMetric';
import { ChromaSelect } from '../components/ui/ChromaSelect';
import initialDashboard from '../initialDashboard.json';
import { Badge, ErrorState, Loading, Metric, Money, PageTitle, Panel } from '../ui';
import { useLive } from '../useLive';
import { loadInsights, summarize, Summary } from './analytics';
import { MatchMargins, PlayerLeaderboard, RegistrationFill, RevenueChart, TeamEfficiency } from './Breakdowns';
import { ActivityChart, BracketChart, DivisionChart, TeamChart } from './Charts';
import './insights.css';

const FinanceChart = lazy(() => import('../components/charts/DashboardCharts').then(module => ({ default: module.FinanceChart })));
const StandingsChart = lazy(() => import('../components/charts/DashboardCharts').then(module => ({ default: module.StandingsChart })));

const num = (value: unknown) => Number(value ?? 0);
const fmtDate = (value: unknown) =>
  value ? new Date(String(value)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '\u2014';

const DEFAULT_GAMES_BY_ID: Record<number, string> = {
  1: 'Valorant',
  2: 'FIFA 26',
  3: 'PUBG Mobile',
  4: 'League of Legends',
  5: 'Counter Strike 2'
};

function resolveTournamentGame(item: Record<string, unknown>, tournamentMap: Map<number, Tournament>, gameMap: Map<number, string>) {
  const direct = item.Game_Title ?? item.Game;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  const gameId = Number(item.Game_ID);
  if (Number.isFinite(gameId) && gameId > 0) return gameMap.get(gameId) ?? DEFAULT_GAMES_BY_ID[gameId] ?? String(item.Name ?? '');
  const matched = tournamentMap.get(Number(item.Tournament_ID));
  if (matched?.Game_Title) return matched.Game_Title;
  if (matched?.Game_ID) return gameMap.get(Number(matched.Game_ID)) ?? DEFAULT_GAMES_BY_ID[Number(matched.Game_ID)] ?? matched.Name;
  const title = String(item.Name ?? '').toLowerCase();
  if (title.includes('valorant')) return 'Valorant';
  if (title.includes('counter strike') || title.includes('cs2') || title.includes('cs:go')) return 'Counter Strike 2';
  if (title.includes('fifa') || title.includes('fc26') || title.includes('fc27')) return 'FIFA 26';
  if (title.includes('pubg')) return 'PUBG Mobile';
  if (title.includes('league') || title.includes('lol')) return 'League of Legends';
  return String(item.Name ?? 'Tournament');
}

function dashboardRows<T extends object>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) && value.every(row => row && typeof row === 'object') ? value : fallback;
}

function Highlights({ streak, competitive, peak, peakDay }: Summary) {
  return (
    <section className="insight-highlights" aria-label="Smart Highlights">
      <Link className="panel" to="/teams">
        <span className="eyebrow">Longest win streak ↗</span>
        <strong>{streak ? streak.name : 'No results'}</strong>
        {streak && <p>{streak.streak} consecutive wins · Review roster</p>}
      </Link>
      <Link className="panel" to="/tournaments">
        <span className="eyebrow">Most competitive division ↗</span>
        <strong>{competitive?.close ? competitive.name : 'No close results'}</strong>
        {!!competitive?.close && <p>{competitive.close} of {competitive.played} matches decided by one point</p>}
      </Link>
      <Link className="panel" to="/matches">
        <span className="eyebrow">{peak ? 'Peak schedule hour' : 'Peak Match Day'} ↗</span>
        <strong>
          {peak
            ? String(peak[0]).padStart(2, '0') + ':00'
            : peakDay
              ? new Date(peakDay[0]).toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' })
              : 'No fixtures'}
        </strong>
        {(peak || peakDay) && <p>{(peak ?? peakDay)[1]} {(peak ?? peakDay)[1] === 1 ? 'match' : 'matches'} · Check referee coverage</p>}
      </Link>
    </section>
  );
}

export default function InsightsView() {
  const demo = useConnectionState().mode === 'demo';
  const dash = useLive(() => api<typeof initialDashboard>('/dashboard'), [], initialDashboard);
  const tournamentsRes = useLive(() => resource<Tournament>('tournaments'), []);
  const gamesRes = useLive(() => resource('games'), []);
  const { data, error, refresh } = useLive(loadInsights);

  const [game, setGame] = useState('');
  const [month, setMonth] = useState('');
  const [event, setEvent] = useState('');

  const snapshot = initialDashboard.kpis;
  const k = dash.data?.kpis;
  const tournamentCount = k?.tournaments ?? snapshot.tournaments;
  const finances = dashboardRows(dash.data?.finances, initialDashboard.finances);
  const standings = dashboardRows(dash.data?.standings, initialDashboard.standings);
  const statuses = dashboardRows(dash.data?.statusOverview, initialDashboard.statusOverview);
  const noMatches = dashboardRows(dash.data?.tournamentsWithoutMatches, initialDashboard.tournamentsWithoutMatches);
  const champions = dashboardRows(dash.data?.champions, initialDashboard.champions);

  const tournamentMap = useMemo(
    () => new Map<number, Tournament>((tournamentsRes.data?.data ?? []).map(t => [Number(t.Tournament_ID), t])),
    [tournamentsRes.data]
  );
  const gameMap = useMemo(
    () => new Map<number, string>((gamesRes.data?.data ?? []).map(g => [Number(g.Game_ID), String(g.Title)])),
    [gamesRes.data]
  );

  const kpis = [
    { label: 'Tournaments', value: String(tournamentCount), note: 'Across all game titles', accent: 'violet' },
    { label: 'Teams', value: String(k?.teams ?? snapshot.teams), note: 'Competition roster' },
    { label: 'Players', value: String(k?.players ?? snapshot.players), note: 'Active registered talent', accent: 'mint' },
    { label: 'Matches', value: String(k?.matches ?? snapshot.matches), note: 'Results on record', accent: 'violet' },
    { label: 'Sponsorship income', value: <Money value={k?.sponsorshipIncome ?? snapshot.sponsorshipIncome} compact />, note: 'Across every tournament', accent: 'mint' },
    { label: 'Prize pools', value: <Money value={k?.prizePools ?? snapshot.prizePools} compact />, note: 'Committed prize money', accent: 'violet' },
    { label: 'Net surplus', value: <Money value={k?.netSurplus ?? snapshot.netSurplus} compact />, note: 'After tournament prizes' }
  ];
  const statusColors: Record<string, string> = { Finished: '#7F00FF', Ongoing: '#00F2FE', Upcoming: '#00FF87' };

  const events = data?.events ?? [];
  const available = events.filter(t => (!game || t.Game_Title === game) && t.Start_Date.startsWith(month));
  const selected = available.filter(t => !event || String(t.Tournament_ID) === event);
  const summary = useMemo(() => data && summarize(data, selected, demo), [data, event, month, game, demo]);

  return (
    <div className="insights page-stack">
      <PageTitle
        eyebrow="OPERATIONAL ANALYTICS / OVERVIEW"
        title="Insights"
        description={
          demo
            ? 'Unified operational KPIs, financial coverage, standings, and competition telemetry.'
            : 'Live competition analytics, financial coverage, and match performance from SQL Server.'
        }
      />

      {/* 1. Executive KPIs Grid (7 core count & financial cards) */}
      <section aria-label="Executive KPIs">
        <div className="metric-grid grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {kpis.map((item, index) => <Metric key={item.label} {...item} index={index + 1} />)}
        </div>
      </section>

      {/* 2. Financial Coverage & Competition Status (2-column row) */}
      <section className="chart-grid grid grid-cols-1 lg:grid-cols-2 gap-4" aria-label="Financial Coverage and Competition Status">
        <Panel>
          <div className="panel-heading">
            <div>
              <div className="eyebrow">FINANCIALS / USD</div>
              <h2>Sponsorship &amp; prize coverage</h2>
            </div>
            <Badge tone="cyan">All tournaments</Badge>
          </div>
          <div className="chart-box">
            <DeferredChart>
              <Suspense fallback={<div className="chart-placeholder">FINANCIAL TELEMETRY / LOADING</div>}>
                <FinanceChart finances={finances} />
              </Suspense>
            </DeferredChart>
          </div>
        </Panel>

        <Panel>
          <div className="panel-heading">
            <div>
              <div className="eyebrow">COMPETITION / STATUS</div>
              <h2>Snapshot · December 19</h2>
            </div>
            <span aria-hidden="true" className="muted-icon">[DATE]</span>
          </div>
          <div className="status-stack">
            {['Finished', 'Ongoing', 'Upcoming'].map(status => {
              const value = statuses.find(s => s.Status === status);
              return (
                <div className="status-row" key={status}>
                  <span className={`status-led ${status.toLowerCase()}`} />
                  <span>{status}</span>
                  <strong>
                    <CountUpMetric value={num(value?.Count)} format={n => Math.round(n).toString().padStart(2, '0')} />
                  </strong>
                  <span className="status-bar">
                    <i style={{ width: `${tournamentCount > 0 ? Math.max(8, num(value?.Count) / tournamentCount * 100) : 0}%`, background: statusColors[status] }} />
                  </span>
                </div>
              );
            })}
          </div>
          <div className="panel-divider" />
          <div className="alert-list">
            {noMatches.map(item => {
              const gameTitle = resolveTournamentGame(item as Record<string, unknown>, tournamentMap, gameMap);
              return (
                <div className="notice" key={String(item.Tournament_ID)}>
                  <span className="notice-icon notice-game-thumb" data-game={mediaSlug(gameTitle)} title={gameTitle}>
                    <EntityLogo kind="games" name={gameTitle} />
                  </span>
                  <span>
                    <strong>{String(item.Name)}</strong>
                    <small>Starts {fmtDate(item.Start_Date)} · Schedule not published</small>
                  </span>
                  <Badge tone="amber">0 matches</Badge>
                </div>
              );
            })}
          </div>
          <div className="snapshot-foot">
            <span><i /> Reference data snapshot</span>
            <strong>2026-12-19</strong>
          </div>
        </Panel>
      </section>

      {/* 3. Team Standings, Activity & Breakdowns */}
      <Panel>
        <div className="panel-heading">
          <div>
            <div className="eyebrow">POWER RANKINGS / GLOBAL</div>
            <h2>Team win-rate standings</h2>
          </div>
          <Link to="/teams" className="text-link">Full leaderboard <span aria-hidden="true" className="telemetry-glyph">→</span></Link>
        </div>
        <div className="standings-chart">
          <DeferredChart>
            <Suspense fallback={<div className="chart-placeholder">STANDINGS TELEMETRY / LOADING</div>}>
              <StandingsChart standings={standings} />
            </Suspense>
          </DeferredChart>
        </div>
        <div className="champion-strip">
          {champions.map(champion => (
            <Badge key={String(champion.Tournament)} tone="violet">
              <span aria-hidden="true" className="telemetry-glyph">[01]</span>
              {String(champion.Champion)}
            </Badge>
          ))}
        </div>
      </Panel>

      <div className="panel insight-filters">
        <div>
          Tournament
          <ChromaSelect aria-label="Tournament" value={event} onChange={e => setEvent(e.target.value)}>
            <option value="">All tournaments</option>
            {available.map(t => <option key={t.Tournament_ID} value={t.Tournament_ID}>{t.Name}</option>)}
          </ChromaSelect>
        </div>
        <div>
          Game title
          <ChromaSelect aria-label="Game title" value={game} onChange={e => { setGame(e.target.value); setEvent(''); }}>
            <option value="">All games</option>
            {[...new Set(events.map(t => t.Game_Title))].sort().map(g => <option key={g} value={g}>{g}</option>)}
          </ChromaSelect>
        </div>
        <div>
          Tournament start month
          <ChromaSelect aria-label="Tournament start month" value={month} onChange={e => { setMonth(e.target.value); setEvent(''); }}>
            <option value="">All periods</option>
            {[...new Set(events.map(t => t.Start_Date.slice(0, 7)))].sort().reverse().map(m => (
              <option key={m} value={m}>
                {new Date(m + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
              </option>
            ))}
          </ChromaSelect>
        </div>
        <button type="button" className="btn btn-quiet" onClick={() => { setGame(''); setMonth(''); setEvent(''); }}>
          Clear filters
        </button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : !summary ? (
        <Loading label="Loading competition breakdowns…" />
      ) : !selected.length ? (
        <p className="panel insight-empty">No tournaments match these filters.</p>
      ) : (
        <>
          <section className="insight-charts">
            <ActivityChart data={summary.activity} />
            <TeamChart data={summary.teams} />
            <DivisionChart data={summary.divisions} />
            <BracketChart data={summary.stages} />
          </section>
          <section className="insight-breakdowns grid grid-cols-1 lg:grid-cols-2 gap-6 mb-2" aria-label="Detailed analytics">
            <RevenueChart data={summary.divisions} />
            <PlayerLeaderboard data={summary.leaders} />
            <TeamEfficiency data={summary.teams} />
            <RegistrationFill data={summary.registration} />
            <MatchMargins data={summary.divisions} />
          </section>

          {/* 4. Smart Highlights */}
          <Highlights {...summary} />
        </>
      )}
    </div>
  );
}
