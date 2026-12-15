import { useState } from 'react';
import { mediaPaths, mediaSlug, MediaKind } from './mediaPaths';

function ValorantEmblem() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="game-emblem-svg">
    <path d="M2.2 4.6L9.9 14.3L9.9 19.4L2.2 9.7Z" fill="#ff4655"/>
    <path d="M21.8 4.6L14.1 14.3L14.1 9.2L17.9 4.6Z" fill="#ff4655"/>
    <path d="M12 16.5L13.7 14.4L13.7 18.2L12 19.4Z" fill="#00F2FE"/>
  </svg>;
}

function ResolvedMedia({ kind, name, className = '' }: { kind: MediaKind; name: string; className?: string }) {
  const [attempt, setAttempt] = useState(0);
  const slug = mediaSlug(name);
  const paths = mediaPaths(kind, name);
  const initials = name.trim().split(/\s+/).map(word => word[0]).slice(0, 2).join('').toUpperCase() || 'CG';
  const fallback = kind === 'games' && slug === 'valorant'
    ? <span className="entity-media-emblem" role="img" aria-label={name}><ValorantEmblem/></span>
    : <span className="entity-media-monogram" role="img" aria-label={name}>{initials}</span>;
  return <span className={`entity-logo entity-logo-${kind} ${className}`} data-media-slug={slug}>
    {attempt < paths.length ? <img src={paths[attempt]} alt={name} loading="lazy" decoding="async" onError={() => setAttempt(index => index + 1)}/> : fallback}
  </span>;
}

export function EntityLogo(props: { kind: MediaKind; name: string; className?: string }) {
  return <ResolvedMedia key={`${props.kind}:${props.name}`} {...props}/>;
}
