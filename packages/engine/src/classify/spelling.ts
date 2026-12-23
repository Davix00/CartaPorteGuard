/**
 * Ortografía: una palabra que no existe se cambia por la que suena igual o a la
 * que le falta, le sobra o se le cambió una letra. Qué tan seguro es el cambio
 * depende de la palabra (`Correctora`); si conviene hacerlo, de dónde está en el
 * texto (engine.ts).
 */

/**
 * Palabras válidas que no aparecen en el catálogo ni en el diccionario y que
 * no deben "corregirse" (p. ej. "gata" no es "gato").
 */
export const KNOWN: ReadonlySet<string> = new Set([
  'gata',
  'chaveta',
  'opresor',
  'liner',
  'puno',
  'quarter',
  'centurion',
  'toggl',
  'gato',
  // Palabras comerciales y de empaque que el catálogo no usa.
  'bulto',
  'costal',
  'atado',
  'fardo',
  'tarima',
  'surtido',
  'surtida',
  'talla',
  'caducidad',
  'temporada',
  'maquila',
  'exportacion',
  'granel',
  'docena',
  'rollo',
  'folio',
  'pedido',
  'oferta',
  'mayoreo',
  'menudeo',
]);

/**
 * Distancia de edición entre `a` y `b` con corte: si supera `max` devuelve
 * `max + 1`. Intercambiar dos letras vecinas («tambro») cuenta como un error.
 */
export function lev(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let antes: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min((prev[j] as number) + 1, (cur[j - 1] as number) + 1, (prev[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, (antes[j - 2] as number) + 1);
      cur[j] = v;
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
    antes = prev;
    prev = cur;
  }
  return prev[b.length] as number;
}

/**
 * Cómo suena una palabra en México, para comparar faltas comunes: b/v, s/c/z/x,
 * g/j, ll/y, h muda, c/k/qu, m/n antes de otra letra o al final y letras dobles (salvo rr).
 * No es una transcripción: solo sirve para saber si dos palabras suenan igual.
 */
export function sonido(palabra: string): string {
  return palabra
    .replace(/(.)\1\1+/g, '$1$1')
    .replace(/ch/g, '0')
    .replace(/ph/g, 'f')
    .replace(/h/g, '')
    .replace(/ll/g, 'y')
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/gu(?=[ei])/g, 'g')
    .replace(/[zx]|c(?=[ei])/g, 's')
    .replace(/[cq]/g, 'k')
    .replace(/w/g, 'u')
    .replace(/v/g, 'b')
    .replace(/y(?![aeiou])/g, 'i')
    .replace(/([^r])\1+/g, '$1')
    .replace(/m(?![aeiou])/g, 'n');
}

/** Como `sonido`, pero «g» y «j» valen lo mismo («caga» por «caja»): para faltas de captura. */
export function sonidoFlojo(palabra: string): string {
  return sonido(palabra.replace(/g/g, 'j'));
}

/** Conjunto de letras de una palabra, un bit por letra. */
function letrasDe(w: string): number {
  let m = 0;
  for (let i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) % 32);
  return m;
}

