import { ButtonHTMLAttributes, useEffect, useRef } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { bindMagnet } from './GamingInteractions';

export function MagnetPill({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const ref = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!ref.current || reduced || !matchMedia('(pointer: fine)').matches) return;
    return bindMagnet(ref.current);
  }, [reduced]);
  return <button {...props} ref={ref} className={`magnet-pill ${className}`}><span className="rgb-frame" aria-hidden="true"/>{children}</button>;
}
