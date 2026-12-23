import { useState, type ReactNode } from 'react';
import { Button, Callout, Card, cn } from '../../ui/index.ts';
import { DibujoVehiculo } from './DibujoVehiculo.tsx';
import { CONSULTA } from './reglas/modelos.ts';
import { etiqueta, origen, type Caso, type IdPregunta, type Pregunta } from './reglas/preguntas.ts';
import type { Carroceria } from './reglas/remolques.ts';
import { acciones } from './sesion.ts';

export const ID_FOCO = 'vehiculo-foco';

const SELECTOR = 'min-h-11 w-full rounded-control border border-line-strong/70 bg-surface px-3 text-ink hover:border-line-strong focus-visible:border-primary';

export interface PreguntaActualProps {
  pregunta: Pregunta & { valor?: string };
  /** Lugar entre las preguntas que se hacen; `null` si se volvió a abrir un dato que ya se sabía. */
  lugar: { numero: number; total: number } | null;
  /** Carrocería que mencionó el texto, para los dibujos de las opciones. */
  cajas: readonly Carroceria[];
  camioneta: boolean;
  /** El vehículo es un auto: así se dibuja. */
  auto: boolean;
}

/** Una pregunta a la vez; tocar una opción responde y pasa a la siguiente. */
export function PreguntaActual({ pregunta: p, lugar, cajas, camioneta, auto }: PreguntaActualProps) {
  const botones = p.opciones.filter((o) => !o.extra);
  const extras = p.opciones.filter((o) => o.extra);
  const [extra, setExtra] = useState(extras.some((o) => o.valor === p.valor) ? (p.valor ?? '') : '');
  const conDibujo = botones.some((o) => o.dibujo);
  return (
    <Card as="section" tone="primary" aria-labelledby={ID_FOCO}>
      <p className="text-sm font-medium text-ink-muted">{!lugar ? 'Cambiar un dato' : lugar.numero === lugar.total ? `Pregunta ${lugar.numero}` : `Pregunta ${lugar.numero} de ${lugar.total}`}</p>
      <h2 id={ID_FOCO} tabIndex={-1} className="mt-1 scroll-mt-40 text-xl font-semibold tracking-tight text-balance outline-none sm:text-2xl">
        {p.titulo}
      </h2>
      {p.ayuda ? <p className="mt-1 max-w-[65ch] text-ink-muted">{p.ayuda}</p> : null}
      <div role="group" aria-labelledby={ID_FOCO} className={cn('mt-5 grid grid-cols-1 gap-3', (conDibujo || extras.length > 0) && 'sm:grid-cols-2', botones.filter((o) => o.dibujo).length > 4 && 'xl:grid-cols-3')}>
        {botones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={p.valor === o.valor}
            onClick={() => acciones.responder(p.id, o.valor)}
            className={cn(
              'flex min-h-14 w-full items-center gap-4 rounded-control border bg-surface px-4 py-3 text-left transition-colors hover:border-primary hover:bg-surface-2',
              o.dibujo && 'sm:flex-col sm:items-stretch sm:justify-end',
              p.valor === o.valor ? 'border-primary ring-1 ring-primary' : 'border-line-strong/60',
            )}
          >
            {o.dibujo ? (
              <DibujoVehiculo clave={o.dibujo} cajas={p.id === 'tipo' ? [] : cajas} camioneta={camioneta && p.id !== 'tipo'} forma={auto ? 'auto' : 'chasis'} detalle={p.id !== 'tipo'} className={cn('w-20 shrink-0 min-[360px]:w-28 sm:mx-auto', p.id === 'tipo' ? 'sm:h-20 sm:w-full' : 'sm:w-64 sm:max-w-full')} />
            ) : null}
            <span className="min-w-0 flex-1 sm:flex-none">
              <span className="block font-semibold">{o.etiqueta}</span>
              {o.detalle ? <span className="block text-sm text-ink-muted">{o.detalle}</span> : null}
            </span>
          </button>
        ))}
      </div>
      {extras.length ? (
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (extra) acciones.responder(p.id, extra);
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-sm font-medium">Otro tipo del catálogo</span>
            <select value={extra} onChange={(e) => setExtra(e.target.value)} className={SELECTOR}>
              <option value="">Elige uno</option>
              {extras.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={!extra}>
            Usar este
          </Button>
        </form>
      ) : null}
    </Card>
  );
}

