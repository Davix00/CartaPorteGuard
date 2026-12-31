import { confianza, mpInfo, type Candidato } from '@ccp/engine';
import { AnimatePresence, motion } from 'motion/react';
import { Badge, Button, Card, CardHeader, CopyButton, cn, transicionSuave } from '../../ui/index.ts';
import { ETIQUETA_IDENTICA, ETIQUETA_PARECIDA, presentar } from '../confirmaciones/presentacion.ts';
import { etiquetaUsar, USAR_ESTA } from './textos.ts';

export interface OtrasClavesProps {
  /** Candidatas que no son la principal, en orden del motor. */
  claves: readonly Candidato[];
  /** Clave sugerida por el motor (se marca si la persona eligió otra). */
  sugerida: string;
  onElegir(clave: string): void;
  /** Se copió una clave (para guardarla en las búsquedas recientes). */
  onCopiar(c: Candidato): void;
}

/** Rellenos por nivel, con ≥ 3:1 contra la pista (bg-track), como el medidor principal. */
const BARRA = { ok: 'bg-ok-fill', advertencia: 'bg-warn-fill', error: 'bg-error' } as const;

/** Otras claves posibles con su compatibilidad; cualquiera se puede volver la principal. */
export function OtrasClaves({ claves, sugerida, onElegir, onCopiar }: OtrasClavesProps) {
  return (
    <Card as="section" padding="none" aria-labelledby="clasificar-otras-titulo" className="@container">
      <CardHeader
        className="mb-0 px-5 pt-5 pb-3 sm:px-6 sm:pt-6"
        title={<span id="clasificar-otras-titulo">Otras claves posibles</span>}
        description="Ordenadas por compatibilidad. Si otra describe mejor tu artículo, úsala: queda confirmada en este navegador."
      />
      {claves.length ? (
        <ul className="border-t border-line">
          <AnimatePresence initial={false}>
            {claves.map((c) => {
              const conf = confianza(c.score);
              const mp = mpInfo(c.mp);
              return (
                <motion.li
                  key={c.code}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={transicionSuave}
                  className="flex flex-col gap-2.5 border-b border-line px-5 py-3.5 last:border-b-0 sm:px-6 @lg:flex-row @lg:items-center @lg:gap-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="w-[5.5rem] shrink-0 pt-px font-mono font-semibold text-ink">{c.code}</span>
                    <div className="min-w-0">
                      <p className="text-sm leading-snug text-ink">{c.desc}</p>
                      {c.mp !== '0' || c.code === sugerida || c.confirmacion ? (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {c.code === sugerida ? <Badge tone="info">Sugerida</Badge> : null}
                          {c.confirmacion ? (
                            presentar(c.confirmacion)?.clase === 'identica' ? (
                              <Badge tone="ok">{ETIQUETA_IDENTICA}</Badge>
                            ) : (
                              <span title={`Parecida a «${c.confirmacion.descripcion}»`}>
                                <Badge tone="info">{ETIQUETA_PARECIDA}</Badge>
                              </span>
                            )
                          ) : null}
                          {c.mp !== '0' ? <Badge tone={mp.tono}>{mp.etiqueta}</Badge> : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 @sm:pl-[6.25rem] @lg:pl-0">
                    <div className="mr-auto flex w-20 flex-col gap-1 @sm:mr-1" title={`Confianza ${conf.nivel.toLowerCase()}`}>
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {c.score} %<span className="sr-only">, confianza {conf.nivel.toLowerCase()}</span>
                      </span>
                      <span className="h-1.5 rounded-full bg-track" aria-hidden="true">
                        <span className={cn('block h-full min-w-1.5 rounded-full', BARRA[conf.tono])} style={{ width: `${c.score}%` }} />
                      </span>
                    </div>
                    <span onClick={() => onCopiar(c)}>
                      <CopyButton text={c.code} label={`Copiar clave ${c.code}`} iconOnly toastMessage={`Clave ${c.code} copiada`} />
                    </span>
                    <Button size="sm" onClick={() => onElegir(c.code)} aria-label={etiquetaUsar(c.code, c.desc)}>
                      {USAR_ESTA}
                    </Button>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="border-t border-line px-5 py-4 text-sm text-ink-muted sm:px-6">No hay otras claves con compatibilidad suficiente.</p>
      )}
    </Card>
  );
}
