/**
 * Confirmaciones: descripción → clave que la persona confirmó. Se guardan solo
 * en su navegador; el motor las usa como una señal opcional (componente S).
 *
 * - **Misma descripción o misma lectura** (mismo texto sin mayúsculas, acentos
 *   ni espacios de más, o las mismas palabras útiles tras la normalización del
 *   motor, que descarta números, medidas, marcas, lado, posición, color y
 *   palabras de relleno) → la clave confirmada va primero y suma `BONO_EXACTA`.
 *   Solo la primera es la misma descripción; la app presenta la segunda como
 *   parecida.
 * - **Descripción parecida** (misma pieza principal y al menos
 *   `UMBRAL_PARECIDA` de palabras en común, Jaccard) → la clave sube con un bono
 *   acotado: `BONO_PARECIDA × similitud × proporción`, donde la proporción es la
 *   parte de las confirmaciones parecidas que apunta a esa clave (si tus
 *   confirmaciones parecidas no coinciden entre sí, el bono se reparte).
 *
 * Sin confirmaciones (o con el índice vacío) el motor da exactamente el mismo
 * resultado que sin esta señal.
 *
 * Índice: las confirmaciones se agrupan por sus palabras útiles (grupo) y los
 * grupos por pieza principal (cubeta). Dentro de cada cubeta hay un índice
 * invertido palabra → grupos y otro por número de palabras extra, así que
 * buscar parecidas solo visita grupos que comparten alguna palabra con la
 * descripción (o que pueden llegar al umbral sin compartir ninguna), nunca
 * todas las confirmaciones. Los resultados se memorizan por lectura hasta que
 * cambian las confirmaciones.
 */
import { fold } from './normalize.ts';

/** Puntos que suma una confirmación con la misma descripción (además, esa clave va primero). */
export const BONO_EXACTA = 25;
/** Tope del bono por confirmaciones parecidas (similitud 1 y todas apuntando a la misma clave). */
export const BONO_PARECIDA = 20;
/** Similitud mínima (palabras en común / palabras en total) para considerar parecida una confirmación. */
export const UMBRAL_PARECIDA = 0.5;
/** Lecturas memorizadas como máximo antes de vaciar la memoria. */
const MAX_MEMORIA = 20_000;

/** Misma descripción sin importar mayúsculas, acentos ni espacios de más. */
export function llaveConfirmacion(descripcion: string): string {
  return fold(descripcion).replace(/\s+/g, ' ').trim();
}

/** Cómo lee el motor una descripción. Lo implementa `Clasificador.leer`. */
export interface LectorDescripciones {
  leer(descripcion: string): { tokens: string[]; head: string[] };
}

/** Confirmación tal como se guarda. */
export interface ConfirmacionGuardada {
  /** `llaveConfirmacion(descripcion)`: identifica la confirmación. */
  llave: string;
  /** Descripción tal como la escribió o importó la persona (la más reciente). */
  descripcion: string;
  /** Clave c_ClaveProdServCP confirmada. */
  clave: string;
  /** Fecha de la confirmación (ms desde 1970). */
  fecha: number;
}

/** Confirmación con la misma descripción que la consultada. */
export interface ConfirmacionExacta {
  clave: string;
  /** Descripción confirmada (la más reciente con esa clave). */
  descripcion: string;
  /**
   * texto: la misma descripción (solo cambian mayúsculas, acentos o espacios).
   * palabras: otra descripción con las mismas palabras útiles para el motor; puede
   * cambiar algo más que números, marcas o medidas (p. ej. DELANTERO por TRASERO),
   * así que no debe presentarse como la misma descripción.
   */
  por: 'texto' | 'palabras';
}

/** Evidencia de confirmaciones parecidas para una clave. */
export interface ConfirmacionParecida {
  clave: string;
  /** La descripción confirmada más parecida con esa clave. */
  descripcion: string;
  /** Similitud de esa descripción (0–1). */
  similitud: number;
  /** Parte de las confirmaciones parecidas que apunta a esta clave (0–1). */
  proporcion: number;
  /** Puntos que suma (1–`BONO_PARECIDA`). */
  bono: number;
}

interface Entrada extends ConfirmacionGuardada {
  /** Orden de llegada (desempate: la más reciente gana). */
  orden: number;
  grupo: Grupo | null;
}

interface Voto {
  n: number;
  /** La entrada más reciente con esta clave. */
  ultima: Entrada;
}

/** Confirmaciones con las mismas palabras útiles. */
interface Grupo {
  norm: string;
  cabeza: string;
  tokens: ReadonlySet<string>;
  /** Palabras que no son de la pieza principal. */
  extra: readonly string[];
  entradas: Set<Entrada>;
  votos: Map<string, Voto>;
}

/** Grupos con la misma pieza principal. */
interface Cubeta {
  /** Palabras de la pieza principal. */
  h: number;
  porToken: Map<string, Set<Grupo>>;
  porExtra: Map<number, Set<Grupo>>;
}

