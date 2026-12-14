import { ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useReducedMotion } from '../motion/useReducedMotion';

type Transform = { x: number; y: number; zoom: number };
export function DiagramViewport({ children, label, width, height, toolbar, inspector, selection }: { children: ReactNode; label: string; width: number; height: number; toolbar?: ReactNode; inspector: ReactNode; selection: string | null }) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const layer = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ width: 1000, height: 600 });
  const sizeRef = useRef(size);
  const [zoom, setZoom] = useState(1);
  const transform = useRef<Transform>({ x: 0, y: 0, zoom: 1 });
  const gesture = useRef<{ x: number; y: number; startX: number; startY: number; moved: boolean }>();
  const didDrag = useRef(false);
  const reduced = useReducedMotion();
  const pattern = useId().replace(/:/g, '');
  const context = useRef<gsap.Context>();
  const flow = useRef<gsap.core.Timeline>();
  const resumeTimer = useRef<number>();
  const pauseFlow = useCallback((delay: number) => {
    window.clearTimeout(resumeTimer.current);
    flow.current?.pause();
    resumeTimer.current = window.setTimeout(() => {
      resumeTimer.current = undefined;
      if (!gesture.current?.moved) flow.current?.resume();
    }, delay);
  }, []);
  const endGesture = () => {
    gesture.current = undefined;
    if (resumeTimer.current === undefined) flow.current?.resume();
  };
  const base = Math.min((size.width - 60) / width, (size.height - 60) / height);
  const apply = useCallback((next: Transform, animate = false) => {
    if (animate || next.zoom !== transform.current.zoom) pauseFlow(animate ? 300 : 150);
    if (next.zoom !== transform.current.zoom) setZoom(next.zoom);
    transform.current = next;
    const current = sizeRef.current;
    const scale = Math.min((current.width - 60) / width, (current.height - 60) / height) * next.zoom;
    if (layer.current) {
      gsap.killTweensOf(layer.current);
      const values = { x: next.x, y: next.y, scale, svgOrigin: '0 0' };
      if (animate && !reduced && context.current) context.current.add(() => gsap.to(layer.current, { ...values, duration: .3, ease: 'power3.out' }));
      else gsap.set(layer.current, values);
    }
  }, [width, height, reduced, pauseFlow]);
  const fit = useCallback(() => {
    const s = sizeRef.current, scale = Math.min((s.width - 60) / width, (s.height - 60) / height);
    apply({ x: (s.width - width * scale) / 2, y: (s.height - height * scale) / 2, zoom: 1 }, true);
  }, [width, height, apply]);
  const zoomAt = useCallback((value: number, x?: number, y?: number) => {
    const previous = transform.current, next = Math.max(.5, Math.min(1.8, value));
    const px = x ?? sizeRef.current.width / 2, py = y ?? sizeRef.current.height / 2;
    const ratio = next / previous.zoom;
    apply({ x: px - (px - previous.x) * ratio, y: py - (py - previous.y) * ratio, zoom: next });
  }, [apply]);
  useEffect(() => {
    context.current = gsap.context(() => {}, root);
    const observer = new ResizeObserver(entries => {
      const rect = entries[0].contentRect;
      const next = { width: Math.max(250, rect.width), height: Math.max(280, rect.height) };
      sizeRef.current = next; setSize(next); fit();
    });
    if (svg.current) observer.observe(svg.current);
    return () => {
      observer.disconnect();
      window.clearTimeout(resumeTimer.current);
      resumeTimer.current = undefined;
      context.current?.revert();
    };
  }, [fit]);
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault(); event.stopPropagation();
      const rect = element.getBoundingClientRect();
      zoomAt(transform.current.zoom * Math.exp(-event.deltaY * .0015), event.clientX - rect.left, event.clientY - rect.top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [zoomAt]);
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reduced) return;
      gsap.fromTo('.diagram-node', { opacity: 0 }, { opacity: 1, duration: .5, stagger: .025, clearProps: 'opacity' });
    }, root);
    return () => ctx.revert();
  }, [reduced]);
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reduced) return;
      gsap.fromTo('.diagram-inspector > *', { y: 16, scale: .98 }, { y: 0, scale: 1, duration: .42, stagger: .045, force3D: true, ease: 'power3.out', clearProps: 'transform' });
      const paths = root.current?.querySelectorAll<SVGPathElement>('.diagram-flow.is-connected');
      if (!paths?.length) return;
      const timeline = gsap.timeline({ repeat: -1, paused: Boolean(gesture.current?.moved || resumeTimer.current !== undefined) });
      flow.current = timeline;
      paths.forEach(path => {
        const length = path.getTotalLength();
        timeline.fromTo(path, { strokeDasharray: `12 ${Math.max(20, length - 12)}`, strokeDashoffset: 0 }, { strokeDashoffset: -length, duration: 2.2, ease: 'none' }, 0);
      });
    }, root);
    return () => { flow.current = undefined; ctx.revert(); };
  }, [selection, reduced]);
  return <div ref={root} className="diagram-engine" data-lenis-prevent>
    <div className="diagram-toolbar"><div className="diagram-mode">{toolbar}<span className="diagram-zoom-label">{Math.round(zoom * 100)}%</span></div><div className="diagram-tools"><button aria-label={`Zoom out ${label}`} disabled={zoom <= .5} onClick={() => zoomAt(zoom - .1)}>−</button><button aria-label={`Zoom in ${label}`} disabled={zoom >= 1.8} onClick={() => zoomAt(zoom + .1)}>+</button><button onClick={fit}>FIT VIEW</button></div></div>
    <div className="diagram-workspace"><svg ref={svg} className="diagram-svg" role="group" aria-label={label} viewBox={`0 0 ${size.width} ${size.height}`} tabIndex={0}
      onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', '=', '0', ' '].includes(event.key)) { event.preventDefault(); event.stopPropagation(); if (event.key === '+' || event.key === '=') zoomAt(transform.current.zoom + .1); else if (event.key === '-') zoomAt(transform.current.zoom - .1); else if (event.key === '0') fit(); else apply({ ...transform.current, x: transform.current.x + (event.key === 'ArrowLeft' ? 35 : event.key === 'ArrowRight' ? -35 : 0), y: transform.current.y + (event.key === 'ArrowUp' ? 35 : event.key === 'ArrowDown' ? -35 : 0) }); } }}
      onPointerDown={event => { if (event.button !== 0) return; gesture.current = { x: event.clientX, y: event.clientY, startX: transform.current.x, startY: transform.current.y, moved: false }; didDrag.current = false; }}
      onPointerMove={event => {
        const g = gesture.current;
        if (!g) return;
        const dx = event.clientX - g.x, dy = event.clientY - g.y;
        if (!g.moved && Math.hypot(dx, dy) > 4) {
          g.moved = true;
          didDrag.current = true;
          flow.current?.pause();
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        if (g.moved) apply({ x: g.startX + dx, y: g.startY + dy, zoom: transform.current.zoom });
      }}
      onPointerUp={endGesture} onPointerCancel={endGesture} onLostPointerCapture={endGesture}
      onClickCapture={event => { if (didDrag.current) { event.stopPropagation(); didDrag.current = false; } }}>
      <defs><pattern id={pattern} width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#31415d"/></pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${pattern})`}/>
      <g ref={layer} data-diagram-transform transform={`translate(${transform.current.x} ${transform.current.y}) scale(${base * zoom})`}>{children}</g>
    </svg><aside className="diagram-inspector" aria-live="polite" data-lenis-prevent>{inspector}</aside></div>
    <div className="diagram-hint"><span>DRAG TO PAN / WHEEL TO ZOOM / CLICK TO INSPECT</span><span>50–180% · 100% = FIT · KEYS: + − 0 / ARROWS PAN</span></div>
  </div>;
}
