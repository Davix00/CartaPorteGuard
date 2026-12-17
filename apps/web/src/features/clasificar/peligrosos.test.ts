import type { DatosPeligrosos } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { esExplosivo, filtrarEmbalajes, terminosParaSugerir, unirSinRepetir } from './peligrosos.ts';

const datos = JSON.parse(readFileSync(new URL('../../../public/data/peligrosos.json', import.meta.url), 'utf8')) as DatosPeligrosos;

describe('filtrarEmbalajes', () => {
  it('sin texto devuelve todo c_TipoEmbalaje', () => {
    expect(filtrarEmbalajes(datos.emb, '')).toHaveLength(datos.emb.length);
  });

  it('busca por clave o descripción sin acentos ni mayúsculas', () => {
    expect(filtrarEmbalajes(datos.emb, '4g').map((e) => e.clave)).toEqual(['4G']);
    const plastico = filtrarEmbalajes(datos.emb, 'PLASTICO');
    expect(plastico.length).toBeGreaterThan(3);
    expect(plastico.every((e) => /plástico/i.test(e.descripcion) || /plastico/i.test(e.descripcion))).toBe(true);
    expect(filtrarEmbalajes(datos.emb, 'zzz')).toEqual([]);
  });
});

describe('esExplosivo', () => {
  it('clase 1.x es explosivo; 2, 3 o 9 no', () => {
    expect(esExplosivo('1.1D')).toBe(true);
    expect(esExplosivo('1')).toBe(true);
    expect(esExplosivo('2')).toBe(false);
    expect(esExplosivo('2.2')).toBe(false);
    expect(esExplosivo('9')).toBe(false);
    expect(esExplosivo('')).toBe(false);
  });
});

describe('sugerencias de material peligroso', () => {
  it('toma palabras útiles del artículo, sin repetir, máximo 3', () => {
    expect(terminosParaSugerir(['pintura', 'aerosol', 'pintura', 'gas', 'lata', 'spray'])).toEqual(['pintura', 'aerosol', 'lata']);
  });

  it('une búsquedas sin repetir claves', () => {
    const a = { clave: '1950', descripcion: 'AEROSOLES', clase: '2' };
    const b = { clave: '1263', descripcion: 'PINTURAS', clase: '3' };
    expect(unirSinRepetir([[a, b], [b, a]], 10)).toEqual([a, b]);
    expect(unirSinRepetir([[a, b]], 1)).toEqual([a]);
  });
});
