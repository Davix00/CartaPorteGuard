/** Sección «Vehículos»: del vehículo que escribe o elige la persona a los datos del nodo Autotransporte. */
import { remolquesDeConfiguracion, type DatosAutotransporte } from '@ccp/engine';
import { useEffect, useRef, useState } from 'react';
import { Button, Callout } from '../../ui/index.ts';
import { useCatalogo } from '../../worker/index.ts';
import { DatosParaCapturar } from './Datos.tsx';
import { Entrada } from './Entrada.tsx';
import { ID_FOCO, PreguntaActual, RespuestasDadas } from './Preguntas.tsx';
import { AvisoCaja, AvisoPermiso, ClavePrincipal, ErroresComunes, Notas, SinClave } from './Resultado.tsx';
import { clave as claveDe, esGrua, permiso as permisoDe, posibles, sinClave, subTipos } from './reglas/configurar.ts';
import { esAuto, numeracion, preguntasDe, valor, type Caso } from './reglas/preguntas.ts';
import { remolque } from './reglas/remolques.ts';
import { acciones, useSesion } from './sesion.ts';

/** Descripciones oficiales del catálogo; sin ellas la sección funciona igual. */
function useDescripciones(): DatosAutotransporte | null {
  const { api, listo } = useCatalogo();
  const [datos, setDatos] = useState<DatosAutotransporte | null>(null);
  useEffect(() => {
    if (!listo) return;
    let vivo = true;
    api.autotransporte().then(
      (d) => vivo && setDatos(d),
      () => {}, // solo faltarían las descripciones
    );
    return () => {
      vivo = false;
    };
  }, [api, listo]);
  return datos;
}

export function VehiculoTab() {
  const { texto, lectura, respuestas, abierta, campos } = useSesion();
  const catalogo = useDescripciones();
  const caso: Caso | null = lectura && { lectura, respuestas };

  const preguntas = caso ? preguntasDe(caso) : [];
  const buscada = preguntas.findIndex((p) => p.id === abierta);
  const i = buscada >= 0 ? buscada : preguntas.findIndex((p) => !p.valor);
  const actual = preguntas[i];

  // Al cambiar de paso el foco va a su título: el lector de pantalla lo anuncia y en celular queda a la vista.
  const paso = lectura ? `${lectura.texto}/${actual?.id ?? 'resultado'}` : '';
  const pasoAnterior = useRef(paso);
  useEffect(() => {
    if (paso === pasoAnterior.current) return;
    pasoAnterior.current = paso;
    if (paso) document.getElementById(ID_FOCO)?.focus();
  }, [paso]);

  const entrada = <Entrada texto={texto} elegido={caso !== null} />;
  if (!caso) {
    return (
      <div className="space-y-6">
        {entrada}
        <Notas />
      </div>
    );
  }

  const clave = claveDe(caso);
  const perm = permisoDe(caso);
  const dadas = caso.lectura.moto || caso.lectura.pasajeros ? null : <RespuestasDadas caso={caso} preguntas={preguntas} actual={actual?.id} posibles={actual ? posibles(caso) : []} />;
  const tipo = valor(caso, 'tipo');
  const auto = esAuto(caso);
  const forma = auto ? 'auto' : (respuestas.tipo === undefined && caso.lectura.modelo?.forma) || (/\bvanet/i.test(caso.lectura.texto) ? 'van' : 'chasis');

  let cuerpo;
  if (actual) {
    cuerpo = (
      <>
        {caso.lectura.conflicto?.id === actual.id || (preguntas.length === 1 && actual.id === 'tipo') ? <AvisoEntrada caso={caso} /> : null}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <PreguntaActual key={actual.id} pregunta={actual} lugar={numeracion(caso, preguntas, actual.id)} cajas={[caso.lectura.carroceria]} camioneta={tipo === 'camioneta'} auto={caso.lectura.auto} />
          {dadas}
        </div>
      </>
    );
  } else if (sinClave(caso)) {
    cuerpo = (
      <>
        <SinClave motivo={caso.lectura.moto ? 'moto' : caso.lectura.pasajeros ? 'pasajeros' : tipo !== 'grua' ? 'ejes' : valor(caso, 'grua') === 'industrial' ? 'industrial' : 'grua'} />
        {dadas}
      </>
    );
  } else if (clave && perm) {
    const tipos = subTipos(caso);
    // VL admite un remolque, pero la clave no dice si lo lleva.
    const remolques = remolquesDeConfiguracion(clave) ?? tipos.length;
    const unitario = tipo !== 'tracto' && tipo !== 'full';
    const deRemolques = tipos.map((t) => remolque(t)?.dibujo ?? 'caja');
    cuerpo = (
      <>
        <ClavePrincipal
          clave={clave}
          descripcion={catalogo?.configAutotransporte.find((c) => c.clave === clave)?.descripcion}
          cajas={unitario ? [caso.lectura.remolqueSeguro ? 'caja' : caso.lectura.carroceria, ...deRemolques] : deRemolques}
          forma={forma}
          camioneta={tipo === 'camioneta'}
          remolques={remolques}
        />
        <AvisoPermiso permiso={perm} />
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <DatosParaCapturar clave={clave} tipos={tipos} permiso={perm} catalogo={catalogo} campos={campos} />
          <div className="space-y-6">
            {dadas}
            {remolques || auto || esGrua(clave) ? null : <AvisoCaja />}
            <ErroresComunes clave={clave} remolques={remolques} sinPermiso={perm.frase !== null} auto={auto} />
          </div>
        </div>
        <Notas />
      </>
    );
  }

  return (
    <div className="space-y-6">
      {entrada}
      {cuerpo}
    </div>
  );
}

/** Por qué se pregunta el tipo de vehículo, si el texto no alcanzó. */
function AvisoEntrada({ caso: { lectura } }: { caso: Caso }) {
  if (lectura.conflicto) {
    return (
      <Callout tone="advertencia" title="Hay algo que no coincide">
        {lectura.conflicto.porque} No adivino cuál es: míralo en tu vehículo y contesta.
      </Callout>
    );
  }
  if (lectura.soloRemolque) {
    return (
      <Callout tone="info" title="Eso es el remolque, no el vehículo">
        «{lectura.texto}» describe lo que se jala o la caja. Ya lo anoté; falta decir qué lo mueve.
      </Callout>
    );
  }
  if (!lectura.texto || lectura.modelo) return null;
  return (
    <Callout tone="advertencia" title={lectura.marca ? `Reconozco la marca ${lectura.marca}, pero no el modelo` : `No reconozco «${lectura.texto}»`}>
      <p>No te doy una clave a ciegas. Elige abajo el que más se parece y la armamos con preguntas.</p>
      <Button size="sm" className="mt-2 min-h-11" onClick={acciones.limpiar}>
        Escribir otro
      </Button>
    </Callout>
  );
}
