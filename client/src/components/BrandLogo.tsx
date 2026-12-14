/** Full lockup on wide navigation; the isolated CG emblem on compact rails. */
export function BrandLogo({ className = '', compact = false, responsive = false }: { className?: string; compact?: boolean; responsive?: boolean }) {
  return <picture className={`brand-artwork ${className}`}>
    {responsive && <source media="(max-width: 860px)" type="image/webp" srcSet="/assets/logo-monogram.webp"/>}
    {responsive && <source media="(max-width: 860px)" srcSet="/assets/logo-monogram.png"/>}
    <source type="image/webp" srcSet={compact ? '/assets/logo-monogram.webp' : '/assets/logo-transparent.webp'}/>
    <img src={compact ? '/assets/logo-monogram.png' : '/assets/logo-transparent.png'} alt="CLUTCHGRID" decoding="async" width={compact ? 512 : 1478} height={compact ? 512 : 721}/>
  </picture>;
}
