import { DecryptedText } from './components/motion/DecryptedText';
import { DefenseSlideContent, defenseSlides } from './components/presentation/DefenseSlides';
import { Modal } from './ui';
import './components/presentation/defense.css';
import './components/diagrams/diagrams.css';
import { BrandLogo } from './components/BrandLogo';
import { gsap } from 'gsap';
import { SlidingChromaTabs } from './components/motion/SlidingChromaTabs';
import { CountUpMetric } from './components/motion/CountUpMetric';
import { useReducedMotion } from './components/motion/useReducedMotion';
import { MagnetPill } from './components/motion/MagnetPill';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, AnalyticalQuery, Health, QueryResult, useConnectionState } from './api';
import { useLive } from './useLive';
import { Badge, DataTable, ErrorState, Loading, PageTitle, Panel, useToast } from './ui';

export function Presentation() {
  const connection = useConnectionState();
  const [slide, setSlide] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const wasFullscreen = useRef(false);
  const fullscreenExitTime = useRef(-Infinity);
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const health = useLive(() => api<Health>('/system/health'));
  const deck = defenseSlides[slide];
  const diagramSlide = slide === 5 || slide === 7;
  useEffect(() => {
    const changed = () => {
      const active = Boolean(document.fullscreenElement);
      if (wasFullscreen.current && !active) fullscreenExitTime.current = performance.now();
      wasFullscreen.current = active;
    };
    document.addEventListener('fullscreenchange', changed);
    changed();
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  const go = useCallback((next: number) => {
    setSlide(Math.max(0, Math.min(defenseSlides.length - 1, next)));
    setDrawer(false);
  }, []);
  useEffect(() => {
    content.current?.scrollTo({ top: 0, behavior: 'instant' });
    previous.current = slide;
    const ctx = gsap.context(() => {
      if (reduced) return;
      const timeline = gsap.timeline();
      timeline.fromTo('.defense-slide-inner', { y: 16, scale: .98 }, { y: 0, scale: 1, force3D: true, duration: .42, ease: 'power3.out', clearProps: 'transform,opacity' });
      timeline.fromTo('.academic-card, .student-card, .demo-launch-card', { y: 16, scale: .98 }, { y: 0, scale: 1, force3D: true, duration: .42, stagger: .045, ease: 'power3.out', clearProps: 'transform,opacity' }, .1);
    }, root);
    return () => ctx.revert();
  }, [slide, reduced]);
  useEffect(() => {
    const ctx = gsap.context(() => { gsap.to(progress.current, { scaleX: (slide + 1) / defenseSlides.length, duration: reduced ? 0 : .5, ease: 'power3.out', overwrite: true }); }, root);
    return () => ctx.kill();
  }, [slide, reduced]);
  useEffect(() => {
    const timer = window.setInterval(() => void health.refresh(), 30000);
    return () => window.clearInterval(timer);
  }, [health.refresh]);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (drawer) return;
      const target = event.target as Element | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => setFullscreenError('Unable to exit fullscreen.'));
        else if (performance.now() - fullscreenExitTime.current > 600) navigate('/');
        return;
      }
      if (target?.closest('.diagram-engine')) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || (event.code === 'Space' && !target?.closest('button, a, [role="button"]'))) { event.preventDefault(); go(slide + 1); }
      else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); go(slide - 1); }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [slide, drawer, go, navigate]);
  async function fullscreen() {
    setFullscreenError('');
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await root.current?.requestFullscreen(); }
    catch { setFullscreenError('Fullscreen is unavailable in this browser. The presentation remains ready.'); }
  }
  return <div ref={root} className={`presentation academic-deck ${diagramSlide ? 'academic-deck-diagram' : ''}`} data-lenis-prevent>
    <header className="defense-header"><Link to="/" className="brand deck-brand" aria-label="CLUTCHGRID home"><BrandLogo compact/><span className="brand-wordmark">CLUTCHGRID</span></Link><span className="defense-course">DS211 / DATABASE SYSTEMS DEFENSE</span><div className="defense-header-actions"><span className={`defense-mode ${connection.mode === 'demo' || health.data?.connected ? 'ready' : ''}`}><i/>{connection.mode === 'demo' ? 'DEMO / READY' : health.data?.connected ? 'SQL / LIVE' : connection.probing ? 'CONNECTING' : 'SQL / OFFLINE'}</span><button onClick={() => setDrawer(true)} aria-haspopup="dialog">SLIDES [17]</button><button aria-label="Toggle fullscreen" onClick={() => void fullscreen()}>[ FULL ]</button><button aria-label="Exit presentation" onClick={() => navigate('/')}>EXIT ×</button></div></header>
    <div className="defense-progress" role="progressbar" aria-label="Presentation progress" aria-valuemin={1} aria-valuemax={17} aria-valuenow={slide + 1}><span ref={progress}/></div>
    {fullscreenError && <div className="defense-fullscreen-message" role="status">{fullscreenError}</div>}
    <main ref={content} className="defense-stage" data-lenis-prevent><article className={`defense-slide-inner ${slide === 0 ? 'defense-cover' : slide === 16 ? 'defense-closing' : ''}`} aria-label={`Slide ${slide + 1}: ${deck.label}`}>
      <div className="defense-slide-kicker"><span>{String(slide + 1).padStart(2, '0')} // {deck.section}</span><span>CLUTCHGRID / ACADEMIC DEFENSE</span></div>
      {(slide === 0 || slide === 16) && <BrandLogo className="defense-hero-logo"/>}
      <div className="defense-title"><h1><DecryptedText key={slide} text={deck.title}/></h1><p>{deck.subtitle}</p></div>
      <div className="defense-slide-body" key={slide}><DefenseSlideContent slide={slide} health={health.data} healthLoading={health.loading} healthError={health.error} mode={connection.mode}/></div>
    </article></main>
    <footer className="defense-footer"><button className="defense-index-trigger" onClick={() => setDrawer(true)} aria-haspopup="dialog"><b>{String(slide + 1).padStart(2, '0')}</b><span>/ 17</span><small>{deck.label}</small><span>≡</span></button><div className="defense-key-help"><span>← → / SPACE</span><span>ESC EXIT</span></div><div className="defense-footer-nav"><button disabled={slide === 0} onClick={() => go(slide - 1)}>← PREVIOUS</button><button disabled={slide === defenseSlides.length - 1} onClick={() => go(slide + 1)}>NEXT →</button></div></footer>
    {drawer && <Modal title="Defense slide index" size="wide" onClose={() => setDrawer(false)}><div className="defense-jump-grid">{defenseSlides.map((item, index) => <button key={item.label} className={slide === index ? 'active' : ''} aria-current={slide === index ? 'step' : undefined} onClick={() => go(index)}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.label}</strong><small>{item.section}</small></button>)}</div><p className="academic-footnote">Select any slide to jump directly to its content. Escape closes this index.</p></Modal>}
  </div>;
}
