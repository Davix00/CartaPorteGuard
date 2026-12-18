/**
 * Motor de clasificación c_ClaveProdServCP (Carta Porte 3.1).
 *
 * Port fiel de `engine.js` del clasificador original. Puntaje 0–99:
 *   H pieza principal (40) + T otros términos (20) + C cobertura (10)
 *   + X giro de autotransporte (10) + D diccionario experto (25) − P penalizaciones.
 *
 * Diferencias deliberadas con el original:
 * - El componente S del original (historial de una empresa) se reemplazó por
 *   las confirmaciones de la persona (ver confirmaciones.ts), que se pasan como
 *   parámetro opcional de `classify`. Sin ellas (o vacías) el resultado es el
 *   mismo que el del original sin historial, byte a byte.
 * - Las búsquedas por palabra usan Map/Set, nunca objetos literales, para que
 *   una palabra como "constructor" no choque con Object.prototype.
 */
import type { EntradaDiccionario, FilaCatalogo } from '../types.ts';
import { BONO_EXACTA, type ConfirmacionExacta, type ConfirmacionParecida, type IndiceConfirmaciones, type LectorDescripciones } from './confirmaciones.ts';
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
  /**
   * Tus confirmaciones: 25 si confirmaste esta clave para la misma descripción;
   * 1–20 si confirmaste una descripción parecida. Solo existe si es mayor que 0
   * (sin confirmaciones nunca aparece).
   */
  S?: number;
}

/** Por qué una confirmación influyó en una candidata. */
export type ConfirmacionCandidato =
  | ({ tipo: 'exacta' } & Omit<ConfirmacionExacta, 'clave'>)
  | ({ tipo: 'parecida' } & Omit<ConfirmacionParecida, 'clave' | 'bono'>);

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
  /** Confirmación que sumó puntos a esta clave (solo si `parts.S` existe). */
  confirmacion?: ConfirmacionCandidato;
}

/** Resultado de clasificar una descripción. */
export interface Resultado {
  /** Tokens leídos (ya corregidos). */
  tokens: string[];
  /** Pieza principal: frase del diccionario o primera palabra. */
  head: string[];
  /** `true` si alguna entrada del diccionario reconoció la pieza. */
  dict: boolean;
  /**
   * Candidatas ordenadas por compatibilidad (desc) y clave (asc). Si confirmaste
   * una clave para esta misma descripción, esa va primero.
   */
  list: Candidato[];
  /** Correcciones de ortografía aplicadas: [original, corregida]. */
  fixes: [string, string][];
  /** Confirmación con la misma descripción que se aplicó (va primero en `list`). Solo con confirmaciones. */
  confirmada?: ConfirmacionExacta;
  /** Confirmación con la misma descripción que se ignoró porque su clave no está en el catálogo cargado. */
  confirmadaIgnorada?: ConfirmacionExacta;
}

