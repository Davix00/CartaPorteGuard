import { AnimatePresence, motion } from 'motion/react';
import { Button, Callout, Icon, ProgressBar, aparecer, cn } from '../ui/index.ts';
import type { ReactNode } from 'react';
import { useCatalogo } from '../worker/index.ts';

const mb = (n: number) => (n / 1048576).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Aviso de la primera carga: avance de descarga e indexado del catálogo.
 * Se oculta sola cuando el catálogo está listo; en un error ofrece reintentar.
 * Flota abajo para no mover la página al aparecer ni al irse, y espera medio segundo:
 * en las visitas siguientes el catálogo ya está guardado y el aviso no llega a verse.
 */
export function CargaCatalogo() {
  const { carga, reintentar } = useCatalogo();
  return (
    <AnimatePresence initial={false}>
      {carga.estado === 'error' ? (
        <motion.div key="error" variants={aparecer} initial="oculto" animate="visible" exit="salida" className="mb-6">
          <Callout tone="error" title="No se pudo cargar el catálogo del SAT">
            <p>{carga.mensaje}</p>
            <Button size="sm" className="mt-3" onClick={reintentar}>
              Reintentar
            </Button>
          </Callout>
        </motion.div>
      ) : carga.estado === 'cargando' ? (
        <motion.div
          key="cargando"
          variants={aparecer}
          initial="oculto"
          animate="visible"
          exit="salida"
          data-aviso-carga=""
          className="pointer-events-none fixed inset-x-4 bottom-4 z-40 sm:left-auto sm:w-[27rem]"
        >
          <div className="vidrio-fuerte animate-aviso rounded-card border border-line p-4 shadow-raised sm:p-5" aria-live="polite">
            <div className="flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                <Icon name="base" size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">Preparando el catálogo del SAT</p>
                <p className="mt-0.5 text-sm text-ink-muted">
                  Solo la primera vez: después queda guardado en este navegador. Puedes ir escribiendo mientras tanto.
                </p>
                <ProgressBar
                  className="mt-4"
                  label="Avance de carga del catálogo"
                  value={carga.etapa === 'descargando' && carga.total && carga.recibidos > 0 ? carga.recibidos / carga.total : undefined}
                />
                <ol className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  <Paso hecho={carga.etapa !== 'descargando'} activo={carga.etapa === 'descargando'}>
                    Descargando{carga.total ? ` ${mb(carga.recibidos)} de ${mb(carga.total)} MB` : '…'}
                  </Paso>
                  <Paso hecho={false} activo={carga.etapa === 'indexando'}>
                    Indexando claves
                  </Paso>
                </ol>
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Paso({ hecho, activo, children }: { hecho: boolean; activo: boolean; children: ReactNode }) {
  return (
    <li className={cn('flex items-center gap-1.5', activo ? 'font-medium text-ink' : hecho ? 'text-ok' : 'text-ink-muted')}>
      <Icon name={hecho ? 'check' : activo ? 'derecha' : 'circulo'} size={15} />
      {children}
    </li>
  );
}
