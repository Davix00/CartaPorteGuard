import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Clasificador } from '../src/index.ts';
import type { EntradaDiccionario, FilaCatalogo } from '../src/index.ts';

/** Carpeta con los JSON generados por `npm run data`. */
export const DATA_DIR = fileURLToPath(new URL('../../../apps/web/public/data/', import.meta.url));

export function leerJson<T>(archivo: string): T {
  return JSON.parse(readFileSync(join(DATA_DIR, archivo), 'utf8')) as T;
}

let motor: Clasificador | undefined;

/** Clasificador cargado con los datos generados (se construye una sola vez por archivo de prueba). */
export function cargarClasificador(): Clasificador {
  motor ??= new Clasificador(leerJson<FilaCatalogo[]>('catalogo.json'), leerJson<EntradaDiccionario[]>('diccionario.json'));
  return motor;
}

/** Formato de los casos esperados: el mismo que produce scripts/linea-base-original.mjs. */
export interface CasoEsperado {
  descripcion: string;
  leido: string;
  correcciones: [string, string][];
  top3: { clave: string; compat: number; mp: string }[];
}

/**
 * Compara el resultado del motor con un caso esperado; devuelve qué cambió.
 * `compat` del caso se compara con los puntos (la escala del motor original), no
 * con el porcentaje calibrado. Los mensajes llevan claves y puntos, nunca
 * palabras de la descripción: también se usa con casos privados.
 */
export function comparar(motorActual: Clasificador, caso: CasoEsperado): string[] {
  const r = motorActual.classify(caso.descripcion, 8);
  const dif: string[] = [];
  const esperado1 = caso.top3[0];
  const obtenido1 = r.list[0];
  if (esperado1?.clave !== obtenido1?.code) dif.push(`clave #1 ${obtenido1?.code ?? '—'} ≠ ${esperado1?.clave ?? '—'}`);
  else if (esperado1 && obtenido1 && Math.abs(esperado1.compat - obtenido1.puntos) > 1) dif.push(`puntos #1 ${obtenido1.puntos} ≠ ${esperado1.compat}`);
  const top3 = r.list.slice(0, 3).map((x) => `${x.code}:${x.puntos}:${x.mp}`).join(' ');
  const top3Esperado = caso.top3.map((x) => `${x.clave}:${x.compat}:${x.mp}`).join(' ');
  if (top3 !== top3Esperado) dif.push(`top3 ${top3} ≠ ${top3Esperado}`);
  if (r.head.join(' ') !== caso.leido) dif.push('pieza leída distinta');
  if (JSON.stringify(r.fixes) !== JSON.stringify(caso.correcciones)) dif.push('correcciones distintas');
  return dif;
}