/** Cómo leyó el motor una descripción. */
interface Lectura {
  qt: string[];
  fixes: [string, string][];
  dm: Coincidencia | null;
  head: string[];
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
/** Palabras cuya corrección se recuerda (al llenarse, se vacía). */
const MAX_CORRECCIONES = 20_000;

function hit(set: Set<string>, t: string): number {
  if (set.has(t)) return 1;
  if (t.length >= 5) for (const x of set) if (x.length >= 5 && (x.startsWith(t) || t.startsWith(x))) return 0.7;
  return 0;
}

function aLista(force: string | readonly string[] | undefined): string[] {
  return force ? ([] as string[]).concat(force) : [];
}

export class Clasificador implements LectorDescripciones {
  readonly #rows: Fila[];
  readonly #byCode = new Map<string, Fila>();
  readonly #idx = new Map<string, number[]>();
  readonly #keys: string[];
  readonly #dict: EntradaCompilada[];
  readonly #dictStems: Set<string>;
  readonly #vocab: string[];
  readonly #N: number;
  /**
   * Corrección ya buscada por palabra (`null`: ninguna). Recorrer el vocabulario
   * es lo más caro de leer una descripción y las mismas palabras se repiten en
   * una lista o al indexar confirmaciones; recordarla no cambia el resultado.
   */
  readonly #correcciones = new Map<string, string | null>();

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
      const fija = this.#corregir(t);
      if (!fija) return t;
      fixes.push([t, fija]);
      return fija;
    });
    return { qt: out, fixes };
  }

  /** Palabra del vocabulario más cercana a `t` (o `null`), recordada por palabra. */
  #corregir(t: string): string | null {
    const recordada = this.#correcciones.get(t);
    if (recordada !== undefined) return recordada;
    const best = this.#buscarCorreccion(t);
    if (this.#correcciones.size >= MAX_CORRECCIONES) this.#correcciones.clear();
    this.#correcciones.set(t, best);
    return best;
  }

  #buscarCorreccion(t: string): string | null {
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
    return best;
  }

  /**
   * Clasifica una descripción de artículo.
   * @param name Descripción libre (marcas, números de parte y medidas se ignoran).
   * @param limit Máximo de candidatas a devolver.
   * @param force Clave(s) que deben evaluarse aunque no salgan por texto (p. ej. la clave actual del artículo).
   * @param confirmaciones Confirmaciones de la persona (opcional). Sin ellas o vacías, el resultado es el mismo que sin esta señal.
   */
  classify(name: string, limit = 8, force?: string | readonly string[], confirmaciones?: IndiceConfirmaciones): Resultado {
    const { qt, fixes, dm, head } = this.#leer(name);
    const conf = confirmaciones?.size ? confirmaciones : null;
    const existe = (c: string) => this.#byCode.has(c);
    const ex = conf ? conf.exacta(name, qt, existe) : null;
    const extra: Pick<Resultado, 'confirmada' | 'confirmadaIgnorada'> = {};
    if (ex?.aplicada) extra.confirmada = ex.aplicada;
    if (ex?.ignorada) extra.confirmadaIgnorada = ex.ignorada;
    if (!qt.length) {
      const r = ex?.aplicada ? this.#byCode.get(ex.aplicada.clave) : undefined;
      return { tokens: [], head: [], dict: false, list: r && ex?.aplicada ? [this.#confirmadaSinLectura(r, ex.aplicada)] : [], fixes, ...extra };
    }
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
    // Confirmaciones: la clave de la misma descripción y las de descripciones parecidas siempre se evalúan.
    const exacta = ex?.aplicada?.clave ?? null;
    const parecidas = new Map<string, ConfirmacionParecida>();
    if (conf) for (const p of conf.parecidas(qt, head, existe)) parecidas.set(p.clave, p);
    for (const c of [...(exacta ? [exacta] : []), ...parecidas.keys()]) {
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
      const parecida = r.code === exacta ? undefined : parecidas.get(r.code);
      const S = r.code === exacta ? BONO_EXACTA : (parecida?.bono ?? 0);
      let P = 0;
      const why: string[] = [];
      if (dm && dm.excl.has(r.code)) {
        P -= 45;
        why.push('Excluida: otra cosa con el mismo nombre');
      }
      if (r.code.endsWith('00')) P -= 3;
      // Como en el original con su historial: lo que confirmaste no se castiga por familia.
      if (FAMILIAS_AJENAS.test(r.code) && !S) {
        P -= 12;
        why.push('Familia ajena a refacciones');
      }
      if (di < 0 && r.mp === '1') P -= 8;
      if (di < 0 && r.mp === '0,1') P -= 4;
      const score = Math.max(1, Math.min(99, Math.round(H + T + C + X + D + S + P)));
      // Las claves forzadas y las que tienen una confirmación (misma descripción o parecida) siempre se listan.
      if (H + D < 20 && score < 35 && !S && !forced.includes(r.code)) continue;
      const parts: Componentes = { H, T: Math.round(T), C: Math.round(C), X, D, P };
      const c: Candidato = { code: r.code, desc: r.desc, sim: r.sim, mp: r.mp, score, parts, why };
      if (S) {
        parts.S = S;
        c.confirmacion =
          r.code === exacta && ex?.aplicada
            ? { tipo: 'exacta', descripcion: ex.aplicada.descripcion, por: ex.aplicada.por }
            : { tipo: 'parecida', descripcion: parecida?.descripcion ?? '', similitud: parecida?.similitud ?? 0, proporcion: parecida?.proporcion ?? 0 };
      }
      list.push(c);
    }
    list.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
    if (exacta) {
      const i = list.findIndex((x) => x.code === exacta);
      if (i > 0) list.unshift(...list.splice(i, 1));
    }
    return { tokens: qt, head, dict: !!dm, list: list.slice(0, limit), fixes, ...extra };
  }

  /** Candidata confirmada para una descripción sin palabras útiles (solo números o medidas): solo cuenta la confirmación. */
  #confirmadaSinLectura(r: Fila, ex: ConfirmacionExacta): Candidato {
    const fam = r.code.slice(0, 4);
    const X = fam === '2517' || fam === '2518' ? 10 : FAMILIAS_AFINES.includes(fam) ? 6 : 0;
    let P = 0;
    if (r.code.endsWith('00')) P -= 3;
    if (r.mp === '1') P -= 8;
    if (r.mp === '0,1') P -= 4;
    const score = Math.max(1, Math.min(99, Math.round(X + BONO_EXACTA + P)));
    return {
      code: r.code,
      desc: r.desc,
      sim: r.sim,
      mp: r.mp,
      score,
      parts: { H: 0, T: 0, C: 0, X, D: 0, P, S: BONO_EXACTA },
      why: [],
      confirmacion: { tipo: 'exacta', descripcion: ex.descripcion, por: ex.por },
    };
  }

  /** Tokens corregidos, correcciones, coincidencia del diccionario (sobre el texto ya corregido) y pieza principal. */
  #leer(name: string): Lectura {
    const fx = this.#fix(toks(name));
    const qt = fx.qt;
    let text = fold(name);
    for (const [a, b] of fx.fixes) text = text.split(a).join(b);
    if (!qt.length) return { qt, fixes: fx.fixes, dm: null, head: [] };
    const dm = this.#matchDict(qt, text);
    return { qt, fixes: fx.fixes, dm, head: dm ? dm.key : [qt[0] as string] };
  }

  /**
   * Cómo lee el motor una descripción: palabras útiles (ya corregidas) y pieza
   * principal. Es la lectura que usan las confirmaciones para agrupar.
   */
  leer(name: string): { tokens: string[]; head: string[] } {
    const l = this.#leer(name);
    return { tokens: [...l.qt], head: [...l.head] };
  }

  /** Pieza principal leída en una descripción (frase del diccionario o primera palabra). */
  headOf(name: string): string {
    const qt = this.#fix(toks(name)).qt;
    const dm = this.#matchDict(qt, fold(name));
    return (dm ? dm.key : qt.slice(0, 1)).join(' ');
  }
}
