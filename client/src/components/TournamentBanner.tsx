import { EntityLogo } from './EntityLogo';

export function TournamentBanner({ name, className = '' }: { name: string; className?: string }) {
  return <EntityLogo kind="tournaments" name={name} className={`tournament-banner ${className}`}/>;
}
