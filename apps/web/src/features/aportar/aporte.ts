/**
 * Un aporte: la clave que la persona encontró para un artículo que la herramienta no resolvió bien.
 * Cuándo se ofrece, qué se exige y el texto que se arma. Sin React ni DOM.
 */
import { confianza, type Resultado } from '@ccp/engine';
import { esIdentica } from '../confirmaciones/presentacion.ts';
import { DATO_QUITADO } from '../reportar/personales.ts';
import type { Versiones } from '../reportar/reporte.ts';

/** Por qué hacía falta. Es el texto que llega: no lo cambies sin cambiar api/reportar.ts. */
export const MOTIVOS = { 'no-reconocido': 'no reconocido', 'muy-general': 'muy general', aproximada: 'aproximada', dudosa: 'dudosa' } as const;
export type Motivo = keyof typeof MOTIVOS;

/** Con qué se abre el aporte. */
export interface Oferta {
  /** La descripción tal como se clasificó. */
  texto: string;
  /** La clave que eligió la persona ('' si la va a escribir). */
  clave: string;
  /** La que sugería el motor ('' si no sugería ninguna). */
  sugerida: string;
  motivo: Motivo;
}

/**
 * Lo que se puede aportar de un resultado, o `null` si la herramienta ya lo resolvía bien. Si la persona
 * eligió un uso («Dulces y chocolates») porque el texto era muy general, `r` es el resultado de antes.
 */
export function ofertaDe(texto: string, r: Resultado, clave: string): Oferta | null {
  if (esIdentica(r.confirmada)) return null;
  const primera = r.list[0];
  const motivo: Motivo | null = r.general
    ? r.general.nivel === 'nada'
      ? 'no-reconocido'
      : 'muy-general'
    : !primera
      ? 'no-reconocido'
      : r.aproximada
        ? 'aproximada'
        : confianza(primera.score).nivel === 'Baja'
          ? 'dudosa'
          : null;
  // Con una descripción demasiado general no se sugiere una clave: se ofrecen opciones.
  return motivo && { texto, clave, sugerida: r.general ? '' : (primera?.code ?? ''), motivo };
}

export const MAXIMO_DESCRIPCION = 300;

/** Una sola línea, sin caracteres invisibles: cada dato ocupa un renglón del correo. */
export const enLinea = (s: string): string =>
  s
    .normalize('NFC')
    .replace(/\p{Cf}/gu, '')
    .replace(/[\p{C}\p{Z}\s]+/gu, ' ')
    .trim();

/** Lo que se sabe de la clave escrita. */
export type EnCatalogo = { estado: 'sin-buscar' } | { estado: 'buscando' } | { estado: 'existe'; desc: string } | { estado: 'no-existe' } | { estado: 'fallo' };

export type Errores = { descripcion?: string; clave?: string };

/** Qué falta o está mal. `descripcion` y `clave` como están en los campos. */
export function validar(descripcion: string, clave: string, enCatalogo: EnCatalogo): Errores {
  const e: Errores = {};
  const d = enLinea(descripcion);
  const util = d.replaceAll(DATO_QUITADO, '').match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  if (!d) e.descripcion = 'Escribe la descripción del artículo.';
  else if (util < 3 || !/\p{L}/u.test(d.replaceAll(DATO_QUITADO, ''))) e.descripcion = 'Escribe qué artículo es, con palabras.';
  else if (d.length > MAXIMO_DESCRIPCION) e.descripcion = `Pasa de ${MAXIMO_DESCRIPCION} caracteres. Acórtala un poco.`;
  const c = clave.trim();
  if (!c) e.clave = 'Escribe la clave que le queda.';
  else if (!/^\d{8}$/.test(c)) e.clave = 'La clave lleva 8 dígitos.';
  else if (enCatalogo.estado === 'no-existe') e.clave = 'Esa clave no está en el catálogo del SAT para Carta Porte.';
  else if (enCatalogo.estado === 'fallo') e.clave = 'No pudimos comprobar la clave en el catálogo. Inténtalo de nuevo.';
  return e;
}

/** Primera línea de todos los aportes: por ella los reconocen la función y el script que los junta. */
export const ENCABEZADO = 'Aporte de clave: formato 1';

/** El texto del aporte: lo que se muestra es exactamente lo que se envía. Una línea por dato, siempre en este orden. */
export function componer(descripcion: string, clave: string, o: Pick<Oferta, 'sugerida' | 'motivo'>, v: Versiones): string {
  return [
    ENCABEZADO,
    `Descripción: ${enLinea(descripcion)}`,
    `Clave elegida: ${clave.trim()}`,
    `Clave que sugería: ${o.sugerida || 'ninguna'}`,
    `Motivo: ${MOTIVOS[o.motivo]}`,
    `Versión del motor: ${v.herramienta}`,
    `Versión de los catálogos: ${v.catalogos}`,
  ].join('\n');
}
