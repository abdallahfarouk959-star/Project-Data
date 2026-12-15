import { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Summary } from './analytics';

const cyan = '#00f0ff';
const purple = '#a855f7';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', style: 'currency', currency: 'USD' });
const percent = (part: number, total: number) => (100 * part / total).toFixed(1).replace(/\.0$/, '') + '%';
const axis = { axisLine: false, tickLine: false, tick: { fill: 'var(--soft)', fontSize: 10 } };
type Divisions = Summary['divisions'];

function Widget({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return <article className={`panel insight-widget ${wide ? 'lg:col-span-2' : ''}`}>
    <h2>{title}</h2>{children}
  </article>;
}

function Key({ labels }: { labels: string[] }) {
  return <div className="insight-key">{labels.map((label,i) =>
    <span key={label}><i style={{ background: i ? purple : cyan }}/>{label}</span>)}</div>;
}

function BreakdownTip({ row, finance }: { row?: Divisions[number]; finance: boolean }) {
  if (!row) return null;
  const net = row.revenue - row.prizes;
  return <div className="breakdown-tip">
    <strong>{row.name}</strong>
    {finance ? <>
      <p>Sponsorships <b>{currency.format(row.sponsors)}</b></p>
      <p>Entry fees <b>{currency.format(row.fees)}</b></p>
      <p>Revenue <b>{currency.format(row.revenue)}</b></p>
      <p>Prize pool <b>{currency.format(row.prizes)}</b></p>
      <p>Net {net < 0 ? 'deficit' : 'surplus'} <b>{currency.format(net)}</b></p>
      <p>Margin <b>{row.revenue ? percent(net, row.revenue) : '—'}</b></p>
    </> : <>
      <p>Clutch <b>{row.close} / {row.played}</b></p>
      <p>Dominant <b>{row.played - row.close}</b></p>
      <p>Clutch rate <b>{percent(row.close, row.played)}</b></p>
    </>}
  </div>;
}

function GameBars({ data, finance = false }: { data: Divisions; finance?: boolean }) {
  return <ResponsiveContainer width="100%" height={Math.max(242, data.length * 46)}>
    <BarChart layout="vertical" data={data} margin={{ right: 18 }} accessibilityLayer>
      <CartesianGrid horizontal={false} stroke="#ffffff18" strokeDasharray="4 5"/>
      <XAxis {...axis} type="number" allowDecimals={false} minTickGap={14}
        tickFormatter={finance ? compact.format : undefined}/>
      <YAxis {...axis} type="category" dataKey="name" width={91} interval={0}/>
      <Tooltip cursor={{ fill: '#ffffff08' }} isAnimationActive={false}
        content={({ active, payload }) => active ?
          <BreakdownTip row={payload?.[0]?.payload} finance={finance}/> : null}/>
      <Bar dataKey={finance ? 'revenue' : 'close'} stackId="first" fill={cyan}
        maxBarSize={finance ? 12 : 20} isAnimationActive={false}/>
      <Bar dataKey={finance ? 'prizes' : 'dominant'} stackId={finance ? 'second' : 'first'}
        fill={purple} maxBarSize={finance ? 12 : 20} isAnimationActive={false}/>
    </BarChart>
  </ResponsiveContainer>;
}

export function RevenueChart({ data }: { data: Divisions }) {
  return <Widget title="Prize pool vs. revenue">
    <Key labels={['Sponsorships + entry fees', 'Prize pool']}/>
    <GameBars data={data} finance/>
  </Widget>;
}

export function PlayerLeaderboard({ data }: { data: Summary['leaders'] }) {
  return <Widget title="Top players & MVP leaderboard">
    <p className="widget-note">Ranked by win rate, then matches played</p>
    {!data.length && <p className="insight-empty">No recorded player appearances</p>}
    <ol>{data.map((p,i) => <li className="leader-row" key={p.id}>
      <span className="rank">0{i+1}</span>
      <div><strong>{p.handle}</strong><small>{p.team} · {[...p.games].join(', ')}</small></div>
      <div className="text-right"><b>{percent(p.wins, p.played)}</b><small>{p.played} played</small></div>
    </li>)}</ol>
  </Widget>;
}

export function TeamEfficiency({ data }: { data: Summary['teams'] }) {
  const ranked = [...data].sort((a,b) => b.Wins / b.played - a.Wins / a.played || b.played - a.played);
  return <Widget title="Team win efficiency">
    <div className="efficiency-row widget-note"><span>Team</span><span>Played</span><span>W : L</span><span>Win rate</span></div>
    {!ranked.length && <p className="insight-empty">No completed matches</p>}
    {ranked.map(team => <div className="efficiency-row" key={team.name}>
      <strong>{team.name}</strong><span>{team.played}</span>
      <span>{team.Wins} : {team.played - team.Wins}</span><b>{percent(team.Wins, team.played)}</b>
    </div>)}
  </Widget>;
}

export function RegistrationFill({ data }: { data: Summary['registration'] }) {
  return <Widget title="Tournament registration fill rate">
    <p className="widget-note">Approved teams · Active and upcoming events</p>
    {!data.length && <p className="insight-empty">No active or upcoming tournaments</p>}
    {data.map(t => <div key={t.id} className="fill-row">
      <div className="flex justify-between items-center gap-2">
        <strong>{t.name}</strong>
        {t.capacity && <b>{percent(t.registered, t.capacity)}</b>}
      </div>
      {t.capacity && <progress aria-label={t.name} value={t.registered} max={t.capacity}/>}
      <small>{t.status} · {t.registered}{t.capacity ? ' / ' + t.capacity + ' slots' : ' teams · Capacity unavailable'}
        {t.sample && t.capacity ? ' · Sample capacity' : ''}</small>
    </div>)}
  </Widget>;
}

export function MatchMargins({ data }: { data: Divisions }) {
  const results = data.filter(d => d.played).map(d => ({ ...d, dominant: d.played - d.close }))
    .sort((a,b) => b.close / b.played - a.close / a.played);
  return <Widget title="Match competitiveness by game" wide>
    <Key labels={['Clutch · 1 point', 'Dominant · 2+ points']}/>
    {results.length ? <GameBars data={results}/> : <p className="insight-empty">No completed matches</p>}
  </Widget>;
}
