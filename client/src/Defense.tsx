import { DecryptedText } from './components/motion/DecryptedText';
import { DefenseSlideContent, defenseSlides } from './components/presentation/DefenseSlides';
import { Modal } from './ui';
import './components/presentation/defense.css';
import './components/diagrams/diagrams.css';
import { gsap } from 'gsap';
import { useReducedMotion } from './components/motion/useReducedMotion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, Health, useConnectionState } from './api';
import { useLive } from './useLive';

export function Presentation() {
  const connection = useConnectionState();
  const [slide, setSlide] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showExitBtn, setShowExitBtn] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const hideExitTimer = useRef<number>();
  const wasFullscreen = useRef(false);
  const fullscreenExitTime = useRef(-Infinity);
  const reduced = useReducedMotion();
  const navigate = useNavigate();
  const health = useLive(() => api<Health>('/system/health'));
  const deck = defenseSlides[slide];
  const diagramSlide = slide === 4 || slide === 6;

  useEffect(() => {
    const changed = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (wasFullscreen.current && !active) fullscreenExitTime.current = performance.now();
      wasFullscreen.current = active;
      if (!active) {
        setShowExitBtn(false);
        window.clearTimeout(hideExitTimer.current);
      }
    };
    document.addEventListener('fullscreenchange', changed);
    changed();
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onMove = () => {
      setShowExitBtn(true);
      window.clearTimeout(hideExitTimer.current);
      hideExitTimer.current = window.setTimeout(() => setShowExitBtn(false), 2500);
    };
    window.addEventListener('mousemove', onMove);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.clearTimeout(hideExitTimer.current);
    };
  }, [isFullscreen]);

  const go = useCallback((next: number) => {
    setSlide(Math.max(0, Math.min(defenseSlides.length - 1, next)));
    setDrawer(false);
  }, []);

  useEffect(() => {
    content.current?.scrollTo({ top: 0, behavior: 'instant' });
    const ctx = gsap.context(() => {
      if (reduced) return;
      const timeline = gsap.timeline();
      timeline.fromTo('.defense-slide-inner', { y: 12, scale: 0.99 }, { y: 0, scale: 1, force3D: true, duration: 0.36, ease: 'power3.out', clearProps: 'transform,opacity' });
      timeline.fromTo('.academic-card, .student-card, .demo-launch-card', { y: 12, scale: 0.99 }, { y: 0, scale: 1, force3D: true, duration: 0.36, stagger: 0.035, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.08);
    }, root);
    return () => ctx.revert();
  }, [slide, reduced]);

  useEffect(() => {
    if (isFullscreen || !progress.current) return;
    const ctx = gsap.context(() => {
      gsap.to(progress.current, { scaleX: (slide + 1) / defenseSlides.length, duration: reduced ? 0 : 0.45, ease: 'power3.out', overwrite: true });
    }, root);
    return () => ctx.kill();
  }, [slide, reduced, isFullscreen]);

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
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || (event.code === 'Space' && !target?.closest('button, a, [role="button"]'))) {
        event.preventDefault();
        go(slide + 1);
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        go(slide - 1);
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [slide, drawer, go, navigate]);

  async function toggleFullscreen() {
    setFullscreenError('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenError('Fullscreen is unavailable in this browser. The presentation remains ready.');
    }
  }

  return (
    <div
      ref={root}
      className={`presentation academic-deck ${diagramSlide ? 'academic-deck-diagram' : ''} ${isFullscreen ? 'is-fullscreen' : ''}`}
      data-lenis-prevent
    >
      {!isFullscreen && (
        <>
          <header className="defense-header">
            <Link to="/" className="defense-brand-link" aria-label="Return to Dashboard">
              <span className="defense-brand-badge">DB</span>
              <span className="defense-brand-title">Esports Tournament DB</span>
            </Link>
            <span className="defense-course">EELU // DATABASE SYSTEMS — PRACTICAL LAB PROJECT</span>
            <div className="defense-header-actions">
              <span className={`defense-mode ${connection.mode === 'demo' || health.data?.connected ? 'ready' : ''}`}>
                <i />
                {connection.mode === 'demo' ? 'DEMO / READY' : health.data?.connected ? 'SQL / LIVE' : connection.probing ? 'CONNECTING' : 'SQL / OFFLINE'}
              </span>
              <button onClick={() => setDrawer(true)} aria-haspopup="dialog">SLIDES [{defenseSlides.length}]</button>
              <button aria-label="Enter fullscreen" onClick={() => void toggleFullscreen()}>[ FULL ]</button>
              <button aria-label="Exit presentation" onClick={() => navigate('/')}>EXIT ×</button>
            </div>
          </header>
          <div className="defense-progress" role="progressbar" aria-label="Presentation progress" aria-valuemin={1} aria-valuemax={defenseSlides.length} aria-valuenow={slide + 1}>
            <span ref={progress} style={{ transform: `scaleX(${1 / defenseSlides.length})` }} />
          </div>
        </>
      )}

      {isFullscreen && (
        <button
          className={`defense-exit-fullscreen ${showExitBtn ? 'visible' : ''}`}
          onClick={() => void toggleFullscreen()}
          aria-label="Exit Fullscreen"
        >
          Exit Fullscreen (Esc)
        </button>
      )}

      {fullscreenError && !isFullscreen && (
        <div className="defense-fullscreen-message" role="status">{fullscreenError}</div>
      )}

      <main ref={content} className="defense-stage" data-lenis-prevent>
        <article
          className={`defense-slide-inner ${slide === 0 ? 'defense-cover' : slide === defenseSlides.length - 1 ? 'defense-closing' : ''}`}
          aria-label={`Slide ${slide + 1}: ${deck.label}`}
        >
          <div className="defense-slide-kicker">
            <span>{String(slide + 1).padStart(2, '0')} // {deck.section}</span>
            <span>EELU · DATABASE SYSTEMS</span>
          </div>
          <div className="defense-title">
            <h1><DecryptedText key={slide} text={deck.title} /></h1>
            <p>{deck.subtitle}</p>
          </div>
          <div className="defense-slide-body" key={slide}>
            <DefenseSlideContent
              slide={slide}
              health={health.data}
              healthLoading={health.loading}
              healthError={health.error}
              mode={connection.mode}
            />
          </div>
        </article>
      </main>

      {!isFullscreen && (
        <footer className="defense-footer">
          <button className="defense-index-trigger" onClick={() => setDrawer(true)} aria-haspopup="dialog">
            <b>{String(slide + 1).padStart(2, '0')}</b>
            <span>/ {defenseSlides.length}</span>
            <small>{deck.label}</small>
            <span>≡</span>
          </button>
          <div className="defense-key-help">
            <span>← → / SPACE</span>
            <span>ESC EXIT</span>
          </div>
          <div className="defense-footer-nav">
            <button disabled={slide === 0} onClick={() => go(slide - 1)}>← PREVIOUS</button>
            <button disabled={slide === defenseSlides.length - 1} onClick={() => go(slide + 1)}>NEXT →</button>
          </div>
        </footer>
      )}

      {drawer && !isFullscreen && (
        <Modal title="Presentation slide index" size="wide" onClose={() => setDrawer(false)}>
          <div className="defense-jump-grid">
            {defenseSlides.map((item, index) => (
              <button
                key={item.label}
                className={slide === index ? 'active' : ''}
                aria-current={slide === index ? 'step' : undefined}
                onClick={() => go(index)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                <strong>{item.label}</strong>
                <small>{item.section}</small>
              </button>
            ))}
          </div>
          <p className="academic-footnote">Select any slide to jump directly. Escape closes this index.</p>
        </Modal>
      )}
    </div>
  );
}
