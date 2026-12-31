/**
 * Lo que la pestaña recuerda mientras la página siga abierta. El shell
 * desmonta la pestaña al cambiar a otra; al volver, se restaura la última
 * búsqueda (se vuelve a clasificar al instante) y la clave elegida.
 * No usa almacenamiento: se pierde al recargar (el historial sí persiste).
 */
import type { RespuestaPeligroso } from './atributos.ts';
import type { Oferta } from '../aportar/index.ts';
import type { MaterialPeligroso } from '../../worker/index.ts';
import type { Embalaje } from './peligrosos.ts';

/** Datos de material peligroso elegidos para una clave. */
export interface SeleccionPeligroso {
  /** Clave c_ClaveProdServCP a la que corresponden (si cambia la clave, se empieza de cero). */
  clave: string;
  peligroso: RespuestaPeligroso;
  material: MaterialPeligroso | null;
  embalaje: Embalaje | null;
}

export interface MemoriaClasificar {
  texto: string;
  /** Clave que la persona eligió en lugar de la sugerida, para esa búsqueda. */
  eleccion: { texto: string; clave: string } | null;
  peligroso: SeleccionPeligroso | null;
  desgloseAbierto: boolean;
  /** Clave recién confirmada que la herramienta no supo dar: se invita a compartirla. */
  oferta: Oferta | null;
}

export const memoria: MemoriaClasificar = { texto: '', eleccion: null, peligroso: null, desgloseAbierto: false, oferta: null };
