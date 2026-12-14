import { CountUpMetric } from '../motion/CountUpMetric';
import { useEffect, useRef, useState } from 'react';
import { api, QueryResult, useConnectionState } from '../../api';
import catalog from '../../queryCatalog.json';
import { Badge, DataTable, ErrorState, Loading } from '../../ui';
import { MagnetPill } from '../motion/MagnetPill';
import { SlidingChromaTabs } from '../motion/SlidingChromaTabs';
import { SqlCodeBlock } from './SqlCodeBlock';

const signatures = [{ id: 24, title: 'Tournament Financial Balance' }, { id: 14, title: 'Team Win-Rate Standings' }, { id: 9, title: 'Top 5 Rated Players' }, { id: 26, title: 'Data Quality Integrity Check' }];
export function LiveQuerySlide() {
  const [selected, setSelected] = useState(24);
  const [result, setResult] = useState<QueryResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const connection = useConnectionState();
  const query = catalog.data.find(item => item.id === selected)!;
  useEffect(() => () => { generation.current++; }, []);
  function choose(id: number) { generation.current++; setSelected(id); setResult(undefined); setError(''); setBusy(false); }
  async function execute() {
    const request = ++generation.current;
    setBusy(true); setError(''); setResult(undefined);
    try { const response = await api<QueryResult>(`/queries/${selected}/run`, 'POST', {}); if (generation.current === request) setResult(response); }
    catch (cause) { if (generation.current === request) setError(cause instanceof Error ? cause.message : 'Query execution failed.'); }
    finally { if (generation.current === request) setBusy(false); }
  }
  return <div className="signature-workbench">
    <SlidingChromaTabs activeKey={selected} className="signature-tabs">{signatures.map(item => <button key={item.id} className={selected === item.id ? 'active' : ''} onClick={() => choose(item.id)}>[{String(item.id).padStart(2, '0')}] {item.title}</button>)}</SlidingChromaTabs>
    <div className="signature-columns"><SqlCodeBlock code={query.sql} label={`QUERY ${selected} / ${signatures.find(item => item.id === selected)?.title}`}/><div className="signature-output"><div className="signature-run"><div><div className="eyebrow">EXECUTION TARGET</div><Badge tone={connection.mode === 'demo' ? 'violet' : 'mint'}>{connection.mode === 'demo' ? 'STANDALONE DEMO / IN MEMORY' : 'LIVE SQL SERVER'}</Badge></div><MagnetPill className="btn btn-primary" disabled={busy} onClick={() => void execute()}>{busy ? 'EXECUTING…' : 'EXECUTE QUERY →'}</MagnetPill></div>
      <div className="signature-result" aria-live="polite">{busy ? <Loading label="Evaluating reviewed query…"/> : error ? <ErrorState message={error} onRetry={() => void execute()}/> : result ? <><div className="signature-result-meta"><span><CountUpMetric value={result.rowCount}/> ROWS / <CountUpMetric value={result.executionTimeMs} format={n => n.toFixed(2)}/> MS</span>{query.isQualityCheck && <Badge tone={result.passed ? 'mint' : 'red'}>{result.passed ? 'PASSED / ZERO ANOMALIES' : 'ANOMALIES FOUND'}</Badge>}</div><DataTable rows={result.data} rowKey={result.columns[0]} columns={result.columns.map(column => ({ key: column, label: column.replaceAll('_', ' '), render: value => value === null ? '—' : typeof value === 'number' && /amount|salary|income|pool|balance/i.test(column) ? <CountUpMetric value={value} format={n => `$${n.toLocaleString()}`}/> : typeof value === 'number' ? <CountUpMetric value={value} format={n => n.toLocaleString()}/> : String(value) }))} emptyText={query.isQualityCheck ? 'PASSED / No integrity anomalies.' : 'No matching records.'}/></> : <div className="signature-placeholder"><span>[ READY ]</span><p>Execute the selected reviewed query.<br/>The result set appears inside this slide.</p></div>}</div>
      <p className="academic-footnote">Query 26 validates two teams and one winner per match. Query 27 validates player roster membership in SQL Lab.</p>
    </div></div>
  </div>;
}
