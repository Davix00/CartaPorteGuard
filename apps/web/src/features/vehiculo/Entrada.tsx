import { useRef, type FormEvent } from 'react';
import { Button, Card, CardHeader, Icon, TextInput } from '../../ui/index.ts';
import { DibujoVehiculo } from './DibujoVehiculo.tsx';
import { acciones } from './sesion.ts';

const EJEMPLOS = ['Nissan NP300 con caja', 'Kenworth T680 caja seca 53', 'Ford F-350 con redilas'];

const TIPOS = [
  { tipo: 'camioneta', nombre: 'Camioneta', detalle: '2 ejes', dibujo: 'VL' },
  { tipo: 'rabon', nombre: 'Rabón', detalle: '2 ejes, doble atrás', dibujo: 'C2' },
  { tipo: 'torton', nombre: 'Torton', detalle: '3 ejes', dibujo: 'C3' },
  { tipo: 'tracto', nombre: 'Tractocamión', detalle: 'Con una caja', dibujo: 'T3S2' },
  { tipo: 'full', nombre: 'Full', detalle: 'Tractocamión con dos cajas', dibujo: 'T3S2R4' },
];

export interface EntradaProps {
  texto: string;
  /** Ya hay un vehículo: los ejemplos y los dibujos se quitan para no empujar el resultado. */
  elegido: boolean;
}

/** Campo de texto con ejemplos y, para quien no sabe qué escribir, los cinco dibujos. */
export function Entrada({ texto, elegido }: EntradaProps) {
  const forma = useRef<HTMLFormElement>(null);
  const alCampo = () => forma.current?.querySelector('input')?.focus();
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (texto.trim()) acciones.configurar(texto);
    else alCampo();
  };
  return (
    <Card as="section" aria-labelledby="vehiculo-titulo">
      <CardHeader
        title={<span id="vehiculo-titulo">Configurar vehículo</span>}
        description="Escribe marca, modelo y qué trae atrás. Te digo qué va en el complemento Carta Porte 3.1 y por qué."
      />
      <form ref={forma} onSubmit={enviar} role="search" aria-label="Configurar vehículo" className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative min-w-0 flex-1">
          <TextInput
            label="Tu vehículo"
            hideLabel
            size="lg"
            placeholder="p. ej. Nissan NP300 con caja"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={120}
            value={texto}
            onChange={(e) => acciones.escribir(e.target.value)}
            style={{ paddingRight: texto || elegido ? '3.25rem' : undefined }}
          />
          {texto || elegido ? (
            <button
              type="button"
              onClick={() => {
                acciones.limpiar();
                alCampo();
              }}
              className="absolute top-1 right-1 grid size-11 place-items-center rounded-control text-ink-muted hover:bg-surface-2 hover:text-ink"
              aria-label="Borrar y empezar de nuevo"
            >
              <Icon name="cerrar" size={18} />
            </button>
          ) : null}
        </div>
        <Button type="submit" variant="primary" size="lg" icon="camion">
          Ver configuración
        </Button>
      </form>

      {elegido ? null : (
        <>
          <div className="flex flex-wrap items-center gap-2 pt-4 text-sm">
            <span className="text-ink-muted">Prueba con:</span>
            {EJEMPLOS.map((e) => (
              <Button key={e} variant="ghost" wrap className="border border-line bg-surface text-sm font-normal hover:border-line-strong" onClick={() => acciones.configurar(e)}>
                {e}
              </Button>
            ))}
          </div>
          <div className="mt-5 border-t border-line pt-5">
            <h3 id="vehiculo-dibujos" className="font-semibold">
              O elige el que más se parece
            </h3>
            <ul aria-labelledby="vehiculo-dibujos" className="mt-3 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
              {TIPOS.map((t) => (
                <li key={t.tipo} className="last:col-span-2 lg:last:col-span-1">
                  <button
                    type="button"
                    onClick={() => acciones.elegirTipo(t.tipo)}
                    className="flex h-full w-full flex-col justify-between gap-3 rounded-control border border-line-strong/60 bg-surface px-2 py-3 text-left transition-colors hover:border-primary hover:bg-surface-2 sm:px-3"
                  >
                    <span className="grid h-16 w-full place-items-end justify-items-center">
                      <DibujoVehiculo clave={t.dibujo} className="h-full max-h-16 w-full" />
                    </span>
                    <span>
                      <span className="block font-semibold">{t.nombre}</span>
                      <span className="block text-sm text-ink-muted">{t.detalle}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Card>
  );
}
