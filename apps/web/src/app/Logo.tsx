import { cn } from '../ui/index.ts';

/** Escudo del logo (viewBox 32×32); el mismo trazo está en public/favicon.svg. */
const ESCUDO = 'M16 2.25c3.35 2.2 7.2 3.3 11 3.3v9.4c0 7-4.4 12.3-11 15.05C9.4 27.25 5 21.95 5 14.95v-9.4c3.8 0 7.65-1.1 11-3.3Z';
/** Mitad derecha, un tono más profundo: le da volumen al escudo. */
const MITAD = 'M16 2.25c3.35 2.2 7.2 3.3 11 3.3v9.4c0 7-4.4 12.3-11 15.05Z';

/** Marca de la app (CartaPorteGuard): escudo coral con palomita. */
export function Logo({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={cn('shrink-0', className)}>
      <path d={ESCUDO} className="fill-brand stroke-brand" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={MITAD} className="fill-brand-deep stroke-brand-deep" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m10.75 16.25 3.6 3.6 7-7.35" fill="none" className="stroke-on-brand" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
