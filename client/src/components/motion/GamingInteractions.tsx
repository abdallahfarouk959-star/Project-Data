import { useEffect } from 'react';
import { gsap } from 'gsap';
import { useReducedMotion } from './useReducedMotion';

export function bindMagnet(element: HTMLElement) {
  let box: DOMRect | undefined;
  const x = gsap.quickTo(element, 'x', { duration: .25, ease: 'power3.out' });
  const y = gsap.quickTo(element, 'y', { duration: .25, ease: 'power3.out' });
  const enter = () => { box = element.getBoundingClientRect(); };
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || element.matches(':disabled')) return;
    box ??= element.getBoundingClientRect();
    x((e.clientX - box.left - box.width / 2) * .12);
    y((e.clientY - box.top - box.height / 2) * .18);
  };
  const leave = () => {
    x.tween.pause(); y.tween.pause();
    gsap.to(element, { x: 0, y: 0, duration: .65, ease: 'elastic.out(1, 0.45)', overwrite: true });
  };
  element.addEventListener('pointerenter', enter); element.addEventListener('pointermove', move); element.addEventListener('pointerleave', leave);
  return () => {
    element.removeEventListener('pointerenter', enter); element.removeEventListener('pointermove', move); element.removeEventListener('pointerleave', leave);
    x.tween.kill(); y.tween.kill(); gsap.killTweensOf(element); gsap.set(element, { clearProps: 'transform' });
  };
}

const cards = '.chroma-card,.academic-card,.student-card,.demo-launch-card,.tournament-card,.match-card,.concept-card,.rule-card,.insight-kpi,.mapping-card,.implementation-card';
const headings = 'h1,h2,h3,.nav-link,.metric-top>span:first-child,th,.match-mini-title,.tournament-name';
const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*<>';

export function GamingInteractions() {
  const reduced = useReducedMotion();
  useEffect(() => {
    const media = matchMedia('(pointer: fine)');
    if (reduced || !media.matches) return;
    const magnets = new Map<HTMLElement, () => void>();
    const decodes = new Map<HTMLElement, () => void>();
    let active: HTMLElement | null = null;
    let target: HTMLElement | null = null;
    let box: DOMRect | null = null;
    let frame = 0, px = 0, py = 0;
    const values = new WeakMap<HTMLElement, Record<string, number>>();
    const update = (card: HTMLElement, last: Record<string, number>, key: string, value: number, unit: 'px' | 'deg') => {
      if (key in last && Math.abs(last[key] - value) < (unit === 'px' ? .5 : .05)) return;
      last[key] = value;
      card.style.setProperty(key, value + unit);
    };
    const deactivate = () => {
      const last = active && values.get(active);
      if (last) {
        delete last['--tilt-x'];
        delete last['--tilt-y'];
      }
      active?.style.removeProperty('--tilt-x');
      active?.style.removeProperty('--tilt-y');
      active?.removeAttribute('data-kinetic-active');
      active = null;
      box = null;
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      target = null;
      deactivate();
    };
    const draw = () => {
      frame = 0;
      if (!target?.isConnected) { reset(); return; }
      const bounds = target === active && box ? box : target.getBoundingClientRect();
      if (px < bounds.left || px > bounds.right || py < bounds.top || py > bounds.bottom) {
        reset();
        return;
      }
      if (!active || target !== active) {
        deactivate();
        active = target;
        if (!active.hasAttribute('data-kinetic-card')) active.dataset.kineticCard = '';
        active.dataset.kineticActive = '';
        if (!active.querySelector(':scope > .chroma-spotlight')) {
          for (const name of ['kinetic-border', 'chroma-spotlight']) {
            const layer = document.createElement('span');
            layer.className = name;
            layer.setAttribute('aria-hidden', 'true');
            active.prepend(layer);
          }
        }
      }
      box = bounds;
      const x = px - box.left, y = py - box.top;
      let last = values.get(active);
      if (!last) {
        last = {};
        values.set(active, last);
      }
      update(active, last, '--spotlight-x', x, 'px');
      update(active, last, '--spotlight-y', y, 'px');
      update(active, last, '--tilt-x', -(y / Math.max(1, box.height) - .5) * 7, 'deg');
      update(active, last, '--tilt-y', (x / Math.max(1, box.width) - .5) * 7, 'deg');
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      target = (e.target as Element).closest<HTMLElement>(cards);
      px = e.clientX;
      py = e.clientY;
      if ((target || active) && !frame) frame = requestAnimationFrame(draw);
    };
    const invalidateBounds = () => {
      box = null;
      if (target && !frame) frame = requestAnimationFrame(draw);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target as Element;
      const magnetic = target.closest<HTMLElement>('button:not(.magnet-pill):not(.chroma-select-trigger),a.nav-link,a.btn,.sidebar-presentation,.db-health');
      if (magnetic && !magnets.has(magnetic)) magnets.set(magnetic, bindMagnet(magnetic));
      const heading = target.closest<HTMLElement>(headings);
      if (!heading || heading.querySelector('.decrypted-text') || heading.contains(e.relatedTarget as Node | null)) return;
      decodes.get(heading)?.();
      const nodes: { node: Text; text: string }[] = [];
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        if (node.data.trim() && !node.parentElement?.closest('[aria-hidden="true"],.heading-period,.nav-index,.nav-count,.count-up')) nodes.push({ node, text: node.data });
      }
      let raf = 0, start = 0, last = -1;
      const restore = () => { cancelAnimationFrame(raf); nodes.forEach(({ node, text }) => { node.data = text; }); heading.classList.remove('is-scrambling'); decodes.delete(heading); };
      decodes.set(heading, restore); heading.classList.add('is-scrambling');
      const tick = (time: number) => {
        start ||= time;
        const progress = Math.min(1, (time - start) / 280), step = Math.floor((time - start) / 32);
        if (step !== last) nodes.forEach(({ node, text }) => { node.data = Array.from(text).map((c, i) => /\s/.test(c) || i < text.length * progress ? c : glyphs[Math.floor(Math.random() * glyphs.length)]).join(''); });
        last = step;
        if (progress < 1 && heading.isConnected && !document.hidden) raf = requestAnimationFrame(tick); else restore();
      };
      raf = requestAnimationFrame(tick);
    };
    const observer = new MutationObserver(records => {
      const removed = records.some(record => {
        for (const node of record.removedNodes) if (node.nodeType === Node.ELEMENT_NODE) return true;
        return false;
      });
      if (!removed) return;
      if (active && !active.isConnected) reset();
      magnets.forEach((dispose, element) => {
        if (!element.isConnected) { dispose(); magnets.delete(element); }
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const visibility = () => { if (document.hidden) { reset(); decodes.forEach(dispose => dispose()); } };
    document.addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerover', over, { passive: true });
    window.addEventListener('blur', reset); document.documentElement.addEventListener('pointerleave', reset); document.addEventListener('scroll', invalidateBounds, true); window.addEventListener('resize', invalidateBounds); document.addEventListener('visibilitychange', visibility);
    return () => {
      reset(); observer.disconnect(); magnets.forEach(dispose => dispose()); decodes.forEach(dispose => dispose());
      window.removeEventListener('blur', reset); document.removeEventListener('pointermove', move); document.removeEventListener('pointerover', over); document.documentElement.removeEventListener('pointerleave', reset); document.removeEventListener('scroll', invalidateBounds, true); window.removeEventListener('resize', invalidateBounds); document.removeEventListener('visibilitychange', visibility);
    };
  }, [reduced]);
  return null;
}
