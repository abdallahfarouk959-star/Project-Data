import { ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { useReducedMotion } from '../motion/useReducedMotion';

type Transform = { x: number; y: number; zoom: number };
export type FocusRect = { x: number; y: number; width: number; height: number; key: string };
export type FocusTargets = {
  entities?: string[];
  relationships?: string[];
  tables?: string[];
  connections?: string[];
};

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 6;
const ZOOM_STEP = 0.25;

export function DiagramViewport({
  children,
  label,
  width,
  height,
  toolbar,
  inspector,
  selection,
  focusRect,
  focusTargets,
  onPresetKey
}: {
  children: ReactNode;
  label: string;
  width: number;
  height: number;
  toolbar?: ReactNode;
  inspector: ReactNode;
  selection: string | null;
  focusRect?: FocusRect | null;
  focusTargets?: FocusTargets;
  onPresetKey?: (key: number) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const layer = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ width: 1000, height: 600 });
  const sizeRef = useRef(size);
  const sceneBounds = useRef<FocusRect>({ x: 0, y: 0, width, height, key: 'scene' });
  const [committed, setCommitted] = useState<Transform>({ x: 0, y: 0, zoom: 1 });
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  const { zoom } = committed;
  const transform = useRef(committed);
  const animateFit = useRef(false);
  const frame = useRef<number>();
  const wheelBounds = useRef<DOMRect>();
  const gesture = useRef<{ x: number; y: number; startX: number; startY: number; moved: boolean }>();
  const didDrag = useRef(false);
  const reduced = useReducedMotion();
  const pattern = useId().replace(/:/g, '');
  const flow = useRef<gsap.core.Timeline>();
  const resumeTimer = useRef<number>();
  const lastFocusKey = useRef<string | null>(null);

  useEffect(() => {
    const changed = () => setIsFullscreen(document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', changed);
    changed();
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    setFullscreenError('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.current?.requestFullscreen();
    } catch {
      setFullscreenError('Fullscreen is unavailable in this browser.');
    }
  }, []);

  const measureBounds = useCallback(() => {
    const box = layer.current?.getBBox();
    if (box && box.width > 0 && box.height > 0) {
      sceneBounds.current = { x: box.x, y: box.y, width: box.width, height: box.height, key: 'scene' };
    } else {
      sceneBounds.current = { x: 0, y: 0, width, height, key: 'scene' };
    }
    return sceneBounds.current;
  }, [width, height]);

  const fitScale = useCallback((s: { width: number; height: number }, bounds: FocusRect) => (
    Math.min((s.width - 48) / bounds.width, (s.height - 48) / bounds.height)
  ), []);

  const settle = useCallback(() => {
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current = undefined;
    wheelBounds.current = undefined;
    if (gesture.current?.moved) return;
    setCommitted(transform.current);
    flow.current?.resume();
  }, []);

  const endGesture = () => {
    const moved = gesture.current?.moved;
    gesture.current = undefined;
    if (moved) settle();
  };

  const apply = useCallback((next: Transform, mode: 'drag' | 'wheel' | 'fit' | 'step' = 'step') => {
    transform.current = next;
    animateFit.current = mode === 'fit' && !reduced;
    if (mode !== 'drag') {
      window.clearTimeout(resumeTimer.current);
      if (mode !== 'wheel') {
        wheelBounds.current = undefined;
        setCommitted(next);
      }
      flow.current?.pause();
      resumeTimer.current = window.setTimeout(settle, mode === 'fit' ? 320 : 120);
    }
    if (frame.current !== undefined) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      const node = layer.current;
      if (!node) return;
      const { x, y, zoom } = transform.current;
      const s = sizeRef.current;
      const baseScale = fitScale(s, sceneBounds.current);
      const scale = baseScale * zoom;
      if (animateFit.current || node.style.transition) {
        node.style.transition = animateFit.current ? 'transform .32s cubic-bezier(.22,1,.36,1)' : '';
      }
      node.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    });
  }, [fitScale, settle, reduced]);

  const fit = useCallback(() => {
    const s = sizeRef.current;
    const bounds = measureBounds();
    const scale = fitScale(s, bounds);
    apply({
      x: (s.width - bounds.width * scale) / 2 - bounds.x * scale,
      y: (s.height - bounds.height * scale) / 2 - bounds.y * scale,
      zoom: 1
    }, 'fit');
  }, [apply, fitScale, measureBounds]);

  const fitRegion = useCallback((rect: FocusRect) => {
    const s = sizeRef.current;
    const baseScale = fitScale(s, sceneBounds.current);
    const targetScale = Math.min((s.width - 56) / rect.width, (s.height - 56) / rect.height);
    const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, targetScale / Math.max(0.0001, baseScale)));
    const actualScale = baseScale * clampedZoom;
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    apply({
      x: s.width / 2 - cx * actualScale,
      y: s.height / 2 - cy * actualScale,
      zoom: clampedZoom
    }, 'fit');
  }, [fitScale, apply]);

  const fitTargets = useCallback((fallback: FocusRect, targets?: FocusTargets) => {
    const elements = layer.current?.querySelectorAll<SVGGraphicsElement>(
      '[data-entity], [data-relationship], [data-table], [data-fk]'
    );
    if (!elements || !targets) {
      fitRegion(fallback);
      return;
    }
    const entities = new Set(targets.entities ?? []);
    const relationships = new Set(targets.relationships ?? []);
    const tables = new Set(targets.tables ?? []);
    const connections = new Set(targets.connections ?? []);
    const boxes = [...elements]
      .filter(element =>
        entities.has(element.getAttribute('data-entity') ?? '') ||
        relationships.has(element.getAttribute('data-relationship') ?? '') ||
        tables.has(element.getAttribute('data-table') ?? '') ||
        connections.has(element.getAttribute('data-fk') ?? '')
      )
      .map(element => element.getBBox())
      .filter(box => box.width > 0 && box.height > 0);
    if (!boxes.length) {
      fitRegion(fallback);
      return;
    }
    const left = Math.min(...boxes.map(box => box.x));
    const top = Math.min(...boxes.map(box => box.y));
    const right = Math.max(...boxes.map(box => box.x + box.width));
    const bottom = Math.max(...boxes.map(box => box.y + box.height));
    const padding = 36;
    fitRegion({
      x: left - padding,
      y: top - padding,
      width: right - left + padding * 2,
      height: bottom - top + padding * 2,
      key: fallback.key
    });
  }, [fitRegion]);

  const zoomAt = useCallback((value: number, anchor?: { x: number; y: number }) => {
    const previous = transform.current;
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
    const px = anchor?.x ?? sizeRef.current.width / 2;
    const py = anchor?.y ?? sizeRef.current.height / 2;
    const ratio = next / previous.zoom;
    apply({
      x: px - (px - previous.x) * ratio,
      y: py - (py - previous.y) * ratio,
      zoom: next
    }, anchor ? 'wheel' : 'step');
  }, [apply]);

  useEffect(() => {
    if (focusRect && focusRect.key !== lastFocusKey.current) {
      lastFocusKey.current = focusRect.key;
      fitTargets(focusRect, focusTargets);
    } else if (!focusRect && lastFocusKey.current !== null) {
      lastFocusKey.current = null;
      fit();
    }
  }, [focusRect, focusTargets, fitTargets, fit]);

  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0].contentRect;
      const next = { width: Math.max(240, rect.width), height: Math.max(220, rect.height) };
      sizeRef.current = next;
      setSize(next);
      measureBounds();
      if (focusRect) fitTargets(focusRect, focusTargets);
      else fit();
    });
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (gesture.current) return;
      const rect = wheelBounds.current ??= element.getBoundingClientRect();
      zoomAt(transform.current.zoom * Math.exp(-event.deltaY * 0.0015), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      });
    };
    observer.observe(element);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', wheel);
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      frame.current = undefined;
      window.clearTimeout(resumeTimer.current);
      resumeTimer.current = undefined;
      wheelBounds.current = undefined;
    };
  }, [fit, fitTargets, focusRect, focusTargets, measureBounds, zoomAt]);

  useEffect(() => {
    if (selection && !inspectorOpen) setInspectorOpen(true);
  }, [selection]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reduced) return;
      gsap.fromTo('.diagram-node', { opacity: 0 }, { opacity: 1, duration: 0.45, stagger: 0.02, clearProps: 'opacity' });
    }, root);
    return () => ctx.revert();
  }, [reduced]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      if (reduced) return;
      gsap.fromTo('.diagram-inspector > *', { y: 12, scale: 0.99 }, { y: 0, scale: 1, duration: 0.35, stagger: 0.03, force3D: true, ease: 'power3.out', clearProps: 'transform' });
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

  return (
    <div ref={root} className="diagram-engine" data-lenis-prevent>
      <div className="diagram-toolbar">
        <div className="diagram-mode">
          {toolbar}
          <span className="diagram-zoom-label">{Math.round(zoom * 100)}%</span>
        </div>
        <div className="diagram-tools">
          <button aria-label={`Zoom out ${label}`} disabled={zoom <= MIN_ZOOM} onClick={() => zoomAt(transform.current.zoom - ZOOM_STEP)}>−</button>
          <button aria-label={`Zoom in ${label}`} disabled={zoom >= MAX_ZOOM} onClick={() => zoomAt(transform.current.zoom + ZOOM_STEP)}>+</button>
          <button onClick={fit}>FIT TO SCREEN</button>
          <button aria-pressed={isFullscreen} onClick={() => void toggleFullscreen()}>
            {isFullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN'}
          </button>
          <button
            className={`diagram-inspector-toggle ${inspectorOpen ? 'active' : ''}`}
            aria-expanded={inspectorOpen}
            onClick={() => setInspectorOpen(open => !open)}
          >
            {inspectorOpen ? 'HIDE INSPECTOR' : 'INSPECTOR'}
          </button>
          {fullscreenError && <span className="diagram-error" role="alert">{fullscreenError}</span>}
        </div>
      </div>
      <div className={`diagram-workspace ${inspectorOpen ? '' : 'inspector-collapsed'}`}>
        <svg
          ref={svg}
          className="diagram-svg"
          role="group"
          aria-label={label}
          viewBox={`0 0 ${size.width} ${size.height}`}
          tabIndex={0}
          onKeyDown={event => {
            if (/^[1-6]$/.test(event.key)) {
              event.preventDefault();
              event.stopPropagation();
              onPresetKey?.(Number(event.key));
            } else if (event.key.toLowerCase() === 'f') {
              event.preventDefault();
              event.stopPropagation();
              void toggleFullscreen();
            } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', '=', '0'].includes(event.key)) {
              event.preventDefault();
              event.stopPropagation();
              if (event.key === '+' || event.key === '=') zoomAt(transform.current.zoom + ZOOM_STEP);
              else if (event.key === '-') zoomAt(transform.current.zoom - ZOOM_STEP);
              else if (event.key === '0') fit();
              else apply({
                ...transform.current,
                x: transform.current.x + (event.key === 'ArrowLeft' ? 40 : event.key === 'ArrowRight' ? -40 : 0),
                y: transform.current.y + (event.key === 'ArrowUp' ? 40 : event.key === 'ArrowDown' ? -40 : 0)
              });
            }
          }}
          onPointerDown={event => {
            if (event.button !== 0) return;
            gesture.current = { x: event.clientX, y: event.clientY, startX: transform.current.x, startY: transform.current.y, moved: false };
            didDrag.current = false;
          }}
          onPointerMove={event => {
            const g = gesture.current;
            if (!g) return;
            const dx = event.clientX - g.x;
            const dy = event.clientY - g.y;
            if (!g.moved && Math.hypot(dx, dy) > 4) {
              g.moved = true;
              didDrag.current = true;
              flow.current?.pause();
              event.currentTarget.setPointerCapture(event.pointerId);
            }
            if (g.moved) apply({ x: g.startX + dx, y: g.startY + dy, zoom: transform.current.zoom }, 'drag');
          }}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
          onLostPointerCapture={endGesture}
          onClickCapture={event => {
            if (didDrag.current) {
              event.stopPropagation();
              didDrag.current = false;
            }
          }}
        >
          <defs>
            <pattern id={pattern} width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r=".7" fill="#31415d" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pattern})`} pointerEvents="none" />
          <g ref={layer} data-diagram-transform style={{ transformOrigin: '0 0' }}>{children}</g>
        </svg>
        {inspectorOpen && (
          <aside className="diagram-inspector" aria-live="polite" data-lenis-prevent>
            {inspector}
          </aside>
        )}
      </div>
      <div className="diagram-hint">
        <span>DRAG TO PAN / WHEEL TO ZOOM / CLICK TO FOCUS</span>
        <span>50–600% · 100% = FIT · +/− ZOOM · 0 FIT · ARROWS PAN · F FULLSCREEN</span>
      </div>
    </div>
  );
}
