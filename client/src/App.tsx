import { CountUpMetric } from './components/motion/CountUpMetric';
import { TacticalCursor } from './components/motion/TacticalCursor';
import { GamingInteractions } from './components/motion/GamingInteractions';
import { DecryptedText } from './components/motion/DecryptedText';
import { BrandLogo } from './components/BrandLogo';
import { ChromaWaveBackground } from './components/motion/ChromaWaveBackground';
import { SmoothScrollProvider } from './components/motion/SmoothScrollProvider';
import { MotionStage } from './components/motion/MotionStage';
import { SlidingChromaTabs } from './components/motion/SlidingChromaTabs';
import { FormEvent, lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api, getAdminToken, Health, resetDemoData, retryLiveConnection, setAdminToken, useConnectionState } from './api';
import { Dashboard } from './Dashboard';
import { useLive } from './useLive';
const InsightsView = lazy(() => import('./insights/InsightsView'));
const Tournaments = lazy(() => import('./pages').then(m => ({ default: m.Tournaments })));
const Matches = lazy(() => import('./Competition').then(m => ({ default: m.Matches })));
const Teams = lazy(() => import('./Competition').then(m => ({ default: m.Teams })));
const DefenseDeck = lazy(() => import('./Defense').then(m => ({ default: m.Presentation })));
const SqlLab = lazy(() => import('./SqlLab').then(m => ({ default: m.SqlLab })));
function RouteFallback() { return <div className="route-loading" role="status">CLUTCHGRID / LOADING WORKSPACE...</div>; }
import { Modal, useToast } from './ui';

const navigation = [
  { label: 'OVERVIEW', items: [{ path: '/', title: 'Home', index: '01', exact: true }, { path: '/insights', title: 'Insights', index: '02', exact: true }] },
  { label: 'COMPETITION', items: [{ path: '/tournaments', title: 'Tournaments', index: '03', exact: false }, { path: '/matches', title: 'Matches & stats', index: '04', exact: false }, { path: '/teams', title: 'Teams & people', index: '05', exact: false }] },
  { label: 'DATABASE', items: [{ path: '/sql-lab', title: 'Live SQL explorer', index: '06', exact: false }] }
];

function Workspace() {
  const location = useLocation();
  const insights = location.pathname.replace(/\/$/, '') === '/insights';
  const [previous, setPrevious] = useState(insights ? null : location);
  useEffect(() => {
    if (!insights) setPrevious(location);
  }, [location, insights]);
  const workspace = insights ? previous : location;
  return <>
    {workspace && <div hidden={insights}>
      <MotionStage routeKey={workspace.pathname}><Suspense fallback={<RouteFallback/>}><Routes location={workspace}><Route path="/" element={<Dashboard/>}/><Route path="/tournaments" element={<Tournaments/>}/><Route path="/matches" element={<Matches openWizard={new URLSearchParams(workspace.search).get('new') === '1'}/>}/><Route path="/teams" element={<Teams/>}/><Route path="/sql-lab" element={<SqlLab/>}/><Route path="*" element={<Dashboard/>}/></Routes></Suspense></MotionStage>
    </div>}
    {insights && <MotionStage routeKey="/insights">
      <Suspense fallback={<RouteFallback/>}><InsightsView/></Suspense>
    </MotionStage>}
  </>;
}

function MenuIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>;
}

function CloseIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
}

