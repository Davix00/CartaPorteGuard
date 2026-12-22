/**
 * Lectura literal: el texto completo, palabra por palabra, para reconocer una
 * descripción del catálogo escrita tal cual y distinguir claves hermanas.
 *
 * `toks` (normalize.ts) descarta a propósito números, colores, medidas y
 * palabras como «con», «sin», «no» o «acero». Eso ayuda con el ruido, pero deja
 * iguales a «clase a» y «clase e» o a «con aditivos» y «sin aditivos». Aquí se
 * conservan todas y solo se quitan artículos y enlaces.
 */
import { ABBR, fold, stem } from './normalize.ts';

/** Enlaces que no cambian qué es el artículo. «con», «sin», «no» y las letras sueltas («clase a») sí cuentan. */
const ENLACES: ReadonlySet<string> = new Set('de del la el los las en al para por un una y o u ó'.split(' '));

/** Después de estas palabras viene un complemento, no el artículo: «silla DE madera», «jabón PARA ropa». */
const COMPLEMENTO: ReadonlySet<string> = new Set('de del para con sin en por p'.split(' '));

const ADJETIVO = /(?:ad|id|ic|iv|os|an|in|on|az|il)[ao]$/;
const ADJETIVOS_CORTOS: ReadonlySet<string> = new Set('seca viva roja negra blanca amarilla fresca nueva larga corta gruesa lisa plana hueca'.split(' '));

/**
 * Une masculino y femenino de los adjetivos («congelada» = «congelado»). No toca
 * sustantivos: «manga» y «mango» son cosas distintas.
 */
export function neutro(t: string): string {
  if (!t.endsWith('a')) return t;
  if (ADJETIVOS_CORTOS.has(t) || (t.length >= 6 && ADJETIVO.test(t))) return `${t.slice(0, -1)}o`;
  return t;
}

/** Solo letras y números sin acentos, separados por un espacio: para saber si dos textos son iguales. */
export function plano(s: unknown): string {
  return fold(s)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export interface Literal {
  /** Raíces de todas las palabras salvo enlaces. */
  t: string[];
  /** `true` si la palabra va tras «de», «para», «con»…: complemento, no el artículo. */
  comp: boolean[];
  /** Las mismas palabras de `t` con su género. */
  crudas: string[];
}

export function literal(textoPlano: string): Literal {
  const t: string[] = [];
  const comp: boolean[] = [];
  const crudas: string[] = [];
  let previa = '';
  for (const w of textoPlano.split(' ')) {
    if (w && !ENLACES.has(w)) {
      const c = stem(ABBR.get(w) ?? w);
      crudas.push(c);
      t.push(neutro(c));
      comp.push(COMPLEMENTO.has(previa));
    }
    previa = w;
  }
  return { t, crudas, comp };
}

/**
 * Sustantivos principales de una descripción del catálogo: la primera palabra y
 * las que la acompañan antes del primer complemento («Vestidos, faldas o saris
 * para mujer» → vestido, falda, saris). `util` dice si una palabra cuenta.
 */
export function nombresPrincipales(textoPlano: string, util: (raiz: string) => boolean): string[] {
  const out: string[] = [];
  let tras = true;
  for (const w of textoPlano.split(' ')) {
    if (COMPLEMENTO.has(w) && out.length) break;
    if (w === 'o' || w === 'y' || w === 'u') {
      tras = true;
      continue;
    }
    const r = stem(ABBR.get(w) ?? w);
    if (!tras || w.length < 2 || /\d/.test(w) || !util(r)) continue;
    out.push(neutro(r));
    tras = false;
  }
  return out;
}
