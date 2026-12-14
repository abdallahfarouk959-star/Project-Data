import { ReactNode, useEffect, useRef, useState } from 'react';

/** Keep chart parsing off the critical hero paint, and offscreen charts asleep. */
export function DeferredChart({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idle = 0, timer = 0;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(() => setReady(true), { timeout: 1500 });
      else timer = globalThis.setTimeout(() => setReady(true), 150);
    });
    if (ref.current) observer.observe(ref.current);
    return () => { observer.disconnect(); if (idle) window.cancelIdleCallback(idle); clearTimeout(timer); };
  }, []);
  return <div ref={ref} style={{ height: '100%', width: '100%' }}>{ready ? children : <div className="chart-placeholder">TELEMETRY / READY ON VIEW</div>}</div>;
}
