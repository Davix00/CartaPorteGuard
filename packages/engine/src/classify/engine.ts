/**
 * Motor de clasificación c_ClaveProdServCP (Carta Porte 3.1).
 *
 * Port fiel de `engine.js` del clasificador original. Puntaje 0–99:
 *   H pieza principal (40) + T otros términos (20) + C cobertura (10)
 *   + X giro de autotransporte (10) + D diccionario experto (25) − P penalizaciones.
 *
 * Diferencias deliberadas con el original:
 * - No existe el componente S del original (señal alimentada con datos de una
 *   empresa): el puntaje no lo incluye; en el original valía 0 sin esos datos.
 * - Las búsquedas por palabra usan Map/Set, nunca objetos literales, para que
 *   una palabra como "constructor" no choque con Object.prototype.
 */
import type { EntradaDiccionario, FilaCatalogo } from '../types.ts';
import { CTX, fold, stem, toks } from './normalize.ts';
import { KNOWN, lev } from './spelling.ts';

/** Componentes del puntaje de una clave candidata. */
export interface Componentes {
  /** Pieza principal (0–40). */
  H: number;
  /** Otros términos ponderados por IDF (0–20, redondeado). */
  T: number;
  /** Cobertura de la descripción SAT (0–10, redondeado). */
  C: number;
  /** Giro: autotransporte (10), familias afines (6) u otras (0). */
  X: number;
  /** Diccionario experto: 25 / 18 / 13 / 9 según el orden de la regla. */
  D: number;
  /** Penalizaciones (≤ 0). */
  P: number;
}

/** Una clave candidata con su compatibilidad. */
export interface Candidato {
  /** Clave c_ClaveProdServCP (8 dígitos). */
  code: string;
  /** Descripción del catálogo. */
  desc: string;
  /** Palabras similares del catálogo. */
  sim: string;
  /** Material peligroso: "0", "0,1" o "1". */
  mp: string;
  /** Compatibilidad 1–99. */
  score: number;
  parts: Componentes;
  /** Motivos de penalización legibles. */
  why: string[];
}

/** Resultado de clasificar una descripción. */
export interface Resultado {
  /** Tokens leídos (ya corregidos). */
  tokens: string[];
  /** Pieza principal: frase del diccionario o primera palabra. */
  head: string[];
  /** `true` si alguna entrada del diccionario reconoció la pieza. */
  dict: boolean;
  /** Candidatas ordenadas por compatibilidad (desc) y clave (asc). */
  list: Candidato[];
  /** Correcciones de ortografía aplicadas: [original, corregida]. */
  fixes: [string, string][];
}

/** Entrada del catálogo tal cual (sin índices internos). */
export interface Clave {
  code: string;
  desc: string;
  sim: string;
  mp: string;
}

interface Fila extends Clave {
  /** Posición en el catálogo. */
  i: number;
  /** Tokens de la descripción. */
  d: Set<string>;
  /** Tokens de las palabras similares. */
  s: Set<string>;
  /** Unión de `d` y `s`. */
  all: Set<string>;
}

interface EntradaCompilada {
  kk: string[][];
  rr: [RegExp, string][];
  nn: RegExp | null;
  d: string[];
  x: string[];
  eq: boolean;
}

interface Coincidencia {
  key: string[];
  codes: string[];
  excl: Set<string>;
  eq: Set<string> | null;
}

const FAMILIAS_AFINES = [
  '2610', '2611', '3116', '3117', '3141', '3118', '4014', '4015', '4016', '2410',
  '2411', '1512', '3911', '3910', '4111', '4616', '4617', '4618', '4619',
];
const FAMILIAS_AJENAS = /^(10|11|50|51|85|86|90|93|94|95)/;
const PESO_DICCIONARIO = [25, 18, 13];

function hit(set: Set<string>, t: string): number {
  if (set.has(t)) return 1;
  if (t.length >= 5) for (const x of set) if (x.length >= 5 && (x.startsWith(t) || t.startsWith(x))) return 0.7;
  return 0;
}

function aLista(force: string | readonly string[] | undefined): string[] {
  return force ? ([] as string[]).concat(force) : [];
}

export class Clasificador {
  readonly #rows: Fila[];
  readonly #byCode = new Map<string, Fila>();
  readonly #idx = new Map<string, number[]>();
  readonly #keys: string[];
  readonly #dict: EntradaCompilada[];
  readonly #dictStems: Set<string>;
  readonly #vocab: string[];
  readonly #N: number;

