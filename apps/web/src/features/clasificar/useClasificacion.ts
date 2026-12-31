/**
 * Estado de la clasificación: pide al worker y descarta respuestas viejas
 * (si la persona sigue escribiendo, solo cuenta la última petición).
 */
import type { Resultado, UsoPosible } from '@ccp/engine';
import { useCallback, useRef, useState } from 'react';
import { useCatalogo } from '../../worker/index.ts';
import { mismaBusqueda } from './historial.ts';

/** Candidatas por búsqueda: la principal + 7 alternativas, como el original. */
export const LIMITE_CANDIDATAS = 8;

/** vivo: mientras escribe (debounce) · enviado: Enter, botón, ejemplo o búsqueda reciente. */
export type Origen = 'vivo' | 'enviado';

export interface Clasificacion {
  texto: string;
  origen: Origen;
  r: Resultado;
  /** Uso que eligió la persona cuando la descripción era demasiado general, y el resultado de antes. */
  uso?: { nombre: string; antes: Resultado };
}

interface Estado {
  resultado: Clasificacion | null;
  pendiente: { texto: string; origen: Origen } | null;
  error: { texto: string; mensaje: string } | null;
}

const VACIO: Estado = { resultado: null, pendiente: null, error: null };

export function useClasificacion() {
  const { api } = useCatalogo();
  const [estado, setEstado] = useState<Estado>(VACIO);
  const turno = useRef(0);
  const ultimoPedido = useRef('');

  const clasificar = useCallback(
    async (texto: string, origen: Origen): Promise<Clasificacion | null> => {
      const limpio = texto.replace(/\s+/g, ' ').trim();
      const id = ++turno.current;
      ultimoPedido.current = limpio;
      if (!limpio) {
        setEstado(VACIO);
        return null;
      }
      setEstado((e) => ({ ...e, pendiente: { texto: limpio, origen }, error: null }));
      try {
        const r = await api.classify(limpio, { limite: LIMITE_CANDIDATAS });
        if (id !== turno.current) return null;
        const resultado = { texto: limpio, origen, r };
        setEstado({ resultado, pendiente: null, error: null });
        return resultado;
      } catch (e) {
        if (id !== turno.current) return null;
        const mensaje = e instanceof Error ? e.message : 'Error desconocido';
        setEstado((s) => ({ resultado: s.resultado, pendiente: null, error: { texto: limpio, mensaje } }));
        return null;
      }
    },
    [api],
  );

  /** Igual que `clasificar`, pero no repite si es la misma búsqueda que la última pedida. */
  const clasificarSiCambio = useCallback(
    (texto: string, origen: Origen) => {
      if (mismaBusqueda(texto, ultimoPedido.current)) return Promise.resolve(null);
      return clasificar(texto, origen);
    },
    [clasificar],
  );

  /** Vuelve a clasificar el mismo texto, solo con las claves del uso elegido. */
  const elegirUso = useCallback(
    async (previo: Clasificacion, u: UsoPosible): Promise<void> => {
      const id = ++turno.current;
      try {
        const r = await api.classify(previo.texto, { limite: LIMITE_CANDIDATAS, forzar: u.claves.map((c) => c.code), uso: u.nombre });
        if (id === turno.current) setEstado({ resultado: { ...previo, r, uso: { nombre: u.nombre, antes: previo.r } }, pendiente: null, error: null });
      } catch (e) {
        if (id === turno.current) setEstado({ resultado: null, pendiente: null, error: { texto: previo.texto, mensaje: e instanceof Error ? e.message : 'Error desconocido' } });
      }
    },
    [api],
  );

  /** Regresa a los usos posibles. */
  const quitarUso = useCallback(() => {
    turno.current++;
    setEstado((e) => (e.resultado?.uso ? { resultado: { texto: e.resultado.texto, origen: e.resultado.origen, r: e.resultado.uso.antes }, pendiente: null, error: null } : e));
  }, []);

  const limpiar = useCallback(() => {
    turno.current++;
    ultimoPedido.current = '';
    setEstado(VACIO);
  }, []);

  return { ...estado, clasificar, clasificarSiCambio, elegirUso, quitarUso, limpiar };
}
