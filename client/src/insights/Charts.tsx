import { ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Summary } from './analytics';

const colors = ['var(--cyan)', 'var(--mint)', '#b591ff', 'var(--amber)', '#ff659f'];
const axis = { axisLine: false, tickLine: false, tick: { fill: 'var(--soft)', fontSize: 10 } };
const tip = {
  contentStyle: { background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, fontSize: 12 },
  itemStyle: { color: 'var(--soft)' }, cursor: { fill: '#ffffff09', stroke: 'var(--line)' },
  wrapperStyle: { zIndex: 3 }, animationDuration: 120
};

function Chart({ title, labels, children, empty }: {
  title: string; labels: string[]; children: ReactNode; empty?: string
}) {
  return <article className="panel insight-chart">
    <h2>{title}</h2>
    <div className="insight-key">{labels.map((name,i) =>
      <span key={name}><i style={{ background: colors[i] }}/>{name}</span>)}</div>
    {empty ? <p className="insight-empty">{empty}</p> : children}
  </article>;
}

export function ActivityChart({ data }: { data: Summary['activity'] }) {
  const series = ['Players','Matches','Tournaments'];
  return <Chart title="Match activity & tournament volume" labels={series} empty={!data.length ? 'No matches played yet' : undefined}>
    <ResponsiveContainer width="100%" height={212}>
      <AreaChart data={data} margin={{ left: -32, right: 20, top: 10 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 5"/>
        <XAxis {...axis} dataKey="date" tickFormatter={d => d.slice(5)} minTickGap={16}/>
        <YAxis {...axis} allowDecimals={false}/>
        <Tooltip {...tip}/>
        {series.map((name,i) => <Area key={name} type="monotone" dataKey={name} stroke={colors[i]}
          strokeWidth={2} fill={colors[i]} fillOpacity={0.09} dot={{ r: 2 }} isAnimationActive={false}/>)}
      </AreaChart>
    </ResponsiveContainer>
  </Chart>;
}

export function TeamChart({ data }: { data: Summary['teams'] }) {
  return <Chart title="Top performing teams" labels={['Wins']} empty={!data.length ? 'No results recorded yet' : undefined}>
    <ResponsiveContainer width="100%" height={212}>
      <BarChart data={data.slice(0,6)} layout="vertical" margin={{ right: 16 }}>
        <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="4 5"/>
        <XAxis {...axis} type="number" allowDecimals={false}/>
        <YAxis {...axis} type="category" dataKey="name" width={90} tickFormatter={s => s.length > 14 ? s.slice(0,13)+'…' : s}/>
        <Tooltip {...tip}/>
        <Bar dataKey="Wins" fill={colors[0]} radius={[0,5,5,0]} maxBarSize={16} isAnimationActive={false}/>
      </BarChart>
    </ResponsiveContainer>
  </Chart>;
}

export function DivisionChart({ data }: { data: Summary['divisions'] }) {
  return <Chart title="Tournaments by game title" labels={[]}>
    <div className="division-chart">
      <ResponsiveContainer width="100%" height={190}>
        <PieChart>
          <Pie data={data} dataKey="Tournaments" innerRadius="61%" outerRadius="89%" paddingAngle={3}
            stroke="none" isAnimationActive={false}>
            {data.map((d,i) => <Cell key={d.name} fill={colors[i % colors.length]}/>)}
          </Pie>
          <Tooltip {...tip} formatter={(value,name) => [value, name]}/>
        </PieChart>
      </ResponsiveContainer>
      <table><thead><tr><th>Game</th><th>Events</th><th>Teams</th></tr></thead>
        <tbody>{data.map((d,i) => <tr key={d.name}>
          <td><i style={{ background: colors[i % colors.length] }}/>{d.name}</td>
          <td>{d.Tournaments}</td><td>{d.Teams}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </Chart>;
}

export function BracketChart({ data }: { data: Summary['stages'] }) {
  const statuses = ['Scheduled','Live','Completed'];
  return <Chart title="Match status & bracket progression" labels={statuses}>
    <ResponsiveContainer width="100%" height={212}>
      <BarChart data={data} layout="vertical" margin={{ right: 16 }}>
        <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="4 5"/>
        <XAxis {...axis} type="number" allowDecimals={false}/>
        <YAxis {...axis} dataKey="name" type="category" width={84}/>
        <Tooltip {...tip}/>
        {statuses.map((s,i) => <Bar key={s} dataKey={s} stackId="stage" fill={colors[i]} maxBarSize={21} isAnimationActive={false}/>)}
      </BarChart>
    </ResponsiveContainer>
  </Chart>;
}