  constructor(rows: readonly FilaCatalogo[], dict: readonly EntradaDiccionario[]) {
    this.#rows = rows.map((r, i) => {
      const d = new Set(toks(r[1], true));
      const s = new Set(toks(r[2], true));
      return { code: r[0], desc: r[1], sim: r[2], mp: r[3], i, d, s, all: new Set([...d, ...s]) };
    });
    this.#N = this.#rows.length;
    for (const r of this.#rows) {
      this.#byCode.set(r.code, r);
      for (const t of r.all) {
        let a = this.#idx.get(t);
        if (!a) this.#idx.set(t, (a = []));
        a.push(r.i);
      }
    }
    this.#keys = [...this.#idx.keys()].sort();
    this.#dict = dict.map((e) => ({
      kk: e.k.map((k) => toks(k)),
      rr: (e.r ?? []).map(([re, c]): [RegExp, string] => [new RegExp(re), c]),
      nn: e.n ? new RegExp(e.n) : null,
      d: e.d ?? [],
      x: e.x ?? [],
      eq: !!e.eq,
    }));
    this.#dictStems = new Set(this.#dict.flatMap((e) => e.kk.flat()));
    for (const e of dict) for (const [re] of e.r ?? []) for (const w of re.split('|')) if (/^[a-z]{4,}$/.test(w)) this.#dictStems.add(stem(w));
    this.#vocab = [...new Set([...this.#keys.filter((k) => k.length >= 3), ...this.#dictStems])];
  }

  /** Número de claves vigentes cargadas. */
  get size(): number {
    return this.#N;
  }

  /** Número de entradas del diccionario experto. */
  get dictSize(): number {
    return this.#dict.length;
  }

  /** Busca una clave exacta en el catálogo. */
  lookup(code: string): Clave | null {
    const r = this.#byCode.get(code);
    return r ? { code: r.code, desc: r.desc, sim: r.sim, mp: r.mp } : null;
  }

  #idf(t: string): number {
    return Math.log(this.#N / (1 + (this.#idx.get(t) ?? []).length));
  }

  #prefixKeys(q: string): string[] {
    if (q.length < 4) return [];
    const keys = this.#keys;
    const out: string[] = [];
    let lo = 0;
    let hi = keys.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if ((keys[m] as string) < q) lo = m + 1;
      else hi = m;
    }
    for (let i = lo; i < keys.length && (keys[i] as string).startsWith(q) && out.length < 40; i++) if (keys[i] !== q) out.push(keys[i] as string);
    for (let k = q.length - 1; k >= 5; k--) {
      const p = q.slice(0, k);
      if (this.#idx.has(p)) out.push(p);
    }
    return out;
  }

  #matchDict(qt: string[], text: string): Coincidencia | null {
    let best: { e: EntradaCompilada; pos: number; len: number; key: string[] } | null = null;
    for (const e of this.#dict)
      for (const k of e.kk) {
        if (e.nn && e.nn.test(text)) continue;
        if (!k.length || !k.every((s) => qt.includes(s))) continue;
        const pos = qt.indexOf(k[0] as string);
        if (pos > 2) continue;
        if (!best || pos < best.pos || (pos === best.pos && k.length > best.len)) best = { e, pos, len: k.length, key: k };
      }
    if (!best) return null;
    const codes: string[] = [];
    let ruled = false;
    for (const [re, c] of best.e.rr)
      if (re.test(text) && !codes.includes(c)) {
        codes.push(c);
        ruled = true;
      }
    for (const c of best.e.d) if (!codes.includes(c)) codes.push(c);
    // eq: sin regla que precise el tipo, las claves por defecto valen igual (p. ej. "FILTRO" a secas).
    const eq = !ruled && best.e.eq ? new Set(best.e.d) : null;
    return { key: best.key, codes, excl: new Set(best.e.x), eq };
  }

  /**
   * Corrige faltas de ortografía en las 2 primeras palabras: un término que no
   * existe en el catálogo ni en el diccionario se cambia por el más parecido
   * (1 error en palabras de 4–6 letras, 2 en más largas), solo si la palabra
   * corregida es del diccionario o si la original tiene 9+ letras y difiere en 1.
   */
  #fix(qt: string[]): { qt: string[]; fixes: [string, string][] } {
    const fixes: [string, string][] = [];
    const out = qt.map((t, i) => {
      if (i > 1 || t.length < 4 || KNOWN.has(t) || this.#idx.has(t) || this.#dictStems.has(t) || this.#prefixKeys(t).length) return t;
      const max = t.length >= 7 ? 2 : 1;
      let best: string | null = null;
      let bd = max + 1;
      let bdf = 0;
      for (const k of this.#vocab) {
        const d = lev(t, k, max);
        if (d > max) continue;
        if (!this.#dictStems.has(k) && !(t.length >= 9 && d === 1)) continue;
        const df = this.#dictStems.has(k) ? 1e9 : (this.#idx.get(k) ?? []).length;
        if (d < bd || (d === bd && df > bdf)) {
          best = k;
          bd = d;
          bdf = df;
        }
      }
      if (best) {
        fixes.push([t, best]);
        return best;
      }
      return t;
    });
    return { qt: out, fixes };
  }

  /**
   * Clasifica una descripción de artículo.
   * @param name Descripción libre (marcas, números de parte y medidas se ignoran).
   * @param limit Máximo de candidatas a devolver.
   * @param force Clave(s) que deben evaluarse aunque no salgan por texto (p. ej. la clave actual del artículo).
   */
  classify(name: string, limit = 8, force?: string | readonly string[]): Resultado {
    const text0 = fold(name);
    const fx = this.#fix(toks(name));
    const qt = fx.qt;
    let text = text0;
    for (const [a, b] of fx.fixes) text = text.split(a).join(b);
    if (!qt.length) return { tokens: [], head: [], dict: false, list: [], fixes: fx.fixes };
    const dm = this.#matchDict(qt, text);
    const head = dm ? dm.key : [qt[0] as string];
    const others = qt.filter((t) => !head.includes(t));
    const cand = new Set<number>();
    for (const t of qt) for (const k of [t, ...this.#prefixKeys(t)]) for (const i of this.#idx.get(k) ?? []) cand.add(i);
    const list: Candidato[] = [];
    const dcodes = dm ? dm.codes : [];
    for (const c of dcodes) {
      const r = this.#byCode.get(c);
      if (r) cand.add(r.i);
    }
    const forced = aLista(force);
    for (const c of forced) {
      const r = this.#byCode.get(c);
      if (r) cand.add(r.i);
    }
    const wOthers = others.reduce((a, t) => a + this.#idf(t), 0);
    for (const i of cand) {
      const r = this.#rows[i] as Fila;
      const all = r.all;
      let H = 0;
      if (head.every((h) => r.d.has(h))) H = 40;
      else if (head.every((h) => all.has(h))) H = 32;
      else if (head.every((h) => hit(all, h))) H = 26;
      const di = dcodes.indexOf(r.code);
      const isEq = !!(dm && dm.eq && dm.eq.has(r.code));
      if (di >= 0) H = Math.max(H, di === 0 || isEq ? 40 : 34);
      else if (dm) H = Math.round(H * 0.6);
      let m = 0;
      for (const t of others) m += this.#idf(t) * hit(all, t);
      const ratio = wOthers ? m / wOthers : 1;
      const T = H ? 20 * (0.4 + 0.6 * ratio) : 10 * ratio;
      const dd = [...r.d].filter((x) => x !== 'para');
      const cov = dd.length
        ? dd.filter((x) => qt.includes(x) || CTX.has(x) || qt.some((q) => q.length >= 5 && (x.startsWith(q) || q.startsWith(x)))).length / dd.length
        : 0;
      const C = 10 * cov;
      const fam = r.code.slice(0, 4);
      const X = fam === '2517' || fam === '2518' ? 10 : FAMILIAS_AFINES.includes(fam) ? 6 : 0;
      const D = di < 0 ? 0 : isEq ? 25 : (PESO_DICCIONARIO[di] ?? 9);
      let P = 0;
      const why: string[] = [];
      if (dm && dm.excl.has(r.code)) {
        P -= 45;
        why.push('Excluida: otra cosa con el mismo nombre');
      }
      if (r.code.endsWith('00')) P -= 3;
      if (FAMILIAS_AJENAS.test(r.code)) {
        P -= 12;
        why.push('Familia ajena a refacciones');
      }
      if (di < 0 && r.mp === '1') P -= 8;
      if (di < 0 && r.mp === '0,1') P -= 4;
      const score = Math.max(1, Math.min(99, Math.round(H + T + C + X + D + P)));
      if (H + D < 20 && score < 35 && !forced.includes(r.code)) continue;
      list.push({ code: r.code, desc: r.desc, sim: r.sim, mp: r.mp, score, parts: { H, T: Math.round(T), C: Math.round(C), X, D, P }, why });
    }
    list.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
    return { tokens: qt, head, dict: !!dm, list: list.slice(0, limit), fixes: fx.fixes };
  }

  /** Pieza principal leída en una descripción (frase del diccionario o primera palabra). */
  headOf(name: string): string {
    const qt = this.#fix(toks(name)).qt;
    const dm = this.#matchDict(qt, fold(name));
    return (dm ? dm.key : qt.slice(0, 1)).join(' ');
  }
}
