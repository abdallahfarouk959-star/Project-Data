import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from './useReducedMotion';

export function TacticalCursor() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [portal, setPortal] = useState<Element>(document.body);
  useEffect(() => {
    const sync = () => setPortal(document.fullscreenElement ?? document.body);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const tip = root.querySelector<HTMLElement>('.tactical-tip')!;
    const wave = root.querySelector<HTMLElement>('.tactical-shockwave')!;
    const media = matchMedia('(pointer: fine)');
    let x = 0, y = 0, frame = 0, visible = false, pressed = false, hover = false, scale = 1;
    let shockwave: Animation | undefined;
    const draw = () => {
      frame = 0;
      const target = pressed ? .8 : hover ? 1.25 : 1;
      scale += (target - scale) * .3;
      tip.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
      if (!reduced && visible && !document.hidden && Math.abs(scale - target) > .001) frame = requestAnimationFrame(draw);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const setVisible = (next: boolean) => {
      visible = next;
      if (root.dataset.visible === String(next)) return;
      root.dataset.visible = String(next);
      document.documentElement.classList.toggle('tactical-active', next);
    };
    const hide = () => { setVisible(false); cancelAnimationFrame(frame); frame = 0; };
    const move = (e: PointerEvent) => {
      if (!media.matches || e.pointerType === 'touch') { hide(); return; }
      x = e.clientX; y = e.clientY;
      setVisible(true);
      hover = Boolean((e.target as Element)?.closest('button,a,input,select,textarea,[role="button"],[data-interactive],tbody tr,.chroma-card,[data-kinetic-card]'));
      if (root.dataset.hover !== String(hover)) root.dataset.hover = String(hover);
      schedule();
    };
    const down = (e: PointerEvent) => {
      move(e);
      if (!visible) return;
      pressed = true; schedule();
      wave.style.transform = `translate3d(${x}px,${y}px,0)`;
      shockwave?.cancel();
      if (!reduced) shockwave = wave.animate([{ opacity: .85, scale: '.2' }, { opacity: 0, scale: '2.8' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)' });
    };
    const up = () => { pressed = false; schedule(); };
    const visibility = () => { if (document.hidden) hide(); };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerdown', down, { passive: true });
    document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    document.documentElement.addEventListener('pointerleave', hide);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', hide); media.addEventListener('change', hide);
    return () => {
      hide(); shockwave?.cancel();
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerdown', down); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      document.documentElement.removeEventListener('pointerleave', hide); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('blur', hide); media.removeEventListener('change', hide);
    };
  }, [reduced, portal]);
  return createPortal(<div ref={ref} className="tactical-cursor" aria-hidden="true"><div className="tactical-tip"><svg width="27" height="32" viewBox="0 0 27 32"><defs><linearGradient id="tactical-edge" x2="1" y2="1"><stop className="cursor-stop" stopColor="#00F2FE"/><stop offset="1" stopColor="#FF007A"/></linearGradient></defs><path d="M2 2 L24 21 L13 22 L8 30 Z" fill="#05070D" stroke="url(#tactical-edge)" strokeWidth="1.8" strokeLinejoin="miter"/></svg></div><div className="tactical-shockwave"/></div>, portal);
}
