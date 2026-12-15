import { ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConnectionState } from '../api';
import { ChromaSelect } from '../components/ui/ChromaSelect';
import { ErrorState, Loading, PageTitle } from '../ui';
import { useLive } from '../useLive';
import { loadInsights, summarize, Summary } from './analytics';
import { ActivityChart, BracketChart, DivisionChart, TeamChart } from './Charts';
import { MatchMargins, PlayerLeaderboard, RegistrationFill, RevenueChart, TeamEfficiency } from './Breakdowns';
import './insights.css';

const money = (n: number) => '$' + n.toLocaleString('en-US');

export function EsportsKpiCard({ title, value, children }: {
  title: string; value: ReactNode; children: ReactNode
}) {
  return <article className="panel esports-kpi flex flex-col justify-between h-full p-5">
    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">{title}</h2>
    <strong className="mt-3 font-display text-3xl font-bold tabular-nums whitespace-nowrap text-cyan">{value}</strong>
    <p className="flex-1 text-xs leading-relaxed text-slate-400 mt-3 pt-3 border-t border-white/5">{children}</p>
  </article>;
}

function Highlights({ streak, competitive, peak, peakDay }: Summary) {
  return <section className="insight-highlights">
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
      <strong>{peak ? String(peak[0]).padStart(2,'0') + ':00' : peakDay ?
        new Date(peakDay[0]).toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' }) : 'No fixtures'}</strong>
      {(peak || peakDay) && <p>{(peak ?? peakDay)[1]} {(peak ?? peakDay)[1] === 1 ? 'match' : 'matches'} · Check referee coverage</p>}
    </Link>
  </section>;
}

export default function InsightsView() {
  const demo = useConnectionState().mode === 'demo';
  const { data, error, refresh } = useLive(loadInsights);
  const [game, setGame] = useState('');
  const [month, setMonth] = useState('');
  const [event, setEvent] = useState('');
  const events = data?.events ?? [];
  const available = events.filter(t => (!game || t.Game_Title === game) && t.Start_Date.startsWith(month));
  const selected = available.filter(t => !event || String(t.Tournament_ID) === event);
  const summary = useMemo(() => data && summarize(data, selected, demo), [data, event, month, game, demo]);
  if (error) return <ErrorState message={error} onRetry={refresh}/>;
  if (!summary) return <Loading label="Loading competition insights…"/>;
  const s = summary;
  return <div className="insights">
    <PageTitle eyebrow="Competition analytics" title="Insights"
      description={demo ? 'Demo data includes sample fixtures, live status and tournament capacities.' :
        'Matches with recorded winners count as completed. Peak times use the recorded schedule.'}/>
    <div className="panel insight-filters">
      <div>Tournament
        <ChromaSelect aria-label="Tournament" value={event} onChange={e => setEvent(e.target.value)}>
          <option value="">All tournaments</option>
          {available.map(t => <option key={t.Tournament_ID} value={t.Tournament_ID}>{t.Name}</option>)}
        </ChromaSelect>
      </div>
      <div>Game title
        <ChromaSelect aria-label="Game title" value={game} onChange={e => { setGame(e.target.value); setEvent(''); }}>
          <option value="">All games</option>
          {[...new Set(events.map(t => t.Game_Title))].sort().map(g => <option key={g} value={g}>{g}</option>)}
        </ChromaSelect>
      </div>
      <div>Tournament start month
        <ChromaSelect aria-label="Tournament start month" value={month} onChange={e => { setMonth(e.target.value); setEvent(''); }}>
          <option value="">All periods</option>
          {[...new Set(events.map(t => t.Start_Date.slice(0,7)))].sort().reverse().map(m =>
            <option key={m} value={m}>{new Date(m + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</option>)}
        </ChromaSelect>
      </div>
      <button type="button" className="btn btn-quiet" onClick={() => { setGame(''); setMonth(''); setEvent(''); }}>Clear filters</button>
    </div>
    {!selected.length ? <p className="panel insight-empty">No tournaments match these filters.</p> : <>
      <section className="insight-totals grid auto-rows-fr grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4" aria-live="polite">
        <EsportsKpiCard title="Teams & players" value={<>
          {s.registered} <small>Teams</small> <span className="text-base text-slate-500">/</span> {s.players} <small>Players</small>
        </>}>
          <b>+{s.addedTeams} teams · +{s.addedPlayers} players</b> on latest registration day
        </EsportsKpiCard>
        <EsportsKpiCard title="Tournaments" value={selected.length}>
          <b>{s.active} active</b> · {s.upcoming} upcoming · {s.completed} completed
        </EsportsKpiCard>
        <EsportsKpiCard title="Matches & win rate" value={<>{s.played} <small>played</small></>}>
          {s.rate === null ? 'Awaiting results' : <>Team average · <b>{s.rate}% wins</b> · {100-s.rate}% losses</>}
        </EsportsKpiCard>
        <EsportsKpiCard title="Prize pool & revenue" value={money(s.prizes)}>
          <b>{money(s.revenue)}</b> in sponsorships & approved entry fees
        </EsportsKpiCard>
      </section>
      <section className="insight-charts">
        <ActivityChart data={s.activity}/><TeamChart data={s.teams}/>
        <DivisionChart data={s.divisions}/><BracketChart data={s.stages}/>
      </section>
      <section className="insight-breakdowns grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6" aria-label="Detailed analytics">
        <RevenueChart data={s.divisions}/>
        <PlayerLeaderboard data={s.leaders}/>
        <TeamEfficiency data={s.teams}/>
        <RegistrationFill data={s.registration}/>
        <MatchMargins data={s.divisions}/>
      </section>
      <Highlights {...s}/>
    </>}
  </div>;
}
