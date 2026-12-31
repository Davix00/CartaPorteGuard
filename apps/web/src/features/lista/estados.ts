/** Estados del semáforo de «Lista completa»: texto, tono y orden. */

export type Estado = 'incorrecta' | 'inexistente' | 'peligroso' | 'dudosa' | 'general' | 'sin-clave' | 'servicio' | 'correcta' | 'confirmada';

export type TonoEstado = 'ok' | 'advertencia' | 'error' | 'info' | 'neutral';

export interface InfoEstado {
  /** Etiqueta de la fila y del filtro. */
  etiqueta: string;
  /** Plural corto para el resumen. */
  plural: string;
  /** Qué significa, en una línea. */
  ayuda: string;
  /** Para conteos en una frase: [singular, plural] ("2 con clave incorrecta"). */
  frase: readonly [string, string];
  tono: TonoEstado;
}

export const ESTADOS: Record<Estado, InfoEstado> = {
  incorrecta: { etiqueta: 'Clave incorrecta', plural: 'Incorrectas', ayuda: 'Hay una clave claramente mejor', tono: 'error', frase: ['con clave incorrecta', 'con clave incorrecta'] },
  inexistente: { etiqueta: 'Clave inexistente', plural: 'No existen', ayuda: 'La clave no está en el catálogo del SAT', tono: 'error', frase: ['con clave inexistente', 'con clave inexistente'] },
  peligroso: {
    etiqueta: 'Falta material peligroso',
    plural: 'Material peligroso',
    ayuda: 'Falta la clave ONU o el embalaje, o no corresponden',
    tono: 'error',
    frase: ['con material peligroso por corregir', 'con material peligroso por corregir'],
  },
  dudosa: { etiqueta: 'Clave dudosa', plural: 'Dudosas', ayuda: 'Compatibilidad baja o sin sugerencia clara', tono: 'advertencia', frase: ['dudosa', 'dudosas'] },
  general: {
    etiqueta: 'Descripción muy general',
    plural: 'Muy generales',
    ayuda: 'No alcanza para saber qué es: escríbela mejor',
    tono: 'advertencia',
    frase: ['con descripción muy general', 'con descripción muy general'],
  },
  'sin-clave': { etiqueta: 'Sin clave', plural: 'Sin clave', ayuda: 'No trae clave: elige una sugerida', tono: 'info', frase: ['sin clave', 'sin clave'] },
  servicio: { etiqueta: 'Servicio', plural: 'Servicios', ayuda: 'No se transporta; no lleva Carta Porte', tono: 'neutral', frase: ['servicio', 'servicios'] },
  correcta: { etiqueta: 'Clave correcta', plural: 'Correctas', ayuda: 'Coincide con la sugerida o es compatible', tono: 'ok', frase: ['correcta', 'correctas'] },
  confirmada: {
    etiqueta: 'Confirmada por ti',
    plural: 'Confirmadas por ti',
    ayuda: 'Es la clave que confirmaste para esa descripción',
    tono: 'ok',
    frase: ['confirmada por ti', 'confirmadas por ti'],
  },
};

/** Orden de gravedad (resumen, filtros y descarga). */
export const ORDEN_ESTADOS: readonly Estado[] = ['incorrecta', 'inexistente', 'peligroso', 'dudosa', 'general', 'sin-clave', 'servicio', 'correcta', 'confirmada'];

/** Estados que piden corregir algo. */
export const POR_CORREGIR: ReadonlySet<Estado> = new Set(['incorrecta', 'inexistente', 'peligroso']);

/** "2 dudosas", "1 con clave incorrecta". */
export const contarEnFrase = (e: Estado, n: number): string => `${n.toLocaleString('es-MX')} ${ESTADOS[e].frase[n === 1 ? 0 : 1]}`;

/** "del texto pegado" o "de «archivo.xlsx»". */
export const deOrigen = (origen: { tipo: string; nombre: string } | null): string =>
  origen?.tipo === 'pegado' ? 'del texto pegado' : `de «${origen?.nombre ?? ''}»`;
