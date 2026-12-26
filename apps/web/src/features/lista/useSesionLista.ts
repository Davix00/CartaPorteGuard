import { useSyncExternalStore } from 'react';
import { SesionLista, type EstadoSesion } from './sesion.ts';

/** Sesión única de la pestaña (vive mientras la página esté abierta). */
export const sesionLista = new SesionLista();

/** Estado de la sesión de «Lista completa» para los componentes. */
export function useSesionLista(): EstadoSesion {
  return useSyncExternalStore(sesionLista.suscribir, sesionLista.obtener);
}
