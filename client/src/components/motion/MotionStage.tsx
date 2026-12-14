import { ReactNode, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useReducedMotion } from './useReducedMotion';

export function MotionStage({ children, routeKey }: { children: ReactNode; routeKey: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const root = ref.current;
    if (!root || reduced) return;
    const context = gsap.context(() => {}, root);
    context.add(() => gsap.fromTo(root.querySelectorAll('.panel:not(.metric), .filters'), { y: 16, scale: .98 }, { y: 0, scale: 1, force3D: true, duration: .42, stagger: .045, ease: 'power3.out', clearProps: 'transform' }));
    return () => context.revert();
  }, [routeKey, reduced]);
  return <div ref={ref} className="motion-stage">{children}</div>;
}
