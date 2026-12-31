/** Avisos cuando el catálogo del SAT no tiene el producto o la descripción no alcanza. */
import { consejoGeneral, fraseGeneral, GUIA_DESCRIPCION, EJEMPLO_DE_OTRO, PLANTILLA_DESCRIPCION, type DescripcionGeneral, type ProductoReconocido, type UsoPosible } from '@ccp/engine';
import type { ReactNode } from 'react';
import { Badge, Button, Callout, Card, Icon } from '../../ui/index.ts';
import { YaSeLaClave, type Oferta } from '../aportar/index.ts';
import { BotonReportar } from '../reportar/index.ts';
import { etiquetaUsar, ID_TITULO_RESULTADO, USAR_ESTA } from './textos.ts';

/** Claves de un producto conocido con el porqué de cada una. */
function ClavesDelProducto({ claves, enUso, onElegir }: { claves: ProductoReconocido['claves']; enUso?: string; onElegir(clave: string): void }) {
  return (
    <ul className="mt-2 space-y-2.5">
      {claves.map(({ clave, desc, porque }) => (
        <li key={clave} className="flex items-start justify-between gap-3">
          <span className="min-w-0 text-ink">
            <span className="font-mono font-semibold">{clave}</span>
            {` · ${desc}`}
            {porque ? <span className="block text-ink-muted">{porque}</span> : null}
          </span>
          {clave === enUso ? (
            <span className="inline-flex min-h-9 shrink-0 items-center text-xs font-medium text-ink-muted">Es la de arriba</span>
          ) : (
            <Button size="sm" className="shrink-0" onClick={() => onElegir(clave)} aria-label={etiquetaUsar(clave, desc)}>
              {USAR_ESTA}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Junto a la clave sugerida: qué es el producto y, si la clave es solo la más cercana, por qué. */
export function AvisoProducto({ producto, aproximada, enUso, onElegir }: { producto: ProductoReconocido | undefined; aproximada: boolean; enUso: string; onElegir(clave: string): void }) {
  if (!aproximada) return producto ? <Callout tone="info" title="Qué es">{producto.que}</Callout> : null;
  return (
    <Callout tone="advertencia" title="Clave aproximada: el SAT no tiene una propia para este producto">
      {producto ? (
        <>
          <p>{producto.que}</p>
          <p className="mt-2">Estas son las más cercanas. Confirma la que le quede a tu artículo.</p>
          <ClavesDelProducto claves={producto.claves} enUso={enUso} onElegir={onElegir} />
        </>
      ) : (
        <p>La sugerida es la más cercana. Compárala con las otras claves y confirma la que le quede a tu artículo.</p>
      )}
    </Callout>
  );
}

export interface DescripcionMuyGeneralProps {
  texto: string;
  general: DescripcionGeneral;
  producto?: ProductoReconocido | undefined;
  /** Para compartir la clave si la persona ya la sabe. */
  oferta?: Oferta | null;
  /** Volver a clasificar solo con las claves de ese uso. */
  onUso(u: UsoPosible): void;
  /** Usar (y confirmar) una clave. */
  onElegir(clave: string): void;
  /** Clasificar otro texto. */
  onProbar(texto: string): void;
}

/** El texto no alcanza para dar una clave: qué se entendió, qué puede ser y cómo escribirlo. */
export function DescripcionMuyGeneral({ texto, general, producto, oferta, onUso, onElegir, onProbar }: DescripcionMuyGeneralProps) {
  const { ejemplo, usos } = general;
  return (
    <Card as="section" aria-labelledby={ID_TITULO_RESULTADO}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id={ID_TITULO_RESULTADO} tabIndex={-1} className="text-xl font-semibold tracking-tight text-ink outline-none">
          Descripción demasiado general
        </h2>
        <Badge tone="advertencia">Falta información</Badge>
      </div>
      <p className="mt-2 text-ink">{fraseGeneral(general)}</p>

      {producto ? (
        <Bloque titulo="Qué es">
          <p className="text-ink">{producto.que}</p>
        </Bloque>
      ) : null}

      {!producto && usos.length ? (
        <Bloque titulo="¿Es alguno de estos?">
          <ul className="grid gap-2 sm:grid-cols-2">
            {usos.map((u) => (
              <li key={u.nombre}>
                <button
                  type="button"
                  onClick={() => onUso(u)}
                  className="flex h-full min-h-11 w-full items-center gap-3 rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-overlay"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">{u.nombre}</span>
                    <span className="line-clamp-2 text-sm text-ink-muted">Por ejemplo: {u.claves.map((c) => c.desc).slice(0, 2).join('; ')}</span>
                  </span>
                  <Icon name="derecha" size={18} className="shrink-0 text-ink-muted" />
                </button>
              </li>
            ))}
          </ul>
        </Bloque>
      ) : null}

      <Bloque titulo={!producto && usos.length ? 'Si no es ninguno, escríbelo con más datos' : 'Cómo escribirlo'}>
        {ejemplo ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="min-w-0 text-ink">{consejoGeneral(general)}</p>
            <Button size="sm" onClick={() => onProbar(ejemplo.toUpperCase())}>
              Clasificar así
            </Button>
          </div>
        ) : (
          <>
            <p className="text-ink">Escribe {GUIA_DESCRIPCION}.</p>
            <p className="mt-2 rounded-control border border-line bg-surface px-3 py-2 text-ink">{PLANTILLA_DESCRIPCION}</p>
            <p className="mt-2 text-sm text-ink-muted">Ejemplo de otro producto: «{EJEMPLO_DE_OTRO}».</p>
          </>
        )}
      </Bloque>

      {producto ? (
        <Bloque titulo="Claves posibles">
          <p className="text-sm text-ink-muted">Ninguna es segura. Si una describe tu artículo, úsala: queda confirmada en este navegador.</p>
          <ClavesDelProducto claves={producto.claves} onElegir={onElegir} />
        </Bloque>
      ) : null}

      <div className="mt-4 -ml-3 flex flex-wrap gap-x-2">
        {oferta ? <YaSeLaClave oferta={oferta} className="text-ink-muted" /> : null}
        <BotonReportar datos={{ tipo: 'clasificacion', descripcion: texto }} className="text-ink-muted">
          Está bien escrito: reportarlo
        </BotonReportar>
      </div>
    </Card>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <h3 className="mb-1.5 text-sm font-semibold text-ink">{titulo}</h3>
      {children}
    </div>
  );
}
