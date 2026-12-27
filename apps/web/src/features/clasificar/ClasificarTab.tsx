/**
 * Artículos, modo «Uno por uno»: escribe la descripción y obtén la clave
 * c_ClaveProdServCP, por qué se eligió y qué exige el XML de material peligroso.
 *
 * Clasifica mientras escribes (350 ms después de la última tecla, desde 3
 * letras) porque el motor corre local en el worker y responde al instante;
 * Enter o "Clasificar" fuerzan el resultado, muestran consejos completos si
 * no hay coincidencias y guardan la búsqueda en "recientes". Solo se guardan
 * búsquedas confirmadas (Enter, ejemplo, reciente, copiar o elegir clave) para
 * no llenar el historial de palabras a medias.
 */
import type { Candidato } from '@ccp/engine';
import { confianza, empatadas } from '@ccp/engine';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { aparecer, useToast } from '../../ui/index.ts';
import { useCatalogo, useEstadoConfirmaciones } from '../../worker/index.ts';
import { BotonConfirmaciones, PanelConfirmaciones, recortar } from '../confirmaciones/index.ts';
import { presentar } from '../confirmaciones/presentacion.ts';
import { Buscador } from './Buscador.tsx';
import { Desglose } from './Desglose.tsx';
import { contextoLectura, desglosar } from './desglose.ts';
import { ErrorClasificacion, EsperandoCatalogo, Inicio, SinResultados } from './Estados.tsx';
import { mismaBusqueda } from './historial.ts';
import { correccionesLegibles, legible, motivoSinResultados, resumenParaLector } from './lectura.ts';
import { MaterialPeligroso } from './MaterialPeligroso.tsx';
import { memoria, type MemoriaClasificar, type SeleccionPeligroso } from './memoria.ts';
import { OtrasClaves } from './OtrasClaves.tsx';
import { ResultadoPrincipal } from './ResultadoPrincipal.tsx';
import { ESPERA_VIVO_MS, ID_CAMPO, ID_TITULO_RESULTADO, MIN_LETRAS_VIVO } from './textos.ts';
import { useClasificacion, type Clasificacion } from './useClasificacion.ts';
import { useHistorial } from './useHistorial.ts';

type Eleccion = MemoriaClasificar['eleccion'];

/** Clave principal: la que eligió la persona para esa búsqueda (si sigue en la lista) o la sugerida. */
function principalDe(res: Clasificacion | null, eleccion: Eleccion): Candidato | undefined {
  if (!res) return undefined;
  const elegida = eleccion && mismaBusqueda(eleccion.texto, res.texto) ? res.r.list.find((c) => c.code === eleccion.clave) : undefined;
  return elegida ?? res.r.list[0];
}

const enfocar = (id: string) => document.getElementById(id)?.focus();

