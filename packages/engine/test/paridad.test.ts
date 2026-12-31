/**
 * Cambios frente al engine.js original sobre casos privados.
 *
 * Los casos privados viven FUERA del repo (descripciones reales de una empresa).
 * Si el archivo no existe (p. ej. en CI) la prueba se omite con un aviso.
 * Ruta configurable con la variable de entorno CCP_PARIDAD.
 * Los mensajes de falla muestran solo el número de caso, nunca la descripción.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cargarClasificador, comparar, type CasoEsperado } from './helpers.ts';

/** Cambios revisados al rediseñar el puntaje (5) al agregar las mercancías de uso común (2) y los nombres de taller (1); el birlo como perno (1, decisión del dueño) las balatas con número de zapata de tambor (2) y la válvula de rin, que es de llanta (1); las conexiones para manguera como conectores y no como mangueras (2), el tapón roscado como tapón de tubería (1) y la gomita de la conexión de aire de frenos como empaque (1), los cuatro aprobados por el dueño. Subirlo solo tras revisar los casos nuevos fuera del repo. */
const MAX_CAMBIOS = 16;
const RUTA = process.env.CCP_PARIDAD ?? '';
const existe = RUTA !== '' && existsSync(RUTA);
if (!existe) console.warn('[paridad] Se omite: define CCP_PARIDAD con la ruta del archivo de casos privados para correrla.');

describe.skipIf(!existe)('cambios frente al motor original (casos privados)', () => {
  const casos: CasoEsperado[] = existe ? (JSON.parse(readFileSync(RUTA, 'utf8')) as CasoEsperado[]) : [];

  it('hay casos que comparar', () => {
    expect(casos.length).toBeGreaterThan(0);
  });

  // El motor ya no busca ser idéntico al original: esta prueba avisa si las refacciones reales se están moviendo.
  it(`la clave #1 cambia en a lo más ${MAX_CAMBIOS} casos`, () => {
    const motor = cargarClasificador();
    const cambian = casos.flatMap((caso, i) => (motor.classify(caso.descripcion, 8).list[0]?.code === caso.top3[0]?.clave ? [] : [i + 1]));
    const otros = casos.filter((caso) => comparar(motor, caso).length > 0).length;
    console.info(`[paridad] ${casos.length} casos: ${cambian.length} con otra clave #1 y ${otros} con alguna diferencia (top 3, puntos, pieza o correcciones)`);
    expect(cambian.length, `casos #${cambian.join(', #')}`).toBeLessThanOrEqual(MAX_CAMBIOS);
  });
});
