/**
 * Paridad con el engine.js original sobre casos privados.
 *
 * Los casos privados viven FUERA del repo (descripciones reales de una empresa).
 * Si el archivo no existe (p. ej. en CI) la prueba se omite con un aviso.
 * Ruta configurable con la variable de entorno CCP_PARIDAD.
 * Los mensajes de falla muestran solo el número de caso, nunca la descripción.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cargarClasificador, comparar, type CasoEsperado } from './helpers.ts';

const RUTA = process.env.CCP_PARIDAD ?? 'D:/ClasificadorCCP-referencia/pruebas-privadas/esperados-sin-historial.json';
const existe = existsSync(RUTA);
if (!existe) console.warn(`[paridad] Se omite: no existe ${RUTA}. Define CCP_PARIDAD para correrla.`);

describe.skipIf(!existe)('paridad con el motor original (casos privados)', () => {
  const casos: CasoEsperado[] = existe ? (JSON.parse(readFileSync(RUTA, 'utf8')) as CasoEsperado[]) : [];

  it('hay casos que comparar', () => {
    expect(casos.length).toBeGreaterThan(0);
  });

  it('clave #1 idéntica y compatibilidad a ±1 en todos los casos', () => {
    const motor = cargarClasificador();
    const fallas: string[] = [];
    casos.forEach((caso, i) => {
      const r = motor.classify(caso.descripcion, 8);
      const e = caso.top3[0];
      const o = r.list[0];
      if (e?.clave !== o?.code || (e && o && Math.abs(e.compat - o.score) > 1)) fallas.push(`caso #${i + 1}: ${o?.code}:${o?.score} ≠ ${e?.clave}:${e?.compat}`);
    });
    console.info(`[paridad] ${casos.length - fallas.length}/${casos.length} casos con clave #1 idéntica y % a ±1`);
    expect(fallas).toEqual([]);
  });

  it('top 3, pieza leída y correcciones idénticas', () => {
    const motor = cargarClasificador();
    const fallas = casos.flatMap((caso, i) => comparar(motor, caso).map((d) => `caso #${i + 1}: ${d}`));
    expect(fallas).toEqual([]);
  });
});
