/** Pruebas unitarias de normalización, ortografía y reglas del motor. */
import { describe, expect, it } from 'vitest';
import { atributosXml, confianza, fold, lev, mpInfo, stem, toks } from '../src/index.ts';
import { cargarClasificador } from './helpers.ts';

describe('normalización', () => {
  it('fold quita acentos y pasa a minúsculas', () => {
    expect(fold('VÁLVULA Ñandú Ü')).toBe('valvula nandu u');
    expect(fold(null)).toBe('');
  });

  it('stem reduce plurales', () => {
    expect(stem('luces')).toBe('luz');
    expect(stem('mangueras')).toBe('manguera');
    expect(stem('valvulas')).toBe('valvula');
    expect(stem('motores')).toBe('motor');
  });

  it('toks ignora números, medidas, relleno y marcas', () => {
    expect(toks('KIT AMORTIGUADOR DELANTERO P/ KENWORTH 12MM (CE)')).toEqual(['amortiguador']);
    expect(toks('Valv. de aire', false)).toEqual(['valvula', 'aire']);
    expect(toks('FILTRO FLEETGUARD', true)).toEqual(['filtro', 'fleetguard']);
  });

  it('una palabra como "constructor" no choca con Object.prototype', () => {
    expect(toks('constructor')).toEqual(['constructor']);
    expect(() => cargarClasificador().classify('CONSTRUCTOR DE PRUEBA')).not.toThrow();
  });
});

describe('ortografía', () => {
  it('lev con corte', () => {
    expect(lev('mangera', 'manguera', 2)).toBe(1);
    expect(lev('abc', 'xyz', 1)).toBe(2);
  });

  it('corregir una palabra después de la pieza no cambia la pieza', () => {
    const r = cargarClasificador().classify('FILTRO AIRE MANGERA');
    expect(r.list[0]?.code).toBe('40161505');
  });

  it('la corrección recordada da el mismo resultado que la primera vez', () => {
    const motor = cargarClasificador();
    const primera = motor.classify('MANGERA DE AIRE 1/2', 20);
    expect(primera.fixes).toEqual([['mangera', 'manguera']]);
    expect(JSON.stringify(motor.classify('MANGERA DE AIRE 1/2', 20))).toBe(JSON.stringify(primera));
    expect(motor.classify('MANGERA HIDRAULICA').fixes).toEqual([['mangera', 'manguera']]);
    expect(motor.classify('OVEROL DE MEZCLILLA').fixes).toEqual(motor.classify('OVEROL DE MEZCLILLA').fixes);
  });

  it('respeta las palabras protegidas (KNOWN)', () => {
    const r = cargarClasificador().classify('GATA HIDRAULICA 20 TON');
    expect(r.fixes).toEqual([]);
    expect(r.tokens[0]).toBe('gata');
  });
});

describe('reglas', () => {
  it('sin tokens útiles no hay candidatas', () => {
    expect(cargarClasificador().classify('PZA 3/4 12MM').list).toEqual([]);
  });

  it('las claves forzadas siempre se evalúan', () => {
    const r = cargarClasificador().classify('AMORTIGUADOR DELANTERO', 80, '10101501');
    expect(r.list.some((x) => x.code === '10101501')).toBe(true);
  });

  it('el puntaje está entre 1 y 99 y la lista viene ordenada', () => {
    const { list } = cargarClasificador().classify('VALVULA DE FRENO', 20);
    for (const x of list) {
      expect(x.score).toBeGreaterThanOrEqual(1);
      expect(x.score).toBeLessThanOrEqual(99);
    }
    for (let i = 1; i < list.length; i++) expect((list[i - 1] as { score: number }).score).toBeGreaterThanOrEqual((list[i] as { score: number }).score);
  });

  it('lookup y headOf', () => {
    const m = cargarClasificador();
    expect(m.lookup('25172003')?.desc).toBe('Amortiguadores para camiones');
    expect(m.lookup('99999999')).toBeNull();
    expect(m.headOf('BOLSA DE AIRE 1R14')).toBe('bolsa aire');
    expect(m.size).toBe(48757);
  });
});

describe('material peligroso', () => {
  it('mpInfo y atributos XML', () => {
    expect(mpInfo('1').tono).toBe('error');
    expect(mpInfo('0,1').tono).toBe('advertencia');
    expect(mpInfo('0').tono).toBe('ok');
    expect(atributosXml('25172003', '0')).toBe('BienesTransp="25172003"');
    expect(atributosXml('31211507', '0,1')).toBe('BienesTransp="31211507" MaterialPeligroso="No"');
    expect(atributosXml('12345678', '1')).toBe('BienesTransp="12345678" MaterialPeligroso="Sí" CveMaterialPeligroso="" Embalaje=""');
  });

  it('confianza', () => {
    expect(confianza(80).nivel).toBe('Alta');
    expect(confianza(60).nivel).toBe('Media');
    expect(confianza(59).tono).toBe('error');
  });
});
