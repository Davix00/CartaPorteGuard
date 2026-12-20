/** Ayudas para elegir CveMaterialPeligroso (c_MaterialPeligroso) y Embalaje (c_TipoEmbalaje). */
import { fold } from '@ccp/engine';
import type { MaterialPeligroso } from '../../worker/protocol.ts';

export interface Embalaje {
  clave: string;
  descripcion: string;
}

/** Filtra c_TipoEmbalaje por clave o descripción, sin acentos ni mayúsculas. Sin texto devuelve todo. */
export function filtrarEmbalajes(lista: readonly (readonly [string, string])[], texto: string): Embalaje[] {
  const f = fold(texto).trim();
  const out: Embalaje[] = [];
  for (const [clave, descripcion] of lista) {
    if (!f || fold(clave).includes(f) || fold(descripcion).includes(f)) out.push({ clave, descripcion });
  }
  return out;
}

/** Clase 1.x = explosivos: casi nunca corresponde a una refacción. */
export const esExplosivo = (clase: string): boolean => /^1(\.|$)/.test(clase.trim());

/**
 * Términos para sugerir materiales sin que la persona escriba nada: primero las
 * claves ONU que el motor sugiere para la clave (p. ej. 1202 para diésel) y
 * luego palabras del artículo (p. ej. "aerosol" en "PINTURA EN AEROSOL"). Solo
 * palabras de 4+ letras, sin repetir, máximo 3 términos.
 */
export function terminosParaSugerir(tokens: readonly string[], onu: readonly string[] = []): string[] {
  return [...new Set([...onu, ...tokens.filter((t) => t.length >= 4)])].slice(0, 3);
}

/** Une resultados de varias búsquedas sin repetir claves, hasta `limite`. */
export function unirSinRepetir(listas: readonly (readonly MaterialPeligroso[])[], limite: number): MaterialPeligroso[] {
  const vistos = new Set<string>();
  const out: MaterialPeligroso[] = [];
  for (const lista of listas)
    for (const m of lista) {
      if (vistos.has(m.clave)) continue;
      vistos.add(m.clave);
      out.push(m);
      if (out.length >= limite) return out;
    }
  return out;
}