function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation(); const toast = useToast(); const connection = useConnectionState(); const health = useLive(() => api<Health>('/system/health'), []); const [resetOpen, setResetOpen] = useState(false); const [resetText, setResetText] = useState(''); const [token, setToken] = useState(getAdminToken()); const [resetting, setResetting] = useState(false); const demoMode = connection.mode === 'demo';
  useEffect(() => { const timer = window.setInterval(() => void health.refresh(), 30000); return () => window.clearInterval(timer); }, [health.refresh]);
  useEffect(() => { if (location.pathname === '/matches' && new URLSearchParams(location.search).get('new') === '1') history.replaceState({}, '', '/matches'); }, [location]);
  async function reset(e: FormEvent) { e.preventDefault(); setResetting(true); setAdminToken(token); try { if (demoMode) { await resetDemoData(); toast('Standalone demo data restored to its original 273-row seed.'); } else { await api<{ message: string; health: Health }>('/system/reset-db', 'POST', { confirm: resetText }); toast('Database recreated and seeded successfully.'); } setResetOpen(false); setResetText(''); await health.refresh(); window.setTimeout(() => void health.refresh(), 1000); } catch (err) { toast(err instanceof Error ? err.message : 'Database reset failed.', 'error'); } finally { setResetting(false); } }
  useEffect(() => { setNavOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!navOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener('keydown', onKey); };
  }, [navOpen]);
  const resetTextValid = resetText === 'RESET EsportsTournamentDB_Reviewed';
  return <div className="app-shell overflow-x-clip max-w-full">
    <header className="mobile-header lg:hidden sticky top-0 z-40 bg-[#0a0e1a]/95 backdrop-blur-md border-b border-white/10 px-4 h-14 flex items-center justify-between gap-2">
      <Link to="/" aria-label="Home" className="shrink-0"><BrandLogo/></Link>
      <div className="flex items-center gap-2">
        <span className="mobile-mode"><i/>{connection.probing ? 'SYNC' : demoMode ? 'DEMO' : health.data?.connected ? 'LIVE' : 'OFFLINE'}</span>
        <Link to="/presentation" className="mobile-present min-h-[36px] flex items-center px-2.5">PRESENT</Link>
        <button
          type="button"
          className="mobile-menu-btn w-10 h-10 flex items-center justify-center rounded-md border border-cyan-400/35 bg-white/5 text-slate-100 hover:border-cyan-400/70 transition-colors"
          aria-label={navOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={navOpen}
          aria-controls="mobile-navigation"
          onClick={() => setNavOpen(open => !open)}
        >
          {navOpen ? <CloseIcon/> : <MenuIcon/>}
        </button>
      </div>
    </header>
    {navOpen && (
      <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setNavOpen(false)} aria-hidden="true"/>
        <aside className="fixed inset-y-0 left-0 z-50 w-[min(320px,85vw)] bg-[#0a0e1a] border-r border-white/10 p-5 flex flex-col gap-4 overflow-y-auto shadow-2xl" data-lenis-prevent>
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <Link to="/" onClick={() => setNavOpen(false)} aria-label="Home"><BrandLogo/></Link>
            <button
              type="button"
              className="w-11 h-11 flex items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 hover:border-cyan-400/60"
              aria-label="Close navigation menu"
              onClick={() => setNavOpen(false)}
            >
              <CloseIcon/>
            </button>
          </div>
          <nav id="mobile-navigation" aria-label="Mobile navigation" className="flex flex-col flex-1 gap-1">
            {navigation.map(group => (
              <div className="nav-group !mb-3" key={group.label}>
                <span className="nav-label block mb-1.5">{group.label}</span>
                <div className="flex flex-col gap-1">
                  {group.items.map(item => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.exact}
                      className={({ isActive }) => `nav-link min-h-[44px] px-3 rounded-md flex items-center gap-3 border transition-colors ${isActive ? 'active bg-cyan-400/10 border-cyan-400/35 text-white' : 'border-transparent text-slate-300 hover:bg-white/5'}`}
                      onClick={() => setNavOpen(false)}
                    >
                      <span className="nav-index text-cyan-400">{item.index} //</span>
                      <span className="text-sm font-medium">{item.title}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
            <div className="mt-auto pt-4 border-t border-white/10">
              <Link
                className="btn btn-primary w-full min-h-[44px] flex items-center justify-center gap-2 text-xs"
                to="/presentation"
                onClick={() => setNavOpen(false)}
              >
                17-Slide Presentation →
              </Link>
            </div>
          </nav>
        </aside>
      </div>
    )}
    <aside className="sidebar" data-lenis-prevent><Link to="/" className="brand sidebar-brand" aria-label="CLUTCHGRID home"><BrandLogo responsive/><small className="brand-subtitle">ESPORTS TOURNAMENT COMMAND</small></Link><div className="sidebar-rule"/><div className="sidebar-section">OPERATIONS</div><SlidingChromaTabs activeKey={location.pathname} className="sidebar-navigation">{navigation.map(group => <div className="nav-group" key={group.label}><span className="nav-label">{group.label}</span>{group.items.map(item => <NavLink to={item.path} key={item.path} end={item.exact} aria-label={item.title} title={`${item.index} // ${item.title}`} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><span className="nav-index">{item.index} //</span><span><DecryptedText text={item.title}/></span>{item.title === 'Live SQL explorer' && <span className="nav-count"><CountUpMetric value={27}/></span>}</NavLink>)}</div>)}</SlidingChromaTabs></aside>
    <main className="main-area"><header className="topbar"><span className="rgb-frame" aria-hidden="true"/><div className="breadcrumbs"><span>CLUTCHGRID</span><i>/</i><strong>{navigation.flatMap(g => g.items).find(i => i.path === location.pathname)?.title ?? 'COMMAND CENTER'}</strong></div><div className="topbar-right"><div className={`db-health ${demoMode ? 'demo' : ''}`}><span className="rgb-frame" aria-hidden="true"/><span className={`health-lamp ${health.data?.connected || demoMode ? 'connected' : ''}`}/><div><strong>{connection.probing ? 'CONNECTING' : demoMode ? 'STANDALONE DEMO MODE' : health.data?.connected ? 'SQL SERVER LIVE' : health.loading || connection.probing ? 'CONNECTING' : 'DATABASE OFFLINE'}</strong><small>{demoMode ? 'In-Memory DB' : health.data?.database ?? 'EsportsTournamentDB_Reviewed'} · {health.data?.totalRows != null || demoMode ? <CountUpMetric value={health.data?.totalRows ?? 273}/> : '—'} rows</small></div>{demoMode ? <button className="reconnect-btn" onClick={() => void retryLiveConnection().then(() => health.refresh())}>Reconnect SQL</button> : <button className="health-refresh" title="Refresh database status" aria-label="Refresh database status" onClick={() => void health.refresh()}><span aria-hidden="true" className="telemetry-glyph">↺</span></button>}</div><Link to="/presentation" className="btn btn-quiet btn-small top-presentation"><span aria-hidden="true" className="telemetry-glyph">07</span>Present <span className="keycap">06</span></Link><button className="btn btn-reset btn-small" onClick={() => { setResetText(''); setToken(getAdminToken()); setResetOpen(true); }}><span aria-hidden="true" className="telemetry-glyph">↺</span>Reset / Seed DB</button></div></header><div className="content-area"><Workspace/><footer className="app-footer"><span>CLUTCHGRID <i>·</i> ESPORTS TOURNAMENT COMMAND</span><span>SQL SERVER / LIVE PROJECT</span></footer></div></main>
    {resetOpen && <Modal title={demoMode ? 'Reset standalone demo data' : 'Reset & reseed database'} onClose={() => { if (!resetting) setResetOpen(false); }}><div className="reset-warning"><span><span aria-hidden="true" className="telemetry-glyph">[!]</span></span><div><strong>{demoMode ? 'Restore this browser to the original demo snapshot.' : 'This replaces the tournament database.'}</strong><p>{demoMode ? 'Local demo changes will be replaced with the reviewed 12-table, 273-row seed. No SQL Server is modified.' : <>The reviewed SQL script drops and recreates <code>EsportsTournamentDB_Reviewed</code>, then reloads its reference data.</>}</p></div></div><form onSubmit={reset}><label className="field"><span>Type the confirmation phrase</span><input autoFocus value={resetText} onChange={e => setResetText(e.target.value)} placeholder="RESET EsportsTournamentDB_Reviewed"/></label>{!demoMode && <label className="field reset-token-field"><span>Admin bearer token <small>(only needed when configured on the server)</small></span><input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} placeholder="Optional API admin token"/></label>}<div className="modal-actions"><button type="button" className="btn btn-quiet" disabled={resetting} onClick={() => setResetOpen(false)}>Cancel</button><button className="btn btn-danger" disabled={!resetTextValid || resetting}>{resetting ? <><span aria-hidden="true" className="spin">...</span>Resetting…</> : <><span aria-hidden="true" className="telemetry-glyph">→</span>{demoMode ? 'Restore demo seed' : 'Reset database'}</>}</button></div></form></Modal>}
  </div>;
}

export default function App() { const location = useLocation(); return <SmoothScrollProvider><TacticalCursor/><GamingInteractions/><ChromaWaveBackground/>{location.pathname === '/presentation' ? <Suspense fallback={<RouteFallback/>}><DefenseDeck/></Suspense> : <AppShell/>}</SmoothScrollProvider>; }
