import { useState } from 'react';
import { mediaPaths, mediaSlug, MediaKind } from './mediaPaths';

function ResolvedMedia({ kind, name, className = '' }: { kind: MediaKind; name: string; className?: string }) {
  const [attempt, setAttempt] = useState(0);
  const paths = mediaPaths(kind, name);
  const initials = name.trim().split(/\s+/).map(word => word[0]).slice(0, 2).join('').toUpperCase() || 'CG';
  return <span className={`entity-logo entity-logo-${kind} ${className}`} data-media-slug={mediaSlug(name)}>
    {attempt < paths.length ? <img src={paths[attempt]} alt={name} loading="lazy" decoding="async" onError={() => setAttempt(index => index + 1)}/> : <span className="entity-media-monogram" role="img" aria-label={name}>{initials}</span>}
  </span>;
}

export function EntityLogo(props: { kind: MediaKind; name: string; className?: string }) {
  return <ResolvedMedia key={`${props.kind}:${props.name}`} {...props}/>;
}
