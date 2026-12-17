/**
 * Cómo se leyó el artículo, en palabras de la persona.
 *
 * El motor trabaja con raíces sin acentos ("bolsa aire", "cabl"); aquí se
 * buscan de vuelta en el texto original para mostrar «bolsa de aire» o
 * «cable» en lugar de la raíz interna.
 */
import { ABBR, fold, stem, type Candidato, type Resultado } from '@ccp/engine';

interface Palabra {
  /** Palabra tal cual (con acentos), en minúsculas. */
  original: string;
  /** Raíz que le daría el motor (`toks`), o `null` si el motor la ignora. */
  raiz: string | null;
  /** Abreviatura expandida (p. ej. "amort" → "amortiguador"), si aplica. */
  expandida: string | null;
}

const minus = (s: string) => s.toLocaleLowerCase('es-MX');

function palabras(texto: string): Palabra[] {
  return texto
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => {
      const f = fold(w);
      if (f.length < 2 || /\d/.test(f) || /[^a-z]/.test(f)) return { original: minus(w), raiz: null, expandida: null };
      const abbr = ABBR.get(f);
      return { original: minus(w), raiz: stem(abbr ?? f), expandida: abbr && abbr !== f ? abbr : null };
    });
}

/**
 * Raíces del motor → texto legible. Si las raíces aparecen juntas en el texto
 * (con a lo más 3 palabras de relleno entre ellas) se muestra ese tramo tal
 * cual: ["bolsa", "aire"] en "BOLSA DE AIRE 1R14" → "bolsa de aire".
 * `fixes` permite mostrar la palabra ya corregida.
 */
export function legible(raices: readonly string[], texto: string, fixes: readonly (readonly [string, string])[] = []): string {
  if (!raices.length) return '';
  const ps = palabras(texto);
  const corregida = new Map(fixes.map(([a, b]) => [b, a]));
  const indices: number[] = [];
  const sueltas = raices.map((r) => {
    const buscada = corregida.get(r) ?? r;
    const i = ps.findIndex((p, j) => p.raiz === buscada && !indices.includes(j));
    if (i < 0) return r;
    indices.push(i);
    const p = ps[i] as Palabra;
    if (corregida.has(r)) return r;
    return p.expandida ?? p.original;
  });
  const hayCorreccion = raices.some((r) => corregida.has(r));
  const hayAbreviatura = indices.some((i) => ps[i]?.expandida);
  if (indices.length === raices.length && !hayCorreccion && !hayAbreviatura) {
    const ini = Math.min(...indices);
    const fin = Math.max(...indices);
    if (fin - ini + 1 <= raices.length + 3) return ps.slice(ini, fin + 1).map((p) => p.original).join(' ');
  }
  return sueltas.join(' ');
}

/** Correcciones de ortografía con la palabra que escribió la persona: [«mortiguador», «amortiguador»]. */
export function correccionesLegibles(r: Pick<Resultado, 'fixes'>, texto: string): [escrita: string, corregida: string][] {
  const ps = palabras(texto);
  return r.fixes.map(([a, b]) => [ps.find((p) => p.raiz === a)?.original ?? a, b]);
}

/** Palabras de la descripción que no son la pieza principal (para explicar "Otros términos"). */
export function otrosTerminos(r: Pick<Resultado, 'tokens' | 'head'>): string[] {
  return r.tokens.filter((t) => !r.head.includes(t));
}

/**
 * Por qué no hubo resultados:
 * - `sin-palabras`: todo lo escrito se ignora (marcas, números de parte, medidas, relleno).
 * - `sin-coincidencias`: hay palabras, pero ninguna clave del catálogo las contiene.
 */
export function motivoSinResultados(r: Pick<Resultado, 'tokens'>): 'sin-palabras' | 'sin-coincidencias' {
  return r.tokens.length ? 'sin-coincidencias' : 'sin-palabras';
}

/** Frase para lectores de pantalla (región aria-live) con lo esencial del resultado. */
export function resumenParaLector(c: Pick<Candidato, 'code' | 'desc' | 'score'>, nivel: string, otras: number): string {
  const extra = otras > 0 ? ` Hay ${otras} ${otras === 1 ? 'clave posible más' : 'claves posibles más'}.` : '';
  return `Clave sugerida ${c.code.split('').join(' ')}: ${c.desc}. Compatibilidad ${c.score} %, confianza ${minus(nivel)}.${extra}`;
}
