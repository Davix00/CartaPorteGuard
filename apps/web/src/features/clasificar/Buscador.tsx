import { AnimatePresence, motion } from 'motion/react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { Button, Card, CardHeader, Icon, TextInput, transicionRapida } from '../../ui/index.ts';
import type { EntradaHistorial } from './historial.ts';
import { EJEMPLOS, ID_CAMPO } from './textos.ts';

export interface BuscadorProps {
  texto: string;
  onTexto(texto: string): void;
  /** Enter o botón "Clasificar". */
  onEnviar(): void;
  /** Ejemplo o búsqueda reciente: llena el campo y clasifica. */
  onElegirTexto(texto: string): void;
  onLimpiar(): void;
  ocupado: boolean;
  historial: readonly EntradaHistorial[];
  onBorrarHistorial(): void;
  /** Controles junto al título (p. ej. «Mis confirmaciones»). */
  acciones?: ReactNode;
}

const CHIP = 'border border-line bg-surface font-normal text-ink hover:border-line-strong';

/** Tarjeta de búsqueda: campo grande, ejemplos y búsquedas recientes. */
export function Buscador({ texto, onTexto, onEnviar, onElegirTexto, onLimpiar, ocupado, historial, onBorrarHistorial, acciones }: BuscadorProps) {
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onEnviar();
  };
  const teclas = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && texto) {
      e.preventDefault();
      onLimpiar();
    }
  };

  return (
    <Card as="section" aria-labelledby="clasificar-titulo">
      <CardHeader
        title={<span id="clasificar-titulo">Clasificar artículo</span>}
        description="Escribe el nombre del artículo como lo tienes en tu sistema. Marcas, números de parte y medidas se ignoran solos."
        actions={acciones}
      />
      <form onSubmit={enviar} role="search" aria-label="Clasificar artículo" className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative min-w-0 flex-1">
          <TextInput
            id={ID_CAMPO}
            label="Descripción del artículo"
            hideLabel
            size="lg"
            placeholder="p. ej. AMORTIGUADOR DELANTERO PARA CAMIÓN"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            value={texto}
            onChange={(e) => onTexto(e.target.value)}
            onKeyDown={teclas}
            hint="El resultado aparece mientras escribes. Con Enter se guarda en tus búsquedas recientes."
            style={{ paddingRight: texto ? '3.25rem' : undefined }}
          />
          <AnimatePresence initial={false}>
            {texto ? (
              <motion.button
                key="limpiar"
                type="button"
                onClick={onLimpiar}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={transicionRapida}
                className="absolute top-1 right-1 grid size-11 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink"
                aria-label="Borrar texto"
                title="Borrar texto (Esc)"
              >
                <Icon name="cerrar" size={18} />
              </motion.button>
            ) : null}
          </AnimatePresence>
        </div>
        <Button type="submit" variant="primary" size="lg" icon="buscar" loading={ocupado} className="sm:min-w-36">
          Clasificar
        </Button>
      </form>

      {/* Los ejemplos solo con el campo vacío: con texto estorban y, en móvil, empujan el resultado fuera de la pantalla. */}
      <AnimatePresence initial={false}>
        {texto ? null : (
          <motion.div
            key="ejemplos"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={transicionRapida}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center gap-2 pt-4 text-sm">
              <span className="text-ink-muted">Prueba con:</span>
              {EJEMPLOS.map((ej) => (
                <Button key={ej} size="sm" variant="ghost" wrap className={CHIP} onClick={() => onElegirTexto(ej)}>
                  {ej}
                </Button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {historial.length ? (
          <motion.div
            key="recientes"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={transicionRapida}
            className="overflow-hidden"
          >
            <div className="mt-4 border-t border-line pt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-ink">Búsquedas recientes</h3>
                <Button size="sm" variant="ghost" icon="cerrar" onClick={onBorrarHistorial} className="text-ink-muted">
                  Borrar historial
                </Button>
              </div>
              {/* En móvil, una sola fila con desplazamiento horizontal; desde 640 px, en varias filas. `relative` evita que los textos sr-only (absolutos) escapen del carrusel y ensanchen la página. */}
              <ul
                className="relative -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
                aria-label="Búsquedas recientes"
              >
                {historial.map((h) => (
                  <li key={h.texto} className="max-w-[15rem] shrink-0 sm:max-w-full">
                    <Button
                      size="sm"
                      variant="ghost"
                      className={`${CHIP} max-w-full`}
                      onClick={() => onElegirTexto(h.texto)}
                      title={`${h.texto} → ${h.clave} ${h.descripcion} (${h.compat} %)`}
                    >
                      <span className="truncate">{h.texto}</span>
                      <span className="shrink-0 font-mono text-xs text-ink-muted">
                        <span className="sr-only">, clave </span>
                        {h.clave}
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Card>
  );
}
