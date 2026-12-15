import { CountUpMetric } from '../motion/CountUpMetric';
import { useEffect, useRef, useState } from 'react';
import { api, QueryResult, useConnectionState } from '../../api';
import catalog from '../../queryCatalog.json';
import { Badge, DataTable, ErrorState, Loading } from '../../ui';
import { MagnetPill } from '../motion/MagnetPill';
import { SlidingChromaTabs } from '../motion/SlidingChromaTabs';
import { SqlCodeBlock } from './SqlCodeBlock';

type QueryCategory = {
  id: string;
  label: string;
  queries: { id: number; comment: string }[];
};

const categories: QueryCategory[] = [
  {
    id: 'filtering',
    label: 'Filtering & Sorting',
    queries: [
      { id: 4, comment: '-- Query 4: Which stage / format combinations exist? (DISTINCT, ORDER BY)' },
      { id: 5, comment: '-- Query 5: Important matches in November 2026: Best-of-5 or Finals (WHERE, AND/OR, BETWEEN)' },
      { id: 6, comment: '-- Query 6: Tournaments containing "Cup" or "Championship" in Egypt or UAE (LIKE, IN)' },
      { id: 7, comment: '-- Query 7: The 5 youngest players with calculated Age (TOP, DATEDIFF, ORDER BY)' }
    ]
  },
  {
    id: 'aggregations',
    label: 'Aggregations & GROUP BY',
    queries: [
      { id: 3, comment: '-- Query 3: How are matches spread across tournament stages? (COUNT, MIN, MAX, GROUP BY)' },
      { id: 8, comment: '-- Query 8: Salary distribution across bands (CASE, GROUP BY, COUNT, AVG)' },
      { id: 13, comment: '-- Query 13: Teams whose total player payroll exceeds 10,000 (SUM, AVG, HAVING)' },
      { id: 17, comment: '-- Query 17: Closest matches decided by only 1 point/map (MAX - MIN, HAVING)' }
    ]
  },
  {
    id: 'joins',
    label: 'Multi-Table JOINs',
    queries: [
      { id: 2, comment: '-- Query 2: Overview of all tournaments with game and Duration_Days (INNER JOIN, DATEDIFF)' },
      { id: 14, comment: '-- Query 14: Team standings: played, wins, losses, win rate & score (INNER JOIN, SUM)' },
      { id: 16, comment: '-- Query 16: Tournament champions and 1st-place prize (5-table INNER JOIN)' },
      { id: 20, comment: '-- Query 20: Referee workload and Finals officiated (LEFT JOIN, SUM with CASE)' }
    ]
  },
  {
    id: 'subqueries',
    label: 'Subqueries',
    queries: [
      { id: 10, comment: '-- Query 10: Best single performance ever recorded (Scalar Subquery with MAX)' },
      { id: 11, comment: '-- Query 11: Highest-paid player of each team (Correlated Subquery)' },
      { id: 18, comment: '-- Query 18: Players belonging to a champion team (IN Subquery)' },
      { id: 25, comment: '-- Query 25: Tournaments with prize pool above average (Nested Subquery in HAVING)' }
    ]
  }
];

export function LiveQuerySlide() {
  const [catId, setCatId] = useState(categories[0].id);
  const activeCategory = categories.find(c => c.id === catId) ?? categories[0];
  const [selected, setSelected] = useState(activeCategory.queries[0].id);
  const [result, setResult] = useState<QueryResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const connection = useConnectionState();

  const queryMeta = activeCategory.queries.find(q => q.id === selected) ?? activeCategory.queries[0];
  const query = catalog.data.find(item => item.id === queryMeta.id) ?? catalog.data[0];
  const codeWithComment = `${queryMeta.comment}\n${query.sql}`;

  useEffect(() => () => { generation.current++; }, []);

  function chooseCategory(id: string) {
    const nextCat = categories.find(c => c.id === id) ?? categories[0];
    generation.current++;
    setCatId(id);
    setSelected(nextCat.queries[0].id);
    setResult(undefined);
    setError('');
    setBusy(false);
  }

  function chooseQuery(id: number) {
    generation.current++;
    setSelected(id);
    setResult(undefined);
    setError('');
    setBusy(false);
  }

  async function execute() {
    const request = ++generation.current;
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const response = await api<QueryResult>(`/queries/${query.id}/run`, 'POST', {});
      if (generation.current === request) setResult(response);
    } catch (cause) {
      if (generation.current === request) setError(cause instanceof Error ? cause.message : 'Query execution failed.');
    } finally {
      if (generation.current === request) setBusy(false);
    }
  }

  return (
    <div className="signature-workbench">
      <SlidingChromaTabs activeKey={catId} className="signature-tabs">
        {categories.map(cat => (
          <button key={cat.id} className={catId === cat.id ? 'active' : ''} onClick={() => chooseCategory(cat.id)}>
            {cat.label}
          </button>
        ))}
      </SlidingChromaTabs>

      <div className="dql-subtabs">
        {activeCategory.queries.map(q => (
          <button
            key={q.id}
            className={query.id === q.id ? 'active' : ''}
            onClick={() => chooseQuery(q.id)}
          >
            Query {q.id}
          </button>
        ))}
      </div>

      <div className="signature-columns">
        <SqlCodeBlock code={codeWithComment} label={`QUERY ${query.id} / ${activeCategory.label.toUpperCase()}`} />
        <div className="signature-output">
          <div className="signature-run">
            <div>
              <div className="eyebrow">EXECUTION TARGET</div>
              <Badge tone={connection.mode === 'demo' ? 'violet' : 'mint'}>
                {connection.mode === 'demo' ? 'IN-MEMORY DEMO DB' : 'LIVE SQL SERVER'}
              </Badge>
            </div>
            <MagnetPill className="btn btn-primary" disabled={busy} onClick={() => void execute()}>
              {busy ? 'EXECUTING…' : 'RUN QUERY →'}
            </MagnetPill>
          </div>
          <div className="signature-result" aria-live="polite">
            {busy ? (
              <Loading label="Executing SQL query…" />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void execute()} />
            ) : result ? (
              <>
                <div className="signature-result-meta">
                  <span>
                    <CountUpMetric value={result.rowCount} /> ROWS · <CountUpMetric value={result.executionTimeMs} format={n => n.toFixed(2)} /> MS
                  </span>
                  <Badge tone="cyan">Query {query.id}</Badge>
                </div>
                <DataTable
                  rows={result.data}
                  rowKey={result.columns[0]}
                  columns={result.columns.map(column => ({
                    key: column,
                    label: column.replaceAll('_', ' '),
                    render: value =>
                      value === null ? '—'
                        : typeof value === 'number' && /amount|salary|income|pool|balance|fee|prize|payroll|contribution/i.test(column)
                          ? <CountUpMetric value={value} format={n => `$${n.toLocaleString()}`} />
                          : typeof value === 'number'
                            ? <CountUpMetric value={value} format={n => n.toLocaleString()} />
                            : String(value)
                  }))}
                  emptyText="No matching records."
                />
              </>
            ) : (
              <div className="signature-placeholder">
                <span>[ QUERY {query.id} READY ]</span>
                <p>Click <strong>RUN QUERY</strong> to execute this SELECT statement directly inside the slide.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
