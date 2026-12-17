import { AnimatePresence, motion } from 'motion/react';
import { useId, useState, type ReactNode } from 'react';
import { Badge, Icon, cn, transicionSuave, type NombreIcono } from '../../ui/index.ts';

export interface SeccionPlegableProps {
  titulo: string;
  icono: NombreIcono;
  /** Línea bajo el título (p. ej. "4 mercancías · 59 kg"). */
  resumen?: ReactNode;
  errores: number;
  advertencias: number;
  abiertaInicial: boolean;
  children: ReactNode;
}

/** Sección con encabezado que pliega/despliega su contenido (botón con aria-expanded). */
export function SeccionPlegable({ titulo, icono, resumen, errores, advertencias, abiertaInicial, children }: SeccionPlegableProps) {
  const [abierta, setAbierta] = useState(abiertaInicial);
  const id = useId();
  return (
    <section className="rounded-card border border-line">
      <h3>
        <button
          type="button"
          aria-expanded={abierta}
          aria-controls={id}
          onClick={() => setAbierta((v) => !v)}
          className="flex min-h-14 w-full items-center gap-3 rounded-card px-4 py-3 text-left transition-colors hover:bg-overlay sm:px-5"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-muted">
            <Icon name={icono} size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">{titulo}</span>
            {resumen ? <span className="block text-sm break-words text-ink-muted">{resumen}</span> : null}
          </span>
          <span className="hidden shrink-0 flex-wrap justify-end gap-1.5 min-[420px]:flex">
            <ConteoBadges errores={errores} advertencias={advertencias} />
          </span>
          <Icon name="derecha" size={18} className={cn('shrink-0 text-ink-muted transition-transform duration-200', abierta && 'rotate-90')} />
        </button>
      </h3>
      <div className="flex flex-wrap gap-1.5 px-4 pb-3 min-[420px]:hidden">
        <ConteoBadges errores={errores} advertencias={advertencias} />
      </div>
      <div id={id}>
        <AnimatePresence initial={false}>
          {abierta ? (
            <motion.div
              key="contenido"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={transicionSuave}
              className="overflow-hidden"
            >
              <div className="border-t border-line px-3 py-4 sm:px-5">{children}</div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}

function ConteoBadges({ errores, advertencias }: { errores: number; advertencias: number }) {
  if (!errores && !advertencias) return <Badge tone="ok">Sin observaciones</Badge>;
  return (
    <>
      {errores ? <Badge tone="error">{errores === 1 ? '1 error' : `${errores} errores`}</Badge> : null}
      {advertencias ? <Badge tone="advertencia">{advertencias === 1 ? '1 advertencia' : `${advertencias} advertencias`}</Badge> : null}
    </>
  );
}
