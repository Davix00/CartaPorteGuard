import { useId, useState, type ReactNode } from 'react';
import { Button, Icon, Spinner, TextInput, cn } from '../../ui/index.ts';

export interface SelectorCatalogoProps<T> {
  etiqueta: string;
  ayuda: ReactNode;
  placeholder: string;
  texto: string;
  onTexto(texto: string): void;
  opciones: readonly T[];
  claveDe(x: T): string;
  descripcionDe(x: T): string;
  /** Dato extra a la derecha (p. ej. la clase del material). */
  extraDe?(x: T): ReactNode;
  seleccionada: T | null;
  onElegir(x: T | null): void;
  cargando?: boolean;
  /** Título sobre la lista (p. ej. "Coincidencias con tu artículo"). */
  encabezado?: string | null;
  /** Mensaje cuando no hay opciones. */
  vacio: ReactNode;
  /** Aviso debajo de la selección (p. ej. explosivos). */
  aviso?: ReactNode;
}

/**
 * Buscador con lista de opciones para un catálogo del SAT. Con una opción
 * elegida muestra un resumen y "Cambiar"; la lista son botones (Tab + Enter).
 */
export function SelectorCatalogo<T>({
  etiqueta,
  ayuda,
  placeholder,
  texto,
  onTexto,
  opciones,
  claveDe,
  descripcionDe,
  extraDe,
  seleccionada,
  onElegir,
  cargando = false,
  encabezado,
  vacio,
  aviso,
}: SelectorCatalogoProps<T>) {
  const id = useId();
  const [editando, setEditando] = useState(false);
  const mostrarLista = !seleccionada || editando;

  return (
    <div className="min-w-0">
      {mostrarLista ? (
        <>
          <TextInput
            label={etiqueta}
            hint={ayuda}
            placeholder={placeholder}
            value={texto}
            onChange={(e) => onTexto(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            autoFocus={editando}
            aria-controls={`${id}-lista`}
          />
          <div className="mt-2">
            <div className="flex min-h-6 items-center justify-between gap-2 text-xs text-ink-muted">
              <span>{encabezado ?? ''}</span>
              {cargando ? <Spinner size={14} /> : null}
            </div>
            <p className="sr-only" aria-live="polite">
              {cargando ? '' : `${opciones.length} ${opciones.length === 1 ? 'opción' : 'opciones'}`}
            </p>
            {opciones.length ? (
              <ul id={`${id}-lista`} aria-label={`Opciones de ${etiqueta}`} className="mt-1 max-h-64 divide-y divide-line overflow-y-auto overscroll-contain rounded-control border border-line bg-surface">
                {opciones.map((o) => {
                  const clave = claveDe(o);
                  const activa = seleccionada ? claveDe(seleccionada) === clave : false;
                  return (
                    <li key={clave}>
                      <button
                        type="button"
                        aria-pressed={activa}
                        onClick={() => {
                          onElegir(o);
                          setEditando(false);
                        }}
                        className={cn(
                          'flex min-h-11 w-full items-start gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-overlay focus-visible:-outline-offset-2',
                          activa && 'bg-primary-soft',
                        )}
                      >
                        <span className="w-12 shrink-0 font-mono font-semibold text-ink">{clave}</span>
                        <span className="min-w-0 flex-1 text-ink">{descripcionDe(o)}</span>
                        {extraDe ? <span className="shrink-0 text-xs text-ink-muted">{extraDe(o)}</span> : null}
                        {activa ? <Icon name="check" size={16} className="shrink-0 text-primary" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : cargando ? null : (
              <div id={`${id}-lista`} className="mt-1 rounded-control border border-dashed border-line px-3 py-3 text-sm text-ink-muted">
                {vacio}
              </div>
            )}
          </div>
          {seleccionada && editando ? (
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setEditando(false)}>
              Conservar {claveDe(seleccionada)}
            </Button>
          ) : null}
        </>
      ) : (
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">{etiqueta}</p>
          <div className="flex items-start gap-3 rounded-control border border-primary/40 bg-primary-soft px-3 pt-2.5 pb-1.5">
            <Icon name="ok" size={18} className="mt-0.5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-mono font-semibold text-ink">{claveDe(seleccionada)}</span>
                {extraDe ? <span className="text-xs text-ink-muted">{extraDe(seleccionada)}</span> : null}
              </p>
              <p className="text-ink">{descripcionDe(seleccionada)}</p>
              <div className="mt-1 -ml-3 flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditando(true)} aria-label={`Cambiar ${etiqueta}`}>
                  Cambiar
                </Button>
                <Button size="sm" variant="ghost" className="text-ink-muted" onClick={() => onElegir(null)} aria-label={`Quitar ${etiqueta}`}>
                  Quitar
                </Button>
              </div>
            </div>
          </div>
          {aviso ? <div className="mt-2">{aviso}</div> : null}
        </div>
      )}
    </div>
  );
}
