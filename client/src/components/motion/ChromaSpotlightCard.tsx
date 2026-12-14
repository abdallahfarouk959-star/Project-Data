import { HTMLAttributes } from 'react';

export function ChromaSpotlightCard({ children, className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`chroma-card ${className}`} data-kinetic-card><span className="kinetic-border" aria-hidden="true"/><span className="chroma-spotlight" aria-hidden="true"/>{children}</section>;
}
