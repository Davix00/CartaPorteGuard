/**
 * Del puntaje al porcentaje: qué tan seguido acierta el motor cuando lee algo
 * así. Los puntos sirven para ordenar, pero no son una probabilidad: 84 puntos
 * con otra clave a 83 es casi un volado.
 *
 * El porcentaje de la primera clave es una regresión logística sobre señales de
 * la lectura (puntos, ventaja sobre la segunda, frase literal…). Los
 * coeficientes salen de `scripts/calibrar.ts`, ajustados solo con la parte de
 * ajuste del banco de pruebas. Las demás claves se reparten hacia abajo según
 * los puntos que las separan de la primera, así que un empate se ve como empate.
 */
import type { Componentes } from './engine.ts';

/** Lo que la calibración necesita de una candidata. */
export interface Puntuada {
  parts: Componentes;
  /** Suma de componentes sin tope (texto idéntico: `IGUAL`). */
  total: number;
  igual: boolean;
  /** Ningún nombre del artículo aparece en el texto: solo coincide un adjetivo o un uso. */
  sinNombre?: boolean;
  /** Tope del porcentaje según qué tanto se entendió el texto (1 si no se indica). */
  tope?: number;
  /** Parte de las palabras del texto que el catálogo no conoce (0–1). */
  raras?: number;
  /** Qué tan segura es la ortografía corregida (1 si no se corrigió nada). */
  seguridad?: number;
}

/** Diferencia de puntos por debajo de la cual dos claves son, en la práctica, un empate. */
export const PUNTOS_EMPATE = 5;

/**
 * Candidatas que empatan con la primera (menos de `PUNTOS_EMPATE` puntos): el
 * texto no alcanza para decidir y conviene que elija la persona. Con el mismo
 * texto que el catálogo no hay empate, salvo que dos claves se describan igual.
 */
export function empatadas<T extends { parts: Componentes; score: number }>(lista: readonly T[]): T[] {
  const primera = lista[0];
  if (!primera) return [];
  return lista.slice(1).filter((c) => sumaPuntos(primera.parts) - sumaPuntos(c.parts) < PUNTOS_EMPATE && c.score * 5 > primera.score);
}

/** Suma de los componentes, sin el tope de 1–99 de `puntos`. */
export function sumaPuntos(p: Componentes): number {
  return p.H + p.T + p.C + p.X + p.D + p.P + (p.L ?? 0) + (p.S ?? 0);
}

/** Coeficientes de `senales`, en el mismo orden. */
const COEFICIENTES: readonly number[] = [1.51, 0.32, 0.62, -0.67, 1.22, -0.05, 1.15, -0.64, 0.06, -0.93];
/** Puntos de distancia con los que el porcentaje de otra clave baja a 1/e (37 %) del de la primera. */
const CAIDA = 4;
/** Tope cuando el nombre del artículo no aparece en el texto («REFACCIONES USADAS» solo coincide en «usadas»). */
const TOPE_SIN_NOMBRE = 0.4;

/**
 * El diccionario existe para lo que el catálogo llama distinto («balata» es
 * «Freno de disco»): si es su opción principal y el resto del texto cuadra, que
 * la descripción del SAT use otras palabras no resta. El banco no tiene casos
 * así, de modo que esto es una decisión, no un ajuste con datos.
 */
const COBERTURA_DICCIONARIO = 7;

/** Señales de la primera clave frente a la segunda. */
export function senales(a: Puntuada, b: Puntuada | undefined): number[] {
  const { H, T, D } = a.parts;
  const C = D >= 25 && T >= 18 ? Math.max(a.parts.C, COBERTURA_DICCIONARIO) : a.parts.C;
  const L = a.parts.L ?? 0;
  const margen = Math.min(25, Math.max(0, a.total - (b?.total ?? 0)));
  return [1, Math.min(130, a.total) / 100, margen / 25, margen < PUNTOS_EMPATE ? 1 : 0, L >= 10 || (D > 0 && L > 0) ? 1 : 0, D >= 25 ? 1 : 0, C / 10, H >= 40 ? T / 20 : 0, a.raras ?? 0, C < 6 && !D && L < 10 ? 1 : 0];
}

/** Porcentaje (1–99) de cada candidata; `orden` puede traer primero una clave confirmada con menos puntos. */
export function porcentajes(lista: readonly Puntuada[]): number[] {
  if (!lista.length) return [];
  let a = 0;
  let b = -1;
  lista.forEach((x, i) => {
    if (x.total > (lista[a] as Puntuada).total) {
      b = a;
      a = i;
    } else if (i !== a && (b < 0 || x.total > (lista[b] as Puntuada).total)) b = i;
  });
  const primera = lista[a] as Puntuada;
  const segunda = lista[b];
  // El mismo texto que el catálogo: solo hay duda si dos claves se describen igual.
  const p = primera.igual
    ? 0.99 / lista.filter((x) => x.igual).length
    : 1 / (1 + Math.exp(-senales(primera, segunda).reduce((s, x, i) => s + x * (COEFICIENTES[i] as number), 0)));
  const reparto = lista.map((x) => (primera.igual && !x.igual ? 0 : Math.exp(-Math.max(0, primera.total - x.total) / CAIDA)));
  // Entre todas no pueden sumar más de 100 %: si tres claves empatan, ninguna pasa de 33 %.
  const tope = Math.min(p, primera.sinNombre ? TOPE_SIN_NOMBRE : 1, primera.igual ? 1 : (primera.tope ?? 1), 1 / reparto.reduce((s, x) => s + x, 0));
  return reparto.map((r) => Math.max(1, Math.min(99, Math.round(100 * tope * (primera.seguridad ?? 1) * r))));
}
