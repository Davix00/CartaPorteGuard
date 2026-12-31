/** La sesión única del reporte, compartida por la sección, el diálogo y los botones que lo abren. */
import { useSyncExternalStore } from 'react';
import { ENTREGA } from './entrega.ts';
import type { Datos } from './reporte.ts';
import { SesionReporte } from './sesion.ts';

export const versiones = () => {
  const { catalogo: c, version } = __DATOS__;
  return { herramienta: __VERSION__, catalogos: `c_ClaveProdServCP v${c.version} rev. ${c.revision} (${c.publicacion}), datos ${version}` };
};

export const sesionReporte = new SesionReporte(ENTREGA, versiones);

export const abrirReporte = (inicial: Partial<Datos>) => sesionReporte.abrir(inicial);

export const useReporte = () => useSyncExternalStore(sesionReporte.suscribir, sesionReporte.obtener, sesionReporte.obtener);
