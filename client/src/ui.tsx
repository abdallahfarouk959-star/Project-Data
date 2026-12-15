import { ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';
import { Row } from './api';
import { gsap } from 'gsap';
import { ChromaSpotlightCard } from './components/motion/ChromaSpotlightCard';
import { DecryptedText } from './components/motion/DecryptedText';
import { CountUpMetric } from './components/motion/CountUpMetric';
import { useReducedMotion } from './components/motion/useReducedMotion';

type Toast = { id: number; message: string; kind: 'success' | 'error' | 'info' };
const ToastContext = createContext<(message: string, kind?: Toast['kind']) => void>(() => undefined);
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const toast = (message: string, kind: Toast['kind'] = 'success') => { const id = Date.now() + Math.random(); setItems(old => [...old, { id, message, kind }]); window.setTimeout(() => setItems(old => old.filter(item => item.id !== id)), 4000); };
  return <ToastContext.Provider value={toast}>{children}<div className="toast-stack" aria-live="polite">{items.map(item => <div className={`toast ${item.kind}`} key={item.id}>{item.kind === 'error' ? <span aria-hidden="true" className="telemetry-glyph">[!]</span> : <span aria-hidden="true" className="telemetry-glyph">[OK]</span>}<span>{item.message}</span><button aria-label="Dismiss notification" onClick={() => setItems(old => old.filter(t => t.id !== item.id))}><span aria-hidden="true" className="telemetry-glyph">×</span></button></div>)}</div></ToastContext.Provider>;
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) { return <ChromaSpotlightCard className={`panel ${className}`}>{children}</ChromaSpotlightCard>; }
export function PageTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) { return <div className="page-title"><div>{eyebrow && <div className="eyebrow"><span className="chroma-dot"/><DecryptedText text={eyebrow}/></div>}<h1><DecryptedText text={title}/><span className="heading-period">.</span></h1>{description && <p>{description}</p>}</div>{action && <div className="title-action">{action}</div>}</div>; }
export function Badge({ children, tone = '' }: { children: ReactNode; tone?: string }) { return <span className={`badge ${tone}`}>{children}</span>; }
export function StatusBadge({ status }: { status: unknown }) { const label = String(status ?? 'Unknown'); return <Badge tone={label.toLowerCase()}><span className="status-dot"/>{label}</Badge>; }
export function Money({ value, compact = false }: { value: unknown; compact?: boolean }) { const amount = Number(value ?? 0); const format = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0, notation: compact ? 'compact' : 'standard' }).format(n); return <CountUpMetric value={amount} format={format} className="mono"/>; }
export function Metric({ label, value, note, index = 1, accent = 'cyan' }: { label: string; value: ReactNode; note?: string; index?: number; accent?: string }) { return <Panel className={`metric accent-${accent}`}><span className="rgb-frame metric-frame" aria-hidden="true"/><div className="metric-top"><span><DecryptedText text={label}/></span><span className="metric-index">{String(index).padStart(2, '0')} //</span></div><div className="metric-value">{(typeof value === 'number' || typeof value === 'string') && Number.isFinite(Number(value)) ? <CountUpMetric value={Number(value)} format={n => Math.round(n).toLocaleString()}/> : value}</div>{note && <div className="metric-note"><span className="metric-tick"/>{note}</div>}<div className="metric-signal" aria-hidden="true">{[34,62,48,82].map(height => <i key={height} style={{ height: height + '%' }}/>)}</div></Panel>; }
export function Empty({ message = 'No records found.' }: { message?: string }) { return <div className="empty"><span className="empty-orbit"/><strong>{message}</strong></div>; }
export function Loading({ label = 'CLUTCHGRID / Loading live data…' }: { label?: string }) { return <div className="loading"><span aria-hidden="true" className="spin">...</span>{label}</div>; }
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) { return <div className="error-state"><span aria-hidden="true" className="telemetry-glyph">[!]</span><div><strong>Live data unavailable</strong><p>{message}</p>{onRetry && <button className="btn btn-quiet btn-small" onClick={onRetry}>Retry</button>}</div></div>; }
export function Modal({ title, children, onClose, size = 'normal' }: { title: string; children: ReactNode; onClose: () => void; size?: 'normal' | 'wide' | 'drawer' }) {
  const ref = useRef<HTMLElement>(null); const reduced = useReducedMotion();
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const element = ref.current; const previous = document.activeElement as HTMLElement | null;
    if (!element) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusables = () => Array.from(element.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, a[href], [tabindex="0"]')).filter(el => el.getClientRects().length);
    (focusables()[0] ?? element).focus();
    const keydown = (event: KeyboardEvent) => {
      const modals = document.querySelectorAll('[aria-modal="true"]');
      if (modals[modals.length - 1] !== element) return;
      if (event.key === 'Escape') { event.preventDefault(); close.current(); }
      if (event.key === 'Tab') { const items = focusables(); const first = items[0]; const last = items[items.length - 1]; if (!first) { event.preventDefault(); return; } if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); } }
    };
    document.addEventListener('keydown', keydown);
    const context = gsap.context(() => { if (!reduced) gsap.fromTo(element, { y: 16, scale: .98, opacity: 1 }, { y: 0, scale: 1, opacity: 1, duration: .42, force3D: true, ease: 'power3.out', clearProps: 'transform,opacity' }); }, element);
    return () => { context.revert(); document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, [reduced]);
  return <div className="modal-backdrop" data-lenis-prevent onMouseDown={e => e.target === e.currentTarget && onClose()}><section ref={ref} tabIndex={-1} className={`modal ${size}`} data-lenis-prevent role="dialog" aria-modal="true" aria-label={title}><span className="rgb-frame" aria-hidden="true"/><div className="modal-head"><div><div className="eyebrow">[ CONTROL OVERLAY ]</div><h2><DecryptedText text={title}/></h2></div><button className="icon-btn" aria-label="Close" onClick={onClose}>×</button></div>{children}</section></div>;
}
export function DataTable({ rows, columns, emptyText, rowKey, rowAction }: { rows: Row[]; columns: { key: string; label: string; render?: (value: unknown, row: Row) => ReactNode; className?: string }[]; emptyText?: string; rowKey?: string; rowAction?: (row: Row) => ReactNode }) {
  if (!rows.length) return <Empty message={emptyText}/>;
  return <div className="table-wrap w-full overflow-x-auto -mx-1 px-1" data-lenis-prevent tabIndex={0} role="region" aria-label="Scrollable data table"><table><thead><tr>{columns.map(column => <th key={column.key} className="whitespace-nowrap"><DecryptedText text={column.label}/></th>)}{rowAction && <th/>}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row[rowKey ?? 'id'] ?? index)}>{columns.map(column => <td className={column.className} key={column.key}>{column.render ? column.render(row[column.key], row) : typeof row[column.key] === 'number' ? <CountUpMetric value={Number(row[column.key])}/> : String(row[column.key] ?? '—')}</td>)}{rowAction && <td className="row-actions">{rowAction(row)}</td>}</tr>)}</tbody></table></div>;
}
export function IconButton({ children, onClick, label, danger = false }: { children: ReactNode; onClick: () => void; label: string; danger?: boolean }) { return <button className={`icon-btn ${danger ? 'danger' : ''}`} title={label} aria-label={label} onClick={onClick}>{children}</button>; }
export function Skeleton({ className = '' }: { className?: string }) { return <div className={`skeleton ${className}`}/>; }
