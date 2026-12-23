/**
 * Pestaña «Vehículo» (MAQUETA, fase 1): del vehículo que escribe o elige la persona a los datos del nodo
 * Autotransporte. No está conectada a App.tsx; se ve con `npm run dev` en /maqueta-vehiculo.html.
 */
import { remolquesDeConfiguracion, type DatosAutotransporte } from '@ccp/engine';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Callout } from '../../ui/index.ts';
import { Entrada } from './Entrada.tsx';
import { configuraciones, EJEMPLOS, permiso, preguntasDe, type IdPregunta, type Respuestas, type Vehiculo } from './maqueta.ts';
import { ID_FOCO, PreguntaActual, RespuestasDadas } from './Preguntas.tsx';
import { AvisoCaja, AvisoPermiso, ClavePrincipal, DatosParaCapturar, ErroresComunes, Notas } from './Resultado.tsx';

export function VehiculoTab({ catalogo, inicial }: { catalogo: DatosAutotransporte; /** Ejemplo que se abre al entrar. */ inicial?: string | null }) {
  const [vehiculo, setVehiculo] = useState<Vehiculo | null>(() => EJEMPLOS.find((e) => e.id === inicial) ?? null);
  const [texto, setTexto] = useState(vehiculo?.nombre ?? '');
  const [respuestas, setRespuestas] = useState<Respuestas>(vehiculo?.respuestas ?? {});
  const [abierta, setAbierta] = useState<IdPregunta | null>(null);

  const elegir = (v: Vehiculo) => {
    setVehiculo(v);
    setTexto(v.nombre);
    setRespuestas(v.respuestas);
    setAbierta(null);
  };
  const limpiar = () => {
    setVehiculo(null);
    setTexto('');
    setAbierta(null);
  };

  const preguntas = vehiculo ? preguntasDe(vehiculo, respuestas) : [];
  const i = preguntas.findIndex((p) => (abierta ? p.id === abierta : !respuestas[p.id]));
  const actual = preguntas[i];
  const posibles = vehiculo ? configuraciones(vehiculo, respuestas) : [];
  const clave = posibles[0];
  const perm = permiso(respuestas);
  const conRemolqueAparte = respuestas.remolque === 'si';

  // Al cambiar de paso el foco va a su título: el lector de pantalla lo anuncia y en celular queda a la vista.
  const paso = vehiculo ? `${vehiculo.id}/${actual?.id ?? 'resultado'}` : '';
  const pasoAnterior = useRef(paso);
  useEffect(() => {
    if (paso === pasoAnterior.current) return;
    pasoAnterior.current = paso;
    if (paso) document.getElementById(ID_FOCO)?.focus();
  }, [paso]);

  const dadas = vehiculo ? (
    <RespuestasDadas
      nombre={vehiculo.nombre}
      leido={vehiculo.leido}
      preguntas={preguntas}
      respuestas={respuestas}
      actual={actual?.id}
      posibles={posibles}
      onCambiar={setAbierta}
    />
  ) : null;

  return (
    <div className="space-y-6">
      <Entrada texto={texto} onTexto={setTexto} onElegir={elegir} onLimpiar={limpiar} elegido={vehiculo !== null} />
      {!vehiculo ? (
        <Notas />
      ) : actual ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <PreguntaActual
            pregunta={actual}
            numero={i + 1}
            total={preguntas.length}
            valor={respuestas[actual.id]}
            carroceria={vehiculo.carroceria}
            onResponder={(id, valor) => {
              setRespuestas((r) => ({ ...r, [id]: valor }));
              setAbierta(null);
            }}
          />
          {dadas}
        </div>
      ) : clave && conRemolqueAparte ? (
        <>
          <Callout tone="info" title={<span id={ID_FOCO} tabIndex={-1} className="outline-none">Con remolque aparte faltan dos preguntas</span>}>
            <p>La versión final pregunta los ejes y el tipo del remolque. Esta maqueta llega hasta aquí en ese camino.</p>
            <Button className="mt-3" onClick={() => setAbierta('remolque')}>
              Cambiar la respuesta
            </Button>
          </Callout>
          {dadas}
        </>
      ) : clave && perm ? (
        <Resultado
          clave={clave}
          vehiculo={vehiculo}
          respuestas={respuestas}
          perm={perm}
          catalogo={catalogo}
          dadas={dadas}
          onPeso={(cual, kg) => setVehiculo({ ...vehiculo, [cual]: kg })}
        />
      ) : null}
    </div>
  );
}

interface ResultadoProps {
  clave: string;
  vehiculo: Vehiculo;
  respuestas: Respuestas;
  perm: NonNullable<ReturnType<typeof permiso>>;
  catalogo: DatosAutotransporte;
  dadas: ReactNode;
  onPeso(cual: 'vacioKg' | 'cargaKg', kg: number): void;
}

function Resultado({ clave, vehiculo, respuestas, perm, catalogo, dadas, onPeso }: ResultadoProps) {
  const remolques = remolquesDeConfiguracion(clave) ?? 0;
  const redilas = remolques ? respuestas.caja === 'CTR024' : vehiculo.carroceria === 'redilas';
  return (
    <>
      <ClavePrincipal
        clave={clave}
        descripcion={catalogo.configAutotransporte.find((c) => c.clave === clave)?.descripcion ?? ''}
        carroceria={redilas ? 'redilas' : 'caja'}
        camioneta={vehiculo.base === 'ligera'}
        remolques={remolques}
      />
      <AvisoPermiso permiso={perm} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <DatosParaCapturar
          clave={clave}
          subTipo={respuestas.caja}
          remolques={remolques}
          permiso={perm}
          catalogo={catalogo}
          vacioKg={vehiculo.vacioKg}
          cargaKg={vehiculo.cargaKg}
          onPeso={onPeso}
        />
        <div className="space-y-6">
          {dadas}
          {remolques ? null : <AvisoCaja />}
          <ErroresComunes clave={clave} totalKg={vehiculo.vacioKg + vehiculo.cargaKg} />
        </div>
      </div>
      <Notas />
    </>
  );
}
