import type { TonoSemaforo } from '@ccp/engine';
import { motion, useReducedMotion } from 'motion/react';
import { cn, transicionSuave } from '../../ui/index.ts';

/** Rellenos por nivel: todos tienen ≥ 3:1 contra la pista (bg-track) en ambos temas. */
const RELLENO_NIVEL: Record<TonoSemaforo, string> = { ok: 'bg-ok-fill', advertencia: 'bg-warn-fill', error: 'bg-error' };

/** Umbrales de confianza del motor: Baja < 60 ≤ Media < 80 ≤ Alta. */
const UMBRALES = [60, 80];
const ZONAS = [
  { etiqueta: 'Baja', centro: 30 },
  { etiqueta: 'Media', centro: 70 },
  { etiqueta: 'Alta', centro: 90 },
];

/**
 * Barra de compatibilidad con las zonas de confianza. La pista vacía tiene su propio tono
 * (bg-track) y el relleno termina redondeado donde acaba el valor; los umbrales se marcan
 * con rayitas por debajo de la pista, sin cortar el relleno.
 * Es decorativa: el porcentaje y la confianza ya están en texto junto a ella.
 */
export function Medidor({ valor, tono, className }: { valor: number; tono: TonoSemaforo; className?: string }) {
  const reducir = useReducedMotion();
  const pct = Math.max(0, Math.min(100, valor));
  return (
    <div aria-hidden="true" className={className}>
      <div className="relative h-3 rounded-full bg-track">
        <motion.div
          className={cn('absolute inset-y-0 left-0 min-w-3 rounded-full', RELLENO_NIVEL[tono])}
          initial={{ width: reducir ? `${pct}%` : '0%' }}
          animate={{ width: `${pct}%` }}
          transition={reducir ? { duration: 0 } : { ...transicionSuave, duration: 0.45 }}
        />
      </div>
      <div className="relative mt-1 h-5 text-xs text-ink-muted">
        {UMBRALES.map((u) => (
          <span key={u} className="absolute top-0 h-2 w-px -translate-x-1/2 bg-line-strong" style={{ left: `${u}%` }} />
        ))}
        {ZONAS.map((z) => (
          <span key={z.etiqueta} className="absolute top-1 -translate-x-1/2" style={{ left: `${z.centro}%` }}>
            {z.etiqueta}
          </span>
        ))}
      </div>
    </div>
  );
}
