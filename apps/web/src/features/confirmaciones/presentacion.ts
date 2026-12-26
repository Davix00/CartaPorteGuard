/**
 * Cómo se presenta la confirmación que influyó en una clave. Regla única para
 * «Uno por uno» y «Lista completa»:
 *
 * - «Confirmada por ti» solo para la **misma descripción**: idéntica después de
 *   ignorar mayúsculas, acentos y espacios (`por: 'texto'` en el motor).
 * - Si el motor la lee como la misma pieza pero el texto es otro (p. ej.
 *   DELANTERO por TRASERO, que no son palabras útiles para el motor), su clave
 *   va primero, pero se presenta como **parecida**: no es lo que confirmaste.
 * - Las parecidas por palabras en común se presentan igual, con su porcentaje.
 */
import type { ConfirmacionCandidato, ConfirmacionExacta } from '@ccp/engine';

export type Presentacion =
  /** La misma descripción: «Confirmada por ti». */
  | { clase: 'identica'; descripcion: string }
  /** Otra descripción que se lee como la misma pieza: su clave va primero. */
  | { clase: 'misma-pieza'; descripcion: string }
  /** Otra descripción con palabras en común: su clave sube. */
  | { clase: 'parecida'; descripcion: string; similitud: number; proporcion: number };

export const ETIQUETA_IDENTICA = 'Confirmada por ti';
export const ETIQUETA_PARECIDA = 'Parecida a una que confirmaste';

/** ¿Es la confirmación de esta misma descripción? */
export function esIdentica<T extends Pick<ConfirmacionExacta, 'por'>>(c: T | undefined | null): c is T & { por: 'texto' } {
  return c?.por === 'texto';
}

export function presentar(c: ConfirmacionCandidato | undefined): Presentacion | null {
  if (!c) return null;
  if (c.tipo === 'parecida') return { clase: 'parecida', descripcion: c.descripcion, similitud: c.similitud, proporcion: c.proporcion };
  return { clase: c.por === 'texto' ? 'identica' : 'misma-pieza', descripcion: c.descripcion };
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Una línea, verdadera, para explicar por qué la clave está ahí. */
export function lineaConfirmacion(p: Presentacion): string {
  if (p.clase === 'identica') return 'La confirmaste para esta misma descripción.';
  if (p.clase === 'misma-pieza') return `${ETIQUETA_PARECIDA}: «${p.descripcion}». No es la misma descripción, pero se lee como la misma pieza, así que su clave va primero.`;
  return `${ETIQUETA_PARECIDA}: «${p.descripcion}» (${pct(p.similitud)} de palabras en común), por eso sube.`;
}
