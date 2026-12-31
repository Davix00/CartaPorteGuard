/** Estados de la pestaña sin resultado: inicio, espera del catálogo, sin coincidencias y errores. */
import { Button, Callout, Card, EmptyState, Icon, Spinner } from '../../ui/index.ts';
import { YaSeLaClave, type Oferta } from '../aportar/index.ts';
import { BotonReportar } from '../reportar/index.ts';
import { PRUEBA_CON } from './textos.ts';

const PASOS = [
  { titulo: 'Escribe', texto: 'El nombre del artículo como lo tienes en tu sistema.' },
  { titulo: 'Revisa', texto: 'La clave sugerida, su compatibilidad y por qué se eligió.' },
  { titulo: 'Copia', texto: 'La clave o los atributos listos para tu XML de Carta Porte.' },
];

/** Antes de la primera búsqueda: cómo se usa, en tres pasos. */
export function Inicio() {
  return (
    <Card as="section" aria-label="Cómo funciona">
      <ol className="grid gap-5 sm:grid-cols-3">
        {PASOS.map((p, i) => (
          <li key={p.titulo} className="flex gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <p className="font-medium text-ink">{p.titulo}</p>
              <p className="text-sm text-ink-muted">{p.texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Hay una búsqueda pendiente y el catálogo sigue cargando. */
export function EsperandoCatalogo({ texto }: { texto: string }) {
  return (
    <Card as="section" aria-label="Esperando el catálogo">
      <div className="flex items-start gap-3">
        <Spinner size={20} className="mt-0.5 shrink-0 text-primary" />
        <div>
          <p className="font-medium text-ink">Esperando el catálogo del SAT…</p>
          <p className="mt-0.5 text-sm text-ink-muted">
            Clasificaré «{texto}» en cuanto termine de cargar. Solo pasa la primera vez.
          </p>
        </div>
      </div>
    </Card>
  );
}

export interface SinResultadosProps {
  texto: string;
  motivo: 'sin-palabras' | 'sin-coincidencias';
  /** `true` mientras se escribe: aviso discreto, sin consejos completos. */
  compacto: boolean;
  /** Para compartir la clave si la persona ya la sabe. */
  oferta?: Oferta | null;
  onProbar(texto: string): void;
}

/** Sin coincidencias: qué pasó y cómo escribirlo mejor. */
export function SinResultados({ texto, motivo, compacto, oferta, onProbar }: SinResultadosProps) {
  if (compacto) {
    return (
      <Card as="section" padding="sm" aria-label="Sin coincidencias todavía">
        <p className="flex items-start gap-2 text-sm text-ink-muted">
          <Icon name="buscar" size={18} className="mt-0.5 shrink-0" />
          <span>
            Aún no encuentro coincidencias para «{texto}». Sigue escribiendo o presiona <kbd className="font-sans font-semibold text-ink">Enter</kbd> para ver
            consejos.
          </span>
        </p>
      </Card>
    );
  }
  return (
    <Card as="section" aria-label="Sin coincidencias">
      <EmptyState
        icon="buscar"
        title={motivo === 'sin-palabras' ? `No encontré qué pieza es «${texto}»` : `Sin coincidencias para «${texto}»`}
        description={
          motivo === 'sin-palabras' ? (
            <p>
              Las marcas, modelos, números de parte, medidas y palabras como «kit» o «refacción» se ignoran. Agrega qué es el artículo: «filtro»,
              «manguera», «balata»…
            </p>
          ) : (
            <ul className="mt-1 space-y-1.5 text-left">
              <Consejo>Empieza con el nombre genérico de la pieza: «válvula de freno», no «VLV-123».</Consejo>
              <Consejo>Revisa la ortografía de las primeras palabras.</Consejo>
              <Consejo>Usa palabras completas en lugar de abreviaturas poco comunes.</Consejo>
              <Consejo>Escríbelo en español: «balero» en lugar de «bearing».</Consejo>
            </ul>
          )
        }
        action={
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="text-ink-muted">Prueba con:</span>
              {PRUEBA_CON.map((p) => (
                <Button key={p} size="sm" variant="ghost" className="border border-line font-normal" onClick={() => onProbar(p)}>
                  {p}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <BotonReportar datos={{ tipo: 'clasificacion', descripcion: texto }} variant="secondary">
                Reportar que no se clasifica
              </BotonReportar>
              {oferta ? <YaSeLaClave oferta={oferta} /> : null}
            </div>
          </div>
        }
      />
    </Card>
  );
}

function Consejo({ children }: { children: string }) {
  return (
    <li className="flex gap-2">
      <Icon name="check" size={16} className="mt-0.5 shrink-0 text-primary" />
      <span>{children}</span>
    </li>
  );
}

export interface ErrorClasificacionProps {
  /** El catálogo no cargó (el shell ya muestra el error con «Reintentar»). */
  sinCatalogo: boolean;
  /** Búsqueda que quedó pendiente. */
  texto: string;
  mensaje: string;
  onReintentar(): void;
}

/**
 * Error al clasificar, con reintento. Si lo que falló fue la carga del
 * catálogo, el aviso rojo con «Reintentar» ya está arriba (shell): aquí solo se
 * explica qué pasa con la búsqueda, sin duplicar la alerta.
 */
export function ErrorClasificacion({ sinCatalogo, texto, mensaje, onReintentar }: ErrorClasificacionProps) {
  if (sinCatalogo)
    return (
      <Callout tone="advertencia" title="Sin el catálogo del SAT no puedo clasificar">
        Usa «Reintentar» en el aviso de arriba{texto ? <>; en cuanto cargue, clasifico «{texto}» sola</> : null}.
      </Callout>
    );
  return (
    <Callout tone="error" title="No se pudo clasificar">
      <p>{mensaje}</p>
      <Button size="sm" className="mt-3" onClick={onReintentar}>
        Reintentar
      </Button>
    </Callout>
  );
}
