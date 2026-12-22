/** Casos públicos (descripciones genéricas) con el resultado del motor original. */
import { describe, expect, it } from 'vitest';
import publicos from './casos-publicos.json' with { type: 'json' };
import { cargarClasificador, comparar, type CasoEsperado } from './helpers.ts';

const casos = publicos.casos as CasoEsperado[];

describe('casos públicos', () => {
  it('son al menos 60', () => {
    expect(casos.length).toBeGreaterThanOrEqual(60);
  });

  it.each(casos.map((c) => [c.descripcion, c] as const))('%s', (_, caso) => {
    expect(comparar(cargarClasificador(), caso)).toEqual([]);
  });
});

describe('criterios de aceptación del original', () => {
  it('COMPRESOR PWR PRO PARA KENWORTH T680 → 25172709 (~95 puntos)', () => {
    const r = cargarClasificador().classify('COMPRESOR PWR PRO PARA KENWORTH T680');
    expect(r.list[0]?.code).toBe('25172709');
    expect(r.list[0]?.desc).toBe('Aire acondicionado vehicular');
    expect(r.list[0]?.puntos).toBeGreaterThanOrEqual(94);
    expect(r.list[0]?.puntos).toBeLessThanOrEqual(96);
  });

  it('MORTIGUADOR DELANTERO corrige a amortiguador → 25172003', () => {
    const r = cargarClasificador().classify('MORTIGUADOR DELANTERO');
    expect(r.fixes).toEqual([['mortiguador', 'amortiguador']]);
    expect(r.head).toEqual(['amortiguador']);
    expect(r.list[0]?.code).toBe('25172003');
  });
});
