import { HTMLAttributes, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useReducedMotion } from './useReducedMotion';

export function SlidingChromaTabs({ activeKey, className = '', children, ...props }: HTMLAttributes<HTMLDivElement> & { activeKey: string | number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const indicator = element.querySelector<HTMLElement>(':scope > .chroma-tab-indicator');
    let first = true;
    const context = gsap.context(() => {}, element);
    const position = () => {
      const active = element.querySelector<HTMLElement>('button.active, a.active');
      if (!active || !indicator) return;
      if (element.classList.contains('sidebar-navigation')) {
        let top = active.offsetTop, left = active.offsetLeft;
        let parent = active.offsetParent as HTMLElement | null;
        while (parent && parent !== element) { top += parent.offsetTop; left += parent.offsetLeft; parent = parent.offsetParent as HTMLElement | null; }
        indicator.style.height = `${Math.max(1, active.offsetHeight - 14)}px`;
        context.add(() => gsap.to(indicator, { x: left, y: top + 7, scaleX: 1, scaleY: 1, opacity: 1, force3D: true, duration: reduced || first ? 0 : .32, ease: 'power3.out', overwrite: true }));
        first = false;
        return;
      }
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.height = '2px';
      context.add(() => gsap.to(indicator, { x: active.offsetLeft, y: active.offsetTop + active.offsetHeight - 2, scaleX: 1, scaleY: 1, transformOrigin: 'top left', force3D: true, opacity: 1, duration: reduced || first ? 0 : .4, ease: 'power3.out', overwrite: true }));
      first = false;
    };
    position();
    const media = matchMedia('(max-width: 1023px)');
    media.addEventListener('change', position);
    element.addEventListener('chroma-tab-change', position);
    const resize = new ResizeObserver(position); resize.observe(element);
    const mutation = new MutationObserver(records => { if (records.some(record => record.type === 'childList' || record.target instanceof Element && record.target.matches('a, button'))) position(); }); mutation.observe(element, { attributes: true, attributeFilter: ['class'], subtree: true, childList: true });
    document.fonts.ready.then(() => { if (element.isConnected) position(); });
    return () => { media.removeEventListener('change', position); element.removeEventListener('chroma-tab-change', position); resize.disconnect(); mutation.disconnect(); context.revert(); };
  }, [reduced]);
  useLayoutEffect(() => { ref.current?.dispatchEvent(new Event('chroma-tab-change')); }, [activeKey]);
  return <div {...props} ref={ref} className={`sliding-chroma-tabs ${className}`}><span className="chroma-tab-indicator" aria-hidden="true"/>{children}</div>;
}