function agregarA<K, V>(m: Map<K, Set<V>>, k: K, v: V) {
  let s = m.get(k);
  if (!s) m.set(k, (s = new Set()));
  s.add(v);
}

function quitarDe<K, V>(m: Map<K, Set<V>>, k: K, v: V) {
  const s = m.get(k);
  if (!s) return;
  s.delete(v);
  if (!s.size) m.delete(k);
}

/** Índice de confirmaciones para un motor (usa su lectura: ortografía, pieza principal). */
export class IndiceConfirmaciones {
  readonly #lector: LectorDescripciones;
  readonly #entradas = new Map<string, Entrada>();
  readonly #grupos = new Map<string, Grupo>();
  readonly #cubetas = new Map<string, Cubeta>();
  #memoria = new Map<string, ConfirmacionParecida[]>();
  #orden = 0;

  constructor(lector: LectorDescripciones, confirmaciones: readonly ConfirmacionGuardada[] = []) {
    this.#lector = lector;
    this.cargar(confirmaciones);
  }

  /** Número de confirmaciones. */
  get size(): number {
    return this.#entradas.size;
  }

  /** Reemplaza todas las confirmaciones (se insertan de la más antigua a la más reciente). */
  cargar(confirmaciones: readonly ConfirmacionGuardada[]): void {
    this.vaciar();
    const ordenadas = [...confirmaciones].sort((a, b) => a.fecha - b.fecha);
    for (const c of ordenadas) this.fijar(c.descripcion, c.clave, c.fecha);
  }

  vaciar(): void {
    this.#entradas.clear();
    this.#grupos.clear();
    this.#cubetas.clear();
    this.#memoria = new Map();
  }

  /** Confirmación guardada para una descripción (misma llave), o `null`. */
  obtener(descripcion: string): ConfirmacionGuardada | null {
    const e = this.#entradas.get(llaveConfirmacion(descripcion));
    return e ? { llave: e.llave, descripcion: e.descripcion, clave: e.clave, fecha: e.fecha } : null;
  }

  /** Todas las confirmaciones, de la más reciente a la más antigua. */
  lista(): ConfirmacionGuardada[] {
    return [...this.#entradas.values()]
      .sort((a, b) => b.orden - a.orden)
      .map((e) => ({ llave: e.llave, descripcion: e.descripcion, clave: e.clave, fecha: e.fecha }));
  }

  /**
   * Guarda (o con `clave = null` borra) la confirmación de una descripción.
   * Devuelve la clave que tenía antes, o `null` si no había.
   */
  fijar(descripcion: string, clave: string | null, fecha = Date.now()): string | null {
    const llave = llaveConfirmacion(descripcion);
    if (!llave) return null;
    const previa = this.#entradas.get(llave) ?? null;
    if (previa) this.#quitar(previa);
    if (clave) this.#agregar({ llave, descripcion: descripcion.replace(/\s+/g, ' ').trim(), clave, fecha, orden: ++this.#orden, grupo: null });
    return previa?.clave ?? null;
  }

  #agregar(e: Entrada) {
    this.#entradas.set(e.llave, e);
    this.#memoria = new Map();
    const { tokens, head } = this.#lector.leer(e.descripcion);
    if (!tokens.length) return;
    const norm = tokens.join(' ');
    let g = this.#grupos.get(norm);
    if (!g) {
      const cabeza = head.join(' ');
      const h = new Set(head);
      const set = new Set(tokens);
      g = { norm, cabeza, tokens: set, extra: [...set].filter((t) => !h.has(t)), entradas: new Set(), votos: new Map() };
      this.#grupos.set(norm, g);
      let cubeta = this.#cubetas.get(cabeza);
      if (!cubeta) this.#cubetas.set(cabeza, (cubeta = { h: h.size, porToken: new Map(), porExtra: new Map() }));
      for (const t of g.extra) agregarA(cubeta.porToken, t, g);
      agregarA(cubeta.porExtra, g.extra.length, g);
    }
    e.grupo = g;
    g.entradas.add(e);
    const v = g.votos.get(e.clave);
    if (v) {
      v.n++;
      if (e.orden > v.ultima.orden) v.ultima = e;
    } else g.votos.set(e.clave, { n: 1, ultima: e });
  }

