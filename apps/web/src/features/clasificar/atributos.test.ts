import { atributosXml } from '@ccp/engine';
import { describe, expect, it } from 'vitest';
import { armarAtributosXml, requiereDatosPeligroso } from './atributos.ts';

describe('armarAtributosXml', () => {
  it('"0": solo BienesTransp, sin MaterialPeligroso', () => {
    const a = armarAtributosXml({ clave: '25172709', mp: '0', peligroso: 'si', cveMaterial: '1950', embalaje: '4G' });
    expect(a).toEqual({ texto: 'BienesTransp="25172709"', materialPeligroso: null, faltantes: [] });
  });

  it('"0,1" sin marcar como peligroso: MaterialPeligroso="No" (evita CP155)', () => {
    const a = armarAtributosXml({ clave: '31211507', mp: '0,1' });
    expect(a.texto).toBe('BienesTransp="31211507" MaterialPeligroso="No"');
    expect(a.materialPeligroso).toBe('No');
    expect(a.faltantes).toEqual([]);
  });

  it('"0,1" peligroso: Sí con clave ONU y embalaje', () => {
    const a = armarAtributosXml({ clave: '31211507', mp: '0,1', peligroso: 'si', cveMaterial: '1950', embalaje: '4G' });
    expect(a.texto).toBe('BienesTransp="31211507" MaterialPeligroso="Sí" CveMaterialPeligroso="1950" Embalaje="4G"');
    expect(a.faltantes).toEqual([]);
  });

  it('"1": siempre Sí; avisa lo que falta y lo deja vacío', () => {
    const a = armarAtributosXml({ clave: '15101514', mp: '1', peligroso: 'no', cveMaterial: '1203' });
    expect(a.texto).toBe('BienesTransp="15101514" MaterialPeligroso="Sí" CveMaterialPeligroso="1203" Embalaje=""');
    expect(a.materialPeligroso).toBe('Sí');
    expect(a.faltantes).toEqual(['Embalaje']);
    expect(armarAtributosXml({ clave: '15101514', mp: '1' }).faltantes).toEqual(['CveMaterialPeligroso', 'Embalaje']);
  });

  it('sin selección coincide con el botón del original (atributosXml del motor)', () => {
    for (const mp of ['0', '0,1', '1']) expect(armarAtributosXml({ clave: '25172003', mp }).texto).toBe(atributosXml('25172003', mp));
  });

  it('escapa comillas y < > & en los valores', () => {
    expect(armarAtributosXml({ clave: '1', mp: '1', cveMaterial: 'a"b', embalaje: '<&>' }).texto).toContain('CveMaterialPeligroso="a&quot;b" Embalaje="&lt;&amp;&gt;"');
  });
});

describe('requiereDatosPeligroso', () => {
  it('solo con "1" o con "0,1" marcado como peligroso', () => {
    expect(requiereDatosPeligroso('1')).toBe(true);
    expect(requiereDatosPeligroso('0,1')).toBe(false);
    expect(requiereDatosPeligroso('0,1', 'si')).toBe(true);
    expect(requiereDatosPeligroso('0', 'si')).toBe(false);
  });
});
