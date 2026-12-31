/** La sesión única del aporte, compartida por el diálogo y las invitaciones que lo abren. */
import { useSyncExternalStore } from 'react';
import { ENTREGA } from '../reportar/entrega.ts';
import { versiones } from '../reportar/panel.ts';
import { Decididas } from './decididas.ts';
import { SesionAporte } from './sesion.ts';

const almacen = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const sesionAporte = new SesionAporte(ENTREGA, versiones, new Decididas(almacen));

export const useAporte = () => useSyncExternalStore(sesionAporte.suscribir, sesionAporte.obtener, sesionAporte.obtener);