  #quitar(e: Entrada) {
    this.#entradas.delete(e.llave);
    this.#memoria = new Map();
    const g = e.grupo;
    if (!g) return;
    e.grupo = null;
    g.entradas.delete(e);
    const v = g.votos.get(e.clave);
    if (v) {
      v.n--;
      if (!v.n) g.votos.delete(e.clave);
      else if (v.ultima === e) for (const x of g.entradas) if (x.clave === e.clave && (v.ultima === e || x.orden > v.ultima.orden)) v.ultima = x;
    }
    if (g.entradas.size) return;
    this.#grupos.delete(g.norm);
    const cubeta = this.#cubetas.get(g.cabeza);
    if (!cubeta) return;
    for (const t of g.extra) quitarDe(cubeta.porToken, t, g);
    quitarDe(cubeta.porExtra, g.extra.length, g);
    if (!cubeta.porExtra.size) this.#cubetas.delete(g.cabeza);
  }

  /**
   * Confirmación con la misma descripción. Primero el mismo texto; si no, las
   * mismas palabras útiles (gana la clave confirmada más veces; si empatan, la
   * más reciente). `existe` dice si una clave está en el catálogo cargado: una
   * confirmación con una clave que no existe se devuelve como `ignorada`.
   */
  exacta(texto: string, tokens: readonly string[], existe: (clave: string) => boolean): { aplicada: ConfirmacionExacta | null; ignorada: ConfirmacionExacta | null } {
    let ignorada: ConfirmacionExacta | null = null;
    const e = this.#entradas.get(llaveConfirmacion(texto));
    if (e) {
      const c: ConfirmacionExacta = { clave: e.clave, descripcion: e.descripcion, por: 'texto' };
      if (existe(e.clave)) return { aplicada: c, ignorada: null };
      ignorada = c;
    }
    const g = tokens.length ? this.#grupos.get(tokens.join(' ')) : undefined;
    if (g) {
      let mejor: Voto | null = null;
      for (const v of g.votos.values()) {
        if (!existe(v.ultima.clave)) {
          ignorada ??= { clave: v.ultima.clave, descripcion: v.ultima.descripcion, por: 'palabras' };
          continue;
        }
        if (!mejor || v.n > mejor.n || (v.n === mejor.n && v.ultima.orden > mejor.ultima.orden)) mejor = v;
      }
      if (mejor) return { aplicada: { clave: mejor.ultima.clave, descripcion: mejor.ultima.descripcion, por: 'palabras' }, ignorada };
    }
    return { aplicada: null, ignorada };
  }

  /**
   * Claves de confirmaciones parecidas (misma pieza principal, similitud ≥
   * `UMBRAL_PARECIDA`), con su bono. No incluye el grupo con exactamente las
   * mismas palabras (eso es `exacta`). Ordenadas por bono y clave.
   */
  parecidas(tokens: readonly string[], head: readonly string[], existe: (clave: string) => boolean): ConfirmacionParecida[] {
    if (!tokens.length) return [];
    const cabeza = head.join(' ');
    const cubeta = this.#cubetas.get(cabeza);
    if (!cubeta) return [];
    const norm = tokens.join(' ');
    const q = new Set(tokens);
    const memo = `${cabeza}|${[...q].sort().join(' ')}|${norm}`;
    const guardado = this.#memoria.get(memo);
    if (guardado) return guardado;

    const h = cubeta.h;
    const hs = new Set(head);
    const qExtra = [...q].filter((t) => !hs.has(t));
    // Grupos que comparten alguna palabra extra (índice invertido)…
    const comunes = new Map<Grupo, number>();
    for (const t of qExtra) for (const g of cubeta.porToken.get(t) ?? []) comunes.set(g, (comunes.get(g) ?? 0) + 1);
    // …y los que llegan al umbral sin compartir ninguna (solo la pieza): h / (h + |Q'| + |G'|) ≥ τ ⇔ |G'| ≤ h/τ − h − |Q'|.
    const maxExtra = Math.floor(h / UMBRAL_PARECIDA - h - qExtra.length + 1e-9);
    for (let s = 0; s <= maxExtra; s++) for (const g of cubeta.porExtra.get(s) ?? []) if (!comunes.has(g)) comunes.set(g, 0);

    const porClave = new Map<string, { peso: number; mejor: number; descripcion: string; orden: number }>();
    let total = 0;
    for (const [g, c] of comunes) {
      if (g.norm === norm) continue;
      const inter = h + c;
      const sim = inter / (q.size + g.tokens.size - inter);
      if (sim < UMBRAL_PARECIDA) continue;
      for (const [clave, v] of g.votos) {
        if (!existe(clave)) continue;
        const peso = sim * v.n;
        total += peso;
        let a = porClave.get(clave);
        if (!a) porClave.set(clave, (a = { peso: 0, mejor: -1, descripcion: '', orden: -1 }));
        a.peso += peso;
        if (sim > a.mejor || (sim === a.mejor && v.ultima.orden > a.orden)) {
          a.mejor = sim;
          a.descripcion = v.ultima.descripcion;
          a.orden = v.ultima.orden;
        }
      }
    }
    const out: ConfirmacionParecida[] = [];
    for (const [clave, a] of porClave) {
      const proporcion = a.peso / total;
      const bono = Math.min(BONO_PARECIDA, Math.round(BONO_PARECIDA * a.mejor * proporcion));
      if (bono >= 1) out.push({ clave, descripcion: a.descripcion, similitud: a.mejor, proporcion, bono });
    }
    out.sort((a, b) => b.bono - a.bono || a.clave.localeCompare(b.clave));
    if (this.#memoria.size >= MAX_MEMORIA) this.#memoria = new Map();
    this.#memoria.set(memo, out);
    return out;
  }
}
