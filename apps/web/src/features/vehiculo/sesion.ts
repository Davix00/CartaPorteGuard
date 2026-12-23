import { useSyncExternalStore } from 'react';
import { CAMPOS_VACIOS, type Campos, type IdCampo } from './reglas/campos.ts';
import { leer, type Lectura } from './reglas/leer.ts';
import type { IdPregunta, Respuestas } from './reglas/preguntas.ts';

/**
 * Estado de la pestaña mientras la página está abierta: sobrevive a cambiar de pestaña y se pierde al
 * recargar. Placas, permiso, año y seguro viven solo aquí; no se guardan, no van en la dirección ni salen
 * del navegador.
 */
export interface Sesion {
  texto: string;
  lectura: Lectura | null;
  respuestas: Respuestas;
  /** Pregunta contestada que se volvió a abrir. */
  abierta: IdPregunta | null;
  campos: Campos;
}

const INICIAL: Sesion = { texto: '', lectura: null, respuestas: {}, abierta: null, campos: CAMPOS_VACIOS };
let sesion = INICIAL;
const oyentes = new Set<() => void>();

function poner(cambio: Partial<Sesion>) {
  sesion = { ...sesion, ...cambio };
  for (const fn of oyentes) fn();
}

export const acciones = {
  escribir: (texto: string) => poner({ texto }),
  /** Lee el texto y empieza de nuevo: otro vehículo tiene otras placas y otro seguro. */
  configurar: (texto: string) => poner({ ...INICIAL, texto, lectura: leer(texto) }),
  /** Camino guiado: se eligió un dibujo, sin escribir. */
  elegirTipo: (tipo: string) => poner({ ...INICIAL, lectura: leer(''), respuestas: { tipo } }),
  responder: (id: IdPregunta, valor: string) => poner({ respuestas: { ...sesion.respuestas, [id]: valor }, abierta: null }),
  abrir: (id: IdPregunta | null) => poner({ abierta: id }),
  capturar: (id: IdCampo, valor: string) => poner({ campos: { ...sesion.campos, [id]: valor } }),
  limpiar: () => poner(INICIAL),
};

const suscribir = (fn: () => void) => {
  oyentes.add(fn);
  return () => void oyentes.delete(fn);
};

export function useSesion(): Sesion {
  return useSyncExternalStore(suscribir, () => sesion);
}
