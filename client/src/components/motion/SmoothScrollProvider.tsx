import { ReactNode, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { useReducedMotion } from './useReducedMotion';
import 'lenis/dist/lenis.css';

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const { pathname } = useLocation();
  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ duration: 1.05, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, prevent: node => Boolean(node.closest('aside, [data-lenis-prevent], [role="dialog"], [role="listbox"]')) });
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.lagSmoothing(0);
    let running = false;
    const blockers = '[aria-modal="true"], .presentation';
    const sync = () => {
      const next = !document.hidden && !document.querySelector(blockers) && !document.fullscreenElement;
      if (next === running) return;
      running = next;
      if (running) { lenis.start(); gsap.ticker.add(tick); }
      else { lenis.stop(); gsap.ticker.remove(tick); }
    };
    const containsBlocker = (nodes: NodeList) => {
      for (const node of nodes) {
        if (node instanceof Element && (node.matches(blockers) || node.querySelector(blockers))) return true;
      }
      return false;
    };
    const observer = new MutationObserver(records => {
      if (records.some(record => containsBlocker(record.addedNodes) || containsBlocker(record.removedNodes))) sync();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => { observer.disconnect(); document.removeEventListener('fullscreenchange', sync); document.removeEventListener('visibilitychange', sync); gsap.ticker.remove(tick); lenis.destroy(); };
  }, [reduced]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  return <>{children}</>;
}
