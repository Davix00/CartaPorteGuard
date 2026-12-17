/** Filtros, búsqueda, conteos y paginación de los resultados (sin React). */
import { fold } from '@ccp/engine';
import { ORDEN_ESTADOS, type Estado } from './estados.ts';
import type { FilaRevisada } from './revisar.ts';

export type Filtro = Estado | 'todas';

/** Filas por página: la tabla nunca pinta más de esto, aunque la lista tenga miles. */
export const POR_PAGINA = 50;

export function contarEstados(filas: readonly FilaRevisada[]): Record<Estado, number> {
  const n = Object.fromEntries(ORDEN_ESTADOS.map((e) => [e, 0])) as Record<Estado, number>;
  for (const f of filas) n[f.revision.estado]++;
  return n;
}

/** Filas visibles con el filtro de estado y la búsqueda (sin acentos ni mayúsculas); las `fijas` siempre se ven. */
export function filtrarFilas(filas: readonly FilaRevisada[], filtro: Filtro, busqueda: string, fijas: ReadonlySet<number> = new Set()): FilaRevisada[] {
  const q = fold(busqueda).trim();
  const palabras = q ? q.split(/\s+/) : [];
  if (filtro === 'todas' && !palabras.length) return filas as FilaRevisada[];
  return filas.filter(
    (f) => fijas.has(f.articulo.id) || ((filtro === 'todas' || f.revision.estado === filtro) && palabras.every((p) => f.busqueda.includes(p))),
  );
}

export const paginas = (total: number): number => Math.max(1, Math.ceil(total / POR_PAGINA));

export function pagina<T>(filas: readonly T[], n: number): T[] {
  const p = Math.min(Math.max(0, n), paginas(filas.length) - 1);
  return filas.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
}
