/** Tabla de productos que el catálogo no nombra: datos completos y resultado prudente. */
import { describe, expect, it } from 'vitest';
import { PRODUCTOS_CONOCIDOS, VERSION_PRODUCTOS } from '../src/data/productos-conocidos.ts';
import { cargarClasificador } from './helpers.ts';

const motor = cargarClasificador();

describe('tabla de productos conocidos', () => {
  it('tiene versión y no pasa de 40 productos', () => {
    expect(VERSION_PRODUCTOS).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(PRODUCTOS_CONOCIDOS.length).toBeLessThanOrEqual(40);
    expect(new Set(PRODUCTOS_CONOCIDOS.map((p) => p.id)).size).toBe(PRODUCTOS_CONOCIDOS.length);
  });

  it.each(PRODUCTOS_CONOCIDOS.map((p) => [p.id, p] as const))('%s: claves vigentes, fuente y explicación', (_, p) => {
    expect(p.claves.length).toBeGreaterThan(0);
    for (const c of p.claves) expect(motor.lookup(c.clave), c.clave).not.toBeNull();
    if (p.tipo === 'aproximada') for (const c of p.claves) expect(c.porque, c.clave).toBeTruthy();
    if (p.vago) expect(p.ejemplo).toBeTruthy();
    expect(p.que.length).toBeGreaterThan(20);
    expect(p.fuente.nombre).toBeTruthy();
    expect(p.fuente.url).toMatch(/^https:\/\//);
  });

  it.each(PRODUCTOS_CONOCIDOS.map((p) => [p.id, p] as const))('%s: se reconoce por cada nombre', (_, p) => {
    for (const n of p.nombres.split('|')) expect(motor.classify(n.replace('*', '')).producto?.id, n).toBe(p.id);
  });
});

describe('urea para motores diésel', () => {
  it.each(['ADBLUE', 'UREA ADBLUE', 'ADBLUE UREA PORRON 20 L', 'UREA AUTOMOTRIZ A GRANEL', 'ARLA 32', 'SOLUCION DE UREA AL 32.5%', 'FLUIDO DEF 2.5 GAL'])('%s es aproximada y nunca fertilizante', (texto) => {
    const r = motor.classify(texto);
    expect(r.producto?.id).toBe('adblue');
    expect(r.aproximada).toBe(true);
    expect(r.general).toBeUndefined();
    expect(r.list.slice(0, 2).map((c) => c.code)).toEqual(['12352123', '25173700']);
    expect(r.list[0]?.score).toBeLessThanOrEqual(45);
    expect(r.list.slice(0, 3).some((c) => c.code.startsWith('1017'))).toBe(false);
  });

  it('la urea del campo sigue siendo fertilizante', () => {
    const r = motor.classify('UREA 46% FERTILIZANTE');
    expect(r.producto).toBeUndefined();
    expect(r.list[0]?.code).toBe('10171601');
  });
});
