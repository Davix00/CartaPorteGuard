/**
 * «Descripción demasiado general»: el texto no alcanza para saber qué es la
 * mercancía. Aquí están los tipos y la guía para escribirla; cuándo pasa lo
 * decide engine.ts con señales de la lectura, no con una lista de casos.
 */
import { familiaDe } from '../data/familias.ts';

/** Uno de los usos distintos de una palabra: «gomitas» es dulce, empaque o pieza de hule. */
export interface UsoPosible {
  /** Nombre de la familia; sirve también para pedirlo en `classify`. */
  nombre: string;
  /** Claves del catálogo de esa familia que salieron, la mejor primero. */
  claves: { code: string; desc: string }[];
}

export interface DescripcionGeneral {
  /**
   * - `conocido`: se sabe qué producto es, pero así escrito no alcanza (hay `ejemplo`).
   * - `parcial`: alguna palabra coincide con el catálogo (hay `usos`).
   * - `nada`: ninguna palabra dice qué es.
   */
  nivel: 'conocido' | 'parcial' | 'nada';
  /** Palabras del texto que sí dicen algo, como se escribieron. */
  entendidas: string[];
  /** Palabras que el catálogo no conoce. */
  desconocidas: string[];
  usos: UsoPosible[];
  /** Cómo escribir ese producto (solo `conocido`). */
  ejemplo?: string;
}

/** Lo que debe decir una descripción. */
export const GUIA_DESCRIPCION = 'qué es, de qué material, para qué sirve y dónde va';
/** Plantilla corta para llenar. */
export const PLANTILLA_DESCRIPCION = '[qué es] de [material] para [uso o lugar donde va]';
/** Siempre se presenta como ejemplo de otro producto. */
export const EJEMPLO_DE_OTRO = 'manguera de hule para aire de frenos';

/** Usos que se ofrecen como máximo. */
export const MAX_USOS = 4;
const CLAVES_POR_USO = 3;

/** Agrupa las candidatas por familia, en el orden en que salieron. */
export function usosDe(candidatas: readonly { code: string; desc: string }[]): UsoPosible[] {
  const usos = new Map<string, UsoPosible>();
  for (const { code, desc } of candidatas) {
    const nombre = familiaDe(code);
    if (!nombre) continue;
    const u = usos.get(nombre) ?? { nombre, claves: [] };
    if (u.claves.length < CLAVES_POR_USO) u.claves.push({ code, desc });
    usos.set(nombre, u);
  }
  return [...usos.values()].slice(0, MAX_USOS);
}

const lista = (ws: readonly string[]): string => ws.map((w) => `«${w}»`).join(', ').replace(/, (?=[^,]*$)/, ' y ');

/** Cómo escribirla mejor, en una frase. Si no se conoce el producto, el ejemplo es de otro y lo dice. */
export function consejoGeneral(g: DescripcionGeneral): string {
  return g.ejemplo ? `Escríbela así: «${g.ejemplo}».` : `Escribe ${GUIA_DESCRIPCION}. Ejemplo de otro producto: «${EJEMPLO_DE_OTRO}».`;
}

/** Qué se entendió y qué no, en una frase. */
export function fraseGeneral(g: DescripcionGeneral): string {
  const si = lista(g.entendidas);
  const no = lista(g.desconocidas);
  if (g.nivel === 'conocido') return 'Se reconoce el producto, pero así escrito no alcanza para elegir una clave.';
  if (!si && !no) return 'El texto no dice qué producto es.';
  if (!si) return `El catálogo del SAT no conoce ${no}.`;
  if (g.nivel === 'nada') return no ? `Se entiende ${si}, pero eso no dice qué producto es. El catálogo no conoce ${no}.` : `Se entiende ${si}, pero eso no dice qué producto es.`;
  return no ? `Se entiende ${si}, pero el catálogo no conoce ${no}.` : `Se entiende ${si}, pero puede ser varias cosas.`;
}
