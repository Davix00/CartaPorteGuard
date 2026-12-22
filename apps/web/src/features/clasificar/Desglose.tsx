import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useId } from 'react';
import { Card, Icon, cn, transicionSuave } from '../../ui/index.ts';
import type { Desglose as DatosDesglose } from './desglose.ts';

export interface DesgloseProps {
  desglose: DatosDesglose;
  codigo: string;
  abierto: boolean;
  onAlternar(): void;
}

/** "Por qué esta clave": puntaje por componente en lenguaje simple, plegable. */
export function Desglose({ desglose: d, codigo, abierto, onAlternar }: DesgloseProps) {
  const id = useId();
  const reducir = useReducedMotion();

  return (
    <Card as="section" padding="none" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="m-0">
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls={`${id}-contenido`}
          onClick={onAlternar}
          className="flex min-h-11 w-full items-start justify-between gap-4 rounded-card p-5 text-left transition-colors hover:bg-overlay sm:p-6"
        >
          <span className="min-w-0">
            <span className="block text-base font-semibold tracking-tight text-ink sm:text-lg">Por qué esta clave</span>
            <span className="mt-0.5 block text-sm font-normal text-ink-muted">{d.resumen}</span>
          </span>
          <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary">
            <span className="hidden sm:inline">{abierto ? 'Ocultar' : 'Ver detalle'}</span>
            <Icon name="derecha" size={18} className={cn('transition-transform duration-200', abierto && 'rotate-90')} />
          </span>
        </button>
      </h2>
      <AnimatePresence initial={false}>
        {abierto ? (
          <motion.div
            key="contenido"
            id={`${id}-contenido`}
            initial={reducir ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reducir ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={reducir ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={transicionSuave}
            className="overflow-hidden"
          >
            <div className="border-t border-line px-5 pt-4 pb-5 sm:px-6 sm:pb-6">
              <p className="text-sm text-ink-muted">
                Así juntó sus puntos <span className="font-mono text-ink">{codigo}</span>. Cada parte suma hasta su máximo y gana la clave con más puntos.
              </p>
              <ul className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
                {d.filas.map((f) => (
                  <li key={f.id} className="min-w-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{f.nombre}</p>
                        <p className="text-xs text-ink-muted">{f.pregunta}</p>
                      </div>
                      <p className="shrink-0 font-mono text-sm text-ink">
                        <span className="font-semibold">{f.valor}</span>
                        <span className="text-ink-muted">/{f.maximo}</span>
                        <span className="sr-only"> puntos</span>
                      </p>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(1, f.valor / f.maximo)) * 100}%` }} />
                    </div>
                    <p className="mt-1.5 text-sm text-ink">{f.explicacion}</p>
                  </li>
                ))}
                <li className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <div>
                      <p className="font-medium text-ink">Penalizaciones</p>
                      <p className="text-xs text-ink-muted">¿Hay algo que la haga menos probable?</p>
                    </div>
                    <p className={cn('shrink-0 font-mono text-sm font-semibold', d.penalizaciones.length ? 'text-error' : 'text-ink')}>
                      {formatoPuntos(d.penalizaciones.reduce((a, p) => a + p.puntos, 0))}
                      <span className="sr-only"> puntos</span>
                    </p>
                  </div>
                  {d.penalizaciones.length ? (
                    <ul className="mt-1.5 space-y-1 text-sm">
                      {d.penalizaciones.map((p) => (
                        <li key={p.motivo} className="flex gap-2">
                          <span className="w-8 shrink-0 font-mono text-error">{formatoPuntos(p.puntos)}</span>
                          <span className="text-ink">{p.motivo}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ok">
                      <Icon name="ok" size={16} />
                      Sin penalizaciones.
                    </p>
                  )}
                </li>
              </ul>
              <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-control bg-surface-2 px-4 py-3">
                <p className="font-medium text-ink">
                  Total: <span className="tabular-nums">{d.suma} puntos</span>
                </p>
                <p className="text-sm text-ink-muted">
                  Compatibilidad: <span className="font-medium text-ink tabular-nums">{d.porcentaje} %</span>
                </p>
              </div>
              <p className="mt-3 text-xs text-ink-muted">
                El porcentaje no son los puntos: estima qué tan seguido acierta una lectura así, y se reparte cuando otras claves quedan cerca. 80 o más es
                confianza alta, de 60 a 79 media y menos de 60 baja.
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Card>
  );
}

const formatoPuntos = (n: number) => (n < 0 ? `−${Math.abs(n)}` : String(n));
