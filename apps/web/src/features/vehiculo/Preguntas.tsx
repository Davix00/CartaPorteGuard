import { Button, Callout, Card, cn, Icon } from '../../ui/index.ts';
import { DibujoVehiculo, type Carroceria } from './DibujoVehiculo.tsx';
import type { IdPregunta, Pregunta, Respuestas } from './maqueta.ts';

export const ID_FOCO = 'vehiculo-foco';

export interface PreguntaActualProps {
  pregunta: Pregunta;
  numero: number;
  total: number;
  valor: string | undefined;
  carroceria: Carroceria;
  onResponder(id: IdPregunta, valor: string): void;
}

/** Una pregunta a la vez; tocar una opción responde y pasa a la siguiente. */
export function PreguntaActual({ pregunta: p, numero, total, valor, carroceria, onResponder }: PreguntaActualProps) {
  return (
    <Card as="section" tone="primary" aria-labelledby={ID_FOCO}>
      <p className="text-sm font-medium text-ink-muted">
        Pregunta {numero} de {total}
      </p>
      <h2 id={ID_FOCO} tabIndex={-1} className="mt-1 text-xl font-semibold tracking-tight text-balance outline-none sm:text-2xl">
        {p.titulo}
      </h2>
      {p.ayuda ? <p className="mt-1 max-w-[65ch] text-ink-muted">{p.ayuda}</p> : null}
      <div role="group" aria-labelledby={ID_FOCO} className={cn('mt-5 grid gap-3', p.opciones.some((o) => o.dibujo) && 'sm:grid-cols-2')}>
        {p.opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={valor === o.valor}
            onClick={() => onResponder(p.id, o.valor)}
            className={cn(
              'flex min-h-14 w-full items-center gap-4 rounded-control border bg-surface px-4 py-3 text-left transition-colors hover:border-primary hover:bg-surface-2',
              o.dibujo && 'sm:flex-col sm:items-stretch',
              valor === o.valor ? 'border-primary ring-1 ring-primary' : 'border-line-strong/60',
            )}
          >
            {o.dibujo ? <DibujoVehiculo clave={o.dibujo} carroceria={carroceria} camioneta detalle className="w-28 shrink-0 sm:mx-auto sm:w-64" /> : null}
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{o.etiqueta}</span>
              {o.detalle ? <span className="block text-sm text-ink-muted">{o.detalle}</span> : null}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

export interface RespuestasDadasProps {
  nombre: string;
  leido: string;
  preguntas: readonly Pregunta[];
  respuestas: Respuestas;
  /** Pregunta que está abierta. */
  actual?: IdPregunta | undefined;
  /** Claves que siguen siendo posibles, si todavía hay más de una. */
  posibles?: readonly string[] | undefined;
  onCambiar(id: IdPregunta): void;
}

/** Lo que se entendió y lo que se respondió: todo se puede corregir. */
export function RespuestasDadas({ nombre, leido, preguntas, respuestas, actual, posibles, onCambiar }: RespuestasDadasProps) {
  const dadas = preguntas.filter((p) => respuestas[p.id] && p.id !== actual);
  return (
    <Card as="section" aria-labelledby="vehiculo-respuestas">
      <h2 id="vehiculo-respuestas" className="text-base font-semibold tracking-tight sm:text-lg">
        En qué me baso
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Leí «{nombre}» como <strong className="font-semibold text-ink">{leido}</strong>.
      </p>
      {posibles && posibles.length > 1 ? (
        <Callout tone="advertencia" title="Aún no hay una sola clave" className="mt-4">
          Puede ser {posibles.length === 2 ? posibles.join(' o ') : `una de ${posibles.length}`}. No la adivino: depende de tus respuestas.
        </Callout>
      ) : null}
      {dadas.length ? (
        <ul className="mt-3 divide-y divide-line">
          {dadas.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block text-sm text-ink-muted">{p.corta}</span>
                <span className="block font-medium">{p.opciones.find((o) => o.valor === respuestas[p.id])?.etiqueta}</span>
              </span>
              <Button variant="ghost" className="shrink-0 text-primary" aria-label={`Cambiar: ${p.corta}`} onClick={() => onCambiar(p.id)}>
                Cambiar
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 flex items-start gap-2 text-sm text-ink-muted">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          Tus respuestas aparecen aquí y las puedes cambiar.
        </p>
      )}
    </Card>
  );
}
