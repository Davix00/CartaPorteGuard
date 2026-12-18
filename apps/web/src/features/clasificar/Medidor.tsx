import type { TonoSemaforo } from '@ccp/engine';
import { motion } from 'motion/react';
import { cn, transicionSuave } from '../../ui/index.ts';

const RELLENO: Record<TonoSemaforo, string> = { ok: 'bg-ok-fill', advertencia: 'bg-warn-fill', error: 'bg-error' };

const ZONAS = [
  { etiqueta: 'Baja', centro: 30 },
  { etiqueta: 'Media', centro: 70 },
  { etiqueta: 'Alta', centro: 90 },
];

/**
 * Barra de compatibilidad con las zonas de confianza (Baja < 60 ≤ Media < 80 ≤ Alta).
 * Es decorativa: el porcentaje y la confianza ya están en texto junto a ella.
 */
export function Medidor({ valor, tono, className }: { valor: number; tono: TonoSemaforo; className?: string }) {
  return (
    <div aria-hidden="true" className={className}>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-2">
        <motion.div
          className={cn('h-full w-full rounded-full', RELLENO[tono])}
          style={{ originX: 0 }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: Math.max(0, Math.min(100, valor)) / 100 }}
          transition={{ ...transicionSuave, duration: 0.45 }}
        />
        <span className="absolute inset-y-0 left-[60%] w-0.5 bg-surface" />
        <span className="absolute inset-y-0 left-[80%] w-0.5 bg-surface" />
      </div>
      <div className="relative mt-1 h-4 text-xs text-ink-muted">
        {ZONAS.map((z) => (
          <span key={z.etiqueta} className="absolute -translate-x-1/2" style={{ left: `${z.centro}%` }}>
            {z.etiqueta}
          </span>
        ))}
      </div>
    </div>
  );
}