const fecha = new Date(`${CONSULTA}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

export interface RespuestasDadasProps {
  caso: Caso;
  preguntas: readonly (Pregunta & { valor?: string })[];
  /** Pregunta que está abierta. */
  actual?: IdPregunta | undefined;
  /** Claves que siguen siendo posibles, mientras falten respuestas. */
  posibles: readonly string[];
}

/** De dónde sale cada dato: lo que escribió la persona, la ficha del modelo y lo que contestó. Todo se puede corregir. */
export function RespuestasDadas({ caso, preguntas, actual, posibles }: RespuestasDadasProps) {
  const { lectura } = caso;
  const { modelo } = lectura;
  const con = (o: 'respuesta' | 'texto' | 'ficha') => preguntas.filter((p) => p.valor && p.id !== actual && origen(caso, p.id) === o);
  const deTexto = con('texto');
  const deFicha = con('ficha');
  const contestadas = con('respuesta');
  return (
    <Card as="section" aria-labelledby="vehiculo-respuestas">
      <h2 id="vehiculo-respuestas" className="text-base font-semibold tracking-tight sm:text-lg">
        En qué me baso
      </h2>
      {posibles.length > 1 ? (
        <Callout tone="advertencia" title="Aún no hay una sola clave" className="mt-3">
          Puede ser {posibles.length <= 3 ? posibles.join(posibles.length === 2 ? ' o ' : ', ') : `una de ${posibles.length}`}. Depende de tus respuestas.
        </Callout>
      ) : null}
      <div className="mt-3 space-y-4">
        {lectura.texto ? (
          <Bloque titulo="Lo que escribiste" preguntas={deTexto}>
            {lectura.entendido.length ? (
              <ul className="space-y-1 text-sm">
                {lectura.entendido.map((e) => (
                  <li key={e.dijo + e.es}>
                    «{e.dijo}»: <span className="text-ink-muted">{e.es}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">«{lectura.texto}»: no reconocí el vehículo.</p>
            )}
          </Bloque>
        ) : null}
        {modelo ? (
          <Bloque titulo={modelo.confirmado ? 'Ficha del modelo' : 'Ficha del modelo: sin confirmar'} preguntas={deFicha}>
            <p className="text-sm">{modelo.dice}</p>
            {modelo.fuente ? (
              <p className="mt-0.5 text-sm text-ink-muted">
                <a href={modelo.fuente.url} target="_blank" rel="noreferrer" className="font-medium text-ink underline decoration-primary/60 underline-offset-3 hover:text-primary">
                  {modelo.fuente.titulo}
                </a>
                , consultado el {fecha}.
              </p>
            ) : null}
          </Bloque>
        ) : null}
        <Bloque titulo="Lo que contestaste" preguntas={contestadas}>
          {contestadas.length ? null : <p className="text-sm text-ink-muted">Tus respuestas aparecen aquí y las puedes cambiar.</p>}
        </Bloque>
      </div>
    </Card>
  );
}

function Bloque({ titulo, preguntas, children }: { titulo: string; preguntas: readonly (Pregunta & { valor?: string })[]; children?: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-primary">{titulo}</h3>
      {children}
      {preguntas.length ? (
        <ul className="divide-y divide-line">
          {preguntas.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
              <span className="min-w-0">
                <span className="block text-sm text-ink-muted">{p.corta}</span>
                <span className="block font-medium">{etiqueta(p)}</span>
              </span>
              <Button variant="ghost" className="shrink-0 text-primary" aria-label={`Cambiar: ${p.corta}`} onClick={() => acciones.abrir(p.id)}>
                Cambiar
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
