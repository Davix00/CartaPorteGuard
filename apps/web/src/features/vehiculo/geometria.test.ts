import type { DatosAutotransporte } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contar, geometria } from './geometria.ts';

const cat = JSON.parse(readFileSync(new URL('../../../public/data/autotransporte.json', import.meta.url), 'utf8')) as DatosAutotransporte;
const conEjes = cat.configAutotransporte.filter((c) => c.ejes !== null);

describe('dibujo del vehículo', () => {
  it.each(conEjes.map((c) => [c.clave, c] as const))('%s: ejes y llantas del catálogo', (clave, c) => {
    const g = geometria(clave);
    if (!g) throw new Error(`${clave} no tiene dibujo`);
    expect(contar(g).ejes).toBe(c.ejes);
    expect(c.llantasValores).toContain(contar(g).llantas);
  });

  it.each(conEjes.map((c) => [c.clave]))('%s: los ejes no se enciman ni se salen', (clave) => {
    const g = geometria(clave)!;
    const xs = g.unidades.flatMap((u) => u.ejes.map((e) => e.x)).sort((a, b) => a - b);
    expect(xs[0]).toBeGreaterThan(12);
    expect(xs.at(-1)).toBeLessThan(g.ancho - 12);
    xs.slice(1).forEach((x, i) => expect(x - xs[i]!).toBeGreaterThanOrEqual(22));
  });

  it('la camioneta con rueda trasera doble también suma las llantas de C2', () => {
    expect(contar(geometria('C2', true)!)).toEqual({ ejes: 2, llantas: 6 });
  });

  it('la camioneta con remolque aparte dibuja uno, sin sumar sus ejes', () => {
    const g = geometria('VL', true, true)!;
    expect(g.unidades.map((u) => u.tipo)).toEqual(['camioneta', 'remolque']);
    expect(contar(g)).toEqual({ ejes: 2, llantas: 4 });
  });

  it('sin dibujo para grúas y claves sin ejes', () => {
    expect(geometria('GPLUTA')).toBeNull();
    expect(geometria('OTROEVGP')).toBeNull();
  });
});