export function ClasificarTab() {
  const { api, carga, listo, reintentar } = useCatalogo();
  const { version: versionConfirmaciones } = useEstadoConfirmaciones();
  const [guardando, setGuardando] = useState(false);
  const { notify } = useToast();
  const reducirMovimiento = useReducedMotion();
  const [texto, setTexto] = useState(() => memoria.texto);
  const [eleccion, setEleccion] = useState<Eleccion>(() => memoria.eleccion);
  const [selPeligroso, setSelPeligroso] = useState<SeleccionPeligroso | null>(() => memoria.peligroso);
  const [desgloseAbierto, setDesgloseAbierto] = useState(() => memoria.desgloseAbierto);
  const { resultado, pendiente, error, clasificar, clasificarSiCambio, limpiar } = useClasificacion();
  const { historial, registrar, borrar } = useHistorial();
  const temporizador = useRef<number | undefined>(undefined);
  const primeraVez = useRef(true);

  // Recordar el estado al cambiar de pantalla (el shell desmonta esta).
  useEffect(() => {
    Object.assign(memoria, { texto, eleccion, peligroso: selPeligroso, desgloseAbierto } satisfies MemoriaClasificar);
  }, [texto, eleccion, selPeligroso, desgloseAbierto]);

  // Clasificar mientras escribe. Al montar (texto restaurado) va sin espera.
  useEffect(() => {
    const limpio = texto.trim();
    const espera = primeraVez.current ? 0 : ESPERA_VIVO_MS;
    primeraVez.current = false;
    temporizador.current = window.setTimeout(() => {
      if (!limpio) limpiar();
      else if (limpio.length >= MIN_LETRAS_VIVO) void clasificarSiCambio(limpio, 'vivo');
    }, espera);
    return () => window.clearTimeout(temporizador.current);
  }, [texto, clasificarSiCambio, limpiar]);

  // Si la búsqueda falló porque el catálogo no cargó, se repite sola cuando
  // por fin queda listo (p. ej. tras «Reintentar» en el aviso del shell).
  const listoAntes = useRef(listo);
  useEffect(() => {
    const recienListo = listo && !listoAntes.current;
    listoAntes.current = listo;
    if (!recienListo || !error) return;
    const t = window.setTimeout(() => void clasificar(error.texto, 'enviado'), 0);
    return () => window.clearTimeout(t);
  }, [listo, error, clasificar]);

  // Si cambian las confirmaciones (aquí, en el panel o en otra pestaña), se vuelve a clasificar lo que está escrito.
  const versionAntes = useRef(versionConfirmaciones);
  useEffect(() => {
    if (versionAntes.current === versionConfirmaciones) return;
    versionAntes.current = versionConfirmaciones;
    const limpio = texto.trim();
    if (!resultado || limpio.length < MIN_LETRAS_VIVO) return;
    const t = window.setTimeout(() => void clasificar(limpio, resultado.origen), 0);
    return () => window.clearTimeout(t);
  }, [versionConfirmaciones, resultado, texto, clasificar]);

  /** Guarda (o con `null` quita) la clave confirmada para una descripción. */
  const fijarConfirmacion = async (descripcion: string, clave: string | null, mensaje: string): Promise<boolean> => {
    setGuardando(true);
    try {
      const r = await api.confirmar([{ descripcion, clave }]);
      const rechazo = r.rechazados[0];
      if (rechazo) {
        notify({ message: `No se guardó: ${rechazo.motivo}.`, tone: 'error' });
        return false;
      }
      notify({ message: mensaje, tone: 'ok', duration: 3600 });
      return true;
    } catch {
      notify({ message: 'No se pudo guardar la confirmación. Inténtalo de nuevo.', tone: 'error' });
      return false;
    } finally {
      setGuardando(false);
    }
  };

  const confirmarClave = (c: Candidato) => {
    if (!resultado) return;
    guardarEnHistorial(resultado, c);
    void fijarConfirmacion(resultado.texto, c.code, `Confirmaste ${c.code} para «${recortar(resultado.texto, 40)}». La próxima vez irá primero.`);
  };

  const quitarConfirmacion = (descripcion: string, clave: string) => {
    setEleccion(null);
    void fijarConfirmacion(descripcion, null, `Quitaste la confirmación de ${clave} para «${recortar(descripcion, 40)}».`);
  };

  const guardarEnHistorial = (res: Clasificacion | null, c: Candidato | undefined) => {
    if (res && c) registrar({ texto: res.texto, clave: c.code, descripcion: c.desc, compat: c.score });
  };

  /** Clasifica ya (sin esperar) y guarda en recientes si hubo resultado. */
  const clasificarAhora = (t: string, nuevaEleccion: Eleccion) => {
    window.clearTimeout(temporizador.current);
    setEleccion(nuevaEleccion);
    void clasificar(t, 'enviado').then((res) => guardarEnHistorial(res, principalDe(res, nuevaEleccion)));
  };

  const enviar = () => {
    if (!texto.trim()) {
      enfocar(ID_CAMPO);
      return;
    }
    clasificarAhora(texto, eleccion);
  };

  const elegirTexto = (t: string, clave?: string) => {
    setTexto(t);
    clasificarAhora(t, clave ? { texto: t, clave } : null);
  };

  const limpiarTodo = () => {
    window.clearTimeout(temporizador.current);
    setTexto('');
    setEleccion(null);
    limpiar();
    enfocar(ID_CAMPO);
  };

  const borrarHistorial = () => {
    borrar();
    notify({ message: 'Búsquedas recientes borradas', tone: 'info' });
    enfocar(ID_CAMPO);
  };

  const reintentarTodo = () => {
    if (carga.estado === 'error') reintentar();
    else if (texto.trim()) clasificarAhora(texto, eleccion);
  };

  /* ---------- Derivados del resultado ---------- */

  const r = resultado?.r;
  const sugerida = r?.list[0];
  const principal = principalDe(resultado, eleccion);
  const otras = r && principal ? r.list.filter((c) => c.code !== principal.code) : [];
  const peligroso: SeleccionPeligroso | null = principal
    ? selPeligroso?.clave === principal.code
      ? selPeligroso
      : { clave: principal.code, peligroso: principal.mp === '1' ? 'si' : 'no', material: null, embalaje: null }
    : null;

  const elegirAlternativa = (clave: string) => {
    if (!resultado) return;
    setEleccion({ texto: resultado.texto, clave });
    guardarEnHistorial(resultado, resultado.r.list.find((c) => c.code === clave));
    // «Usar esta» también la confirma: la próxima vez esta descripción la tendrá primero.
    void fijarConfirmacion(resultado.texto, clave, `Usaste ${clave} y quedó confirmada para «${recortar(resultado.texto, 40)}».`);
    // Llevar la vista y el foco al resultado principal, que ahora es la clave elegida.
    window.requestAnimationFrame(() => {
      const titulo = document.getElementById(ID_TITULO_RESULTADO);
      titulo?.focus({ preventScroll: true });
      titulo?.closest('section')?.scrollIntoView({ block: 'start', behavior: reducirMovimiento ? 'auto' : 'smooth' });
    });
  };

  /* ---------- Qué se muestra ---------- */

  let vista: { clave: string; nodo: ReactNode };
  let anuncio = '';
  const enEspera = carga.estado === 'cargando' ? (pendiente?.texto ?? error?.texto) : undefined;
  if (enEspera) {
    // Búsqueda pendiente (o que falló antes de un «Reintentar») mientras el catálogo carga.
    vista = { clave: 'esperando', nodo: <EsperandoCatalogo texto={enEspera} /> };
    anuncio = 'Esperando el catálogo del SAT.';
  } else if (error) {
    const sinCatalogo = carga.estado === 'error';
    vista = {
      clave: 'error',
      nodo: <ErrorClasificacion sinCatalogo={sinCatalogo} texto={error.texto} mensaje={error.mensaje} onReintentar={reintentarTodo} />,
    };
    anuncio = sinCatalogo ? 'Sin el catálogo del SAT no puedo clasificar.' : 'No se pudo clasificar.';
  } else if (resultado && r && principal && sugerida && peligroso) {
    const leer = (raices: readonly string[]) => legible(raices, resultado.texto, r.fixes);
    const ctx = contextoLectura(r, leer);
    const conf = confianza(principal.score);
    const deTi = presentar(principal.confirmacion);
    const prefijo = deTi?.clase === 'identica' ? 'Clave confirmada por ti. ' : deTi ? 'Clave parecida a una que confirmaste. ' : '';
    const empate = principal === sugerida && deTi?.clase !== 'identica' ? empatadas(r.list).length : 0;
    anuncio = prefijo + resumenParaLector(principal, conf.nivel, otras.length) + (empate ? ` ${empate + 1} claves empatadas: elige tú.` : '');
    vista = {
      clave: 'resultado',
      nodo: (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-6">
            <ResultadoPrincipal
              texto={resultado.texto}
              candidato={principal}
              sugerida={sugerida}
              empatadas={empatadas(r.list)}
              pieza={ctx.pieza}
              diccionario={r.dict}
              correcciones={correccionesLegibles(r, resultado.texto)}
              confirmadaIgnorada={r.confirmadaIgnorada}
              guardando={guardando}
              onVolverSugerida={() => setEleccion(null)}
              onElegir={elegirAlternativa}
              onCopiar={() => guardarEnHistorial(resultado, principal)}
              onConfirmar={() => confirmarClave(principal)}
              onQuitarConfirmacion={quitarConfirmacion}
            />
            <MaterialPeligroso clave={principal.code} mp={principal.mp} seleccion={peligroso} onCambiar={setSelPeligroso} tokens={r.tokens} />
            <Desglose
              desglose={desglosar(principal, ctx)}
              codigo={principal.code}
              abierto={desgloseAbierto}
              onAlternar={() => setDesgloseAbierto((a) => !a)}
            />
          </div>
          <OtrasClaves claves={otras} sugerida={sugerida.code} onElegir={elegirAlternativa} onCopiar={(c) => guardarEnHistorial(resultado, c)} />
        </div>
      ),
    };
  } else if (resultado && r) {
    const compacto = resultado.origen === 'vivo';
    vista = {
      clave: compacto ? 'sin-resultados-vivo' : 'sin-resultados',
      nodo: <SinResultados texto={resultado.texto} motivo={motivoSinResultados(r)} compacto={compacto} onProbar={(t) => elegirTexto(t)} />,
    };
    anuncio = `Sin coincidencias para ${resultado.texto}.`;
  } else if (carga.estado === 'error' && texto.trim()) {
    vista = { clave: 'error', nodo: <ErrorClasificacion sinCatalogo texto={texto.trim()} mensaje={carga.mensaje} onReintentar={reintentarTodo} /> };
  } else {
    vista = { clave: 'inicio', nodo: <Inicio /> };
  }

  return (
    <div className="space-y-6">
      <Buscador
        texto={texto}
        onTexto={setTexto}
        onEnviar={enviar}
        onElegirTexto={(t) => {
          const reciente = historial.find((h) => mismaBusqueda(h.texto, t));
          elegirTexto(t, reciente?.clave);
        }}
        onLimpiar={limpiarTodo}
        ocupado={pendiente?.origen === 'enviado' && listo}
        historial={historial}
        onBorrarHistorial={borrarHistorial}
        acciones={<BotonConfirmaciones />}
      />

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {anuncio}
      </p>

      <div aria-busy={pendiente ? true : undefined}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={vista.clave} variants={aparecer} initial="oculto" animate="visible" exit="salida">
            {vista.nodo}
          </motion.div>
        </AnimatePresence>
      </div>

      <PanelConfirmaciones />
    </div>
  );
}
