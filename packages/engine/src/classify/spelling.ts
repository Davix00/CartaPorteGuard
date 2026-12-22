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
