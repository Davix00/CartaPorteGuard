/** Ortografía: distancia de edición acotada y palabras protegidas. */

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
]);

/**
 * Distancia de Levenshtein entre `a` y `b`, con corte: si supera `max`
 * devuelve `max + 1` sin terminar el cálculo.
 */
export function lev(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(
        (prev[j] as number) + 1,
        (cur[j - 1] as number) + 1,
        (prev[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      cur[j] = v;
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
    prev = cur;
  }
  return prev[b.length] as number;
}