/** Cuántos bits encendidos tiene un entero de 32. */
function bits(n: number): number {
  let x = n - ((n >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** Palabra a la que se puede corregir. */
interface Palabra {
  w: string;
  s: string;
  flojo: string;
  /** Letras del sonido y de la palabra. */
  letras: number;
  escritas: number;
  /** Qué tan probable es que alguien la escriba: 0.4 nombre de una mercancía común o refacción, 0.2 otro artículo, 0 lo demás, −0.7 una variedad de planta. */
  uso: number;
}

/** Palabras del mismo largo; las letras van aparte para recorrerlas rápido. */
interface Grupo {
  ps: Palabra[];
  letras: Int32Array;
  escritas: Int32Array;
}

/** Corrección posible, con lo segura que es sin mirar el resto del texto. */
export interface Correccion {
  w: string;
  /** Errores al escribirla: 0 si suena igual. */
  errores: number;
  /** Mientras más alta, más segura. */
  fuerza: number;
}

/** Terminaciones que forman otra palabra correcta: «plastificado», «zapateria». */
const DERIVADAS = /(?:[aei]d[ao]s?|[ei]t[ao]s?|mente|erias?|istas?|[ai]bles?|cion(?:es)?|ador(?:as?|es)?|ando|iendo)$/;
const MAX_RECORDADAS = 20_000;

/** Vocabulario y búsqueda de la palabra más parecida. */
export class Correctora {
  /** Palabras por el largo de como se escriben. */
  readonly #porLargo = new Map<number, Grupo>();
  readonly #orden: readonly string[];
  /** Sonido flojo → la palabra más común que suena así. */
  readonly #porSonido = new Map<string, Palabra>();
  /** Recorrer el vocabulario es lo más caro de leer un texto y en una lista las palabras se repiten. */
  readonly #vistas = new Map<string, readonly Correccion[]>();

  constructor(vocabulario: ReadonlyMap<string, number>) {
    const grupos = new Map<number, Palabra[]>();
    for (const [w, uso] of vocabulario) {
      const s = sonido(w);
      const p = { w, s, flojo: sonidoFlojo(w), letras: letrasDe(s), escritas: letrasDe(w), uso };
      if (uso > (this.#porSonido.get(p.flojo)?.uso ?? -1)) this.#porSonido.set(p.flojo, p);
      const g = grupos.get(w.length);
      if (g) g.push(p);
      else grupos.set(w.length, [p]);
    }
    for (const [largo, ps] of grupos) this.#porLargo.set(largo, { ps, letras: Int32Array.from(ps, (p) => p.letras), escritas: Int32Array.from(ps, (p) => p.escritas) });
    this.#orden = [...vocabulario.keys()].sort();
  }

  /** ¿Alguna palabra del vocabulario empieza así y mide entre `min` y `max` letras más? */
  #empieza(inicio: string, min: number, max: number): boolean {
    let lo = 0;
    let hi = this.#orden.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if ((this.#orden[m] as string) < inicio) lo = m + 1;
      else hi = m;
    }
    for (; (this.#orden[lo] ?? '').startsWith(inicio); lo++) {
      const extra = (this.#orden[lo] as string).length - inicio.length;
      if (extra >= min && extra <= max) return true;
    }
    return false;
  }

  /** «refrig», «amort»: cortada en consonante. */
  #esAbreviatura(w: string): boolean {
    return w.length <= 7 && /[^aeious]$/.test(w) && this.#empieza(w, 2, 20);
  }

  /** «plastificado», «cajita»: no está en el vocabulario, pero sale de una palabra que sí. «Blanquador» solo es «blanqueador» mal escrito: termina igual. */
  #esDerivada(w: string, parecidas: readonly Correccion[]): boolean {
    const fin = DERIVADAS.exec(w);
    return !!fin && fin.index >= 4 && !parecidas.some((p) => p.errores < 2 && p.w.endsWith(fin[0])) && this.#empieza(w.slice(0, fin.index), 0, 3);
  }

  /** La palabra más común que suena igual que `w`. */
  suena(w: string): string | undefined {
    // «Lligero», «masterr»: con una letra repetida de más.
    return (this.#porSonido.get(sonidoFlojo(w)) ?? (/(.)\1/.test(w) ? this.#porSonido.get(sonidoFlojo(w.replace(/(.)\1+/g, '$1'))) : undefined))?.w;
  }

  /** Palabras a las que se puede corregir `w` (que no existe), la más segura primero. */
  opciones(w: string): readonly Correccion[] {
    let r = this.#vistas.get(w);
    if (!r) {
      r = this.#buscar(w);
      if (this.#vistas.size >= MAX_RECORDADAS) this.#vistas.clear();
      this.#vistas.set(w, r);
    }
    return r;
  }

  #buscar(w: string): Correccion[] {
    if (w.length < 4 || !/[aeiou]/.test(w)) return [];
    const s = sonido(w);
    const flojo = sonidoFlojo(w);
    const letras = letrasDe(s);
    const escritas = letrasDe(w);
    const max = w.length >= 8 && s.length >= 7 ? 2 : 1;
    const out: Correccion[] = [];
    // Un error puede romper un sonido («coclhon»): se compara como suena y como se escribe. «Hh», «ll» o «qu» cambian el largo hasta en dos letras más.
    for (let largo = w.length - max - 1; largo <= w.length + max + 2; largo++) {
      const g = this.#porLargo.get(largo);
      if (!g) continue;
      const tambienEscrita = Math.abs(largo - w.length) <= 1;
      for (let i = 0; i < g.ps.length; i++) {
        // Cada error cambia a lo más dos letras del conjunto: descarta casi todo sin calcular la distancia.
        const suena = bits((g.letras[i] as number) ^ letras) <= 2 * max;
        const escribe = tambienEscrita && bits((g.escritas[i] as number) ^ escritas) <= 2;
        if (!suena && !escribe) continue;
        const p = g.ps[i] as Palabra;
        let errores = max + 1;
        if (suena) errores = p.s === s ? 0 : lev(s, p.s, max);
        if (errores > 1 && escribe) errores = Math.min(errores, lev(w, p.w, 1) === 1 ? 1 : errores);
        // «Naranga», «rogo»: la «g» y la «j» se confunden también donde no suenan igual.
        const casi = errores > 0 && p.flojo === flojo;
        if (casi) errores = 0;
        if (errores <= max && !(errores === 2 && p.uso < 0.4)) out.push({ w: p.w, errores, fuerza: fuerza(w, s, p, errores) - (casi ? 0.3 : 0) });
      }
    }
    out.sort((a, b) => b.fuerza - a.fuerza || (a.w < b.w ? -1 : 1));
    // Una abreviatura o una palabra derivada se deja como está, salvo que suene igual que otra.
    if (out[0]?.errores && ((out[0].fuerza < 1.8 && this.#esAbreviatura(w)) || this.#esDerivada(w, out))) return out.filter((o) => !o.errores);
    return out.slice(0, 20);
  }
}

/** Qué cambió entre dos textos a un error de distancia. */
function tipoDeError(a: string, b: string): number {
  if (a.length === b.length) {
    const i = [...a].findIndex((c, k) => c !== b[k]);
    if (a[i] === b[i + 1] && a[i + 1] === b[i]) return 0.3;
    return /^(?:ly|yl|jg|gj|bp|pb|td|dt|iy|yi)$/.test(`${a[i]}${b[i]}`) ? 0.15 : 0;
  }
  // Es más fácil comerse una letra que agregar otra.
  return a.replace(/(.)\1/, '$1') === b.replace(/(.)\1/, '$1') ? 0.3 : a.length < b.length ? 0.15 : -0.1;
}

/** Lo que dice la palabra sola: cuántos errores, de qué tipo y qué tan común es la correcta. */
function fuerza(w: string, s: string, p: Palabra, errores: number): number {
  const n = w.length;
  const base = errores === 0 ? (n >= 5 ? 3.5 : 2.2) : errores === 1 ? [1, 1.3, 1.6, 2][Math.min(3, n - 4)] as number : n >= 10 ? 1.3 : n === 9 ? 1.1 : 0.9;
  let f = base + p.uso;
  // La primera letra casi nunca se equivoca.
  if (s[0] !== p.s[0]) f -= 0.5;
  else if (errores && w[0] !== p.w[0]) f -= 0.3;
  if (errores === 1) f += Math.max(lev(s, p.s, 1) === 1 ? tipoDeError(s, p.s) : -1, lev(w, p.w, 1) === 1 ? tipoDeError(w, p.w) : -1);
  // Entre «zapato» y «zapatos», la que se parece más a lo escrito.
  return f - 0.01 * lev(w, p.w, 4);
}
