/** Combustibles, lubricantes y fluidos: claves, material peligroso y contraejemplos (refacciones que mencionan un combustible). */
import { describe, expect, it } from 'vitest';
import { DICCIONARIO, ONU_SUGERIDA, onuSugeridas } from '../src/index.ts';
import type { DatosPeligrosos, FilaCatalogo } from '../src/index.ts';
import { cargarClasificador, leerJson } from './helpers.ts';

const catalogo = new Map(leerJson<FilaCatalogo[]>('catalogo.json').map((f) => [f[0], f]));
const peligrosos = new Map(leerJson<DatosPeligrosos>('peligrosos.json').mp.map(([clave, , clase]) => [clave, clase]));

function primera(descripcion: string) {
  const r = cargarClasificador().classify(descripcion, 8);
  const p = r.list[0];
  if (!p) throw new Error(`sin candidatas para "${descripcion}"`);
  return p;
}

describe('diccionario', () => {
  it('todas sus claves existen y están vigentes en c_ClaveProdServCP', () => {
    const faltan = DICCIONARIO.flatMap((e) => [...(e.d ?? []), ...(e.r ?? []).map(([, c]) => c), ...(e.x ?? [])].filter((c) => !catalogo.has(c)).map((c) => `${e.k[0]} → ${c}`));
    expect(faltan).toEqual([]);
  });

  it('el diccionario publicado (diccionario.json) está al día con diccionario.ts', () => {
    expect(JSON.stringify(leerJson('diccionario.json'))).toBe(JSON.stringify(DICCIONARIO));
  });
});

describe('claves ONU sugeridas', () => {
  const esperadas: [clave: string, onu: string[], clase: string][] = [
    ['15101505', ['1202'], '3'],
    ['15101513', ['1202'], '3'],
    ['15101509', ['1202'], '3'],
    ['15101514', ['1203'], '3'],
    ['15101515', ['1203'], '3'],
    ['15111510', ['1075'], '2.1'],
    ['15111501', ['1978', '1075'], '2.1'],
    ['15111505', ['1011', '1075'], '2.1'],
    ['15101502', ['1223'], '3'],
    ['15101504', ['1863'], '3'],
  ];

  it.each(esperadas)('%s → %j (clase %s)', (clave, onu, clase) => {
    expect(onuSugeridas(clave)).toEqual(onu);
    for (const c of onu) expect(peligrosos.get(c)).toBe(clase);
  });

  it('solo para claves que c_ClaveProdServCP marca como material peligroso', () => {
    expect(ONU_SUGERIDA.size).toBe(esperadas.length);
    for (const [clave, onu] of ONU_SUGERIDA) {
      expect(catalogo.get(clave)?.[3]).toBe('1');
      for (const c of onu) expect(peligrosos.has(c)).toBe(true);
    }
  });

  it('aceites, grasas, lubricantes, anticongelante, aditivos y combustóleo no llevan número ONU', () => {
    for (const clave of ['15121501', '15121504', '15121520', '15121902', '15121807', '15111700', '15101702']) {
      expect(catalogo.get(clave)?.[3]).toBe('0');
      expect(onuSugeridas(clave)).toEqual([]);
    }
  });
});

/** [descripción, clave esperada]: combustibles (material peligroso "1"). */
const COMBUSTIBLES: [string, string][] = [
  ['DIESEL', '15101505'],
  ['DIÉSEL', '15101505'],
  ['DIESEL AUTOMOTRIZ', '15101505'],
  ['DIESEL MARINO', '15101509'],
  ['GASOLINA', '15101514'],
  ['GASOLINA MAGNA', '15101514'],
  ['GASOLINA PREMIUM', '15101515'],
  ['GASOLINA REGULAR 87 OCTANOS', '15101514'],
  ['GAS LP', '15111510'],
  ['GAS L.P.', '15111510'],
  ['GAS LICUADO DE PETROLEO', '15111510'],
  ['PROPANO', '15111501'],
  ['BUTANO', '15111505'],
  ['TURBOSINA', '15101504'],
  ['COMBUSTIBLE PARA AVIACION', '15101504'],
  ['JET A1', '15101504'],
  ['KEROSENO', '15101502'],
  ['QUEROSENO', '15101502'],
  // Errores de dedo
  ['DISEL', '15101505'],
  ['DIECEL', '15101505'],
  ['GASOLNA', '15101514'],
  ['GAZOLINA PREMIUN', '15101515'],
  ['GAS L P', '15111510'],
  ['PROPNO', '15111501'],
  ['TURVOSINA', '15101504'],
  ['JET A-1', '15101504'],
  ['KEROSENE', '15101502'],
  ['QUEROCENO', '15101502'],
  // Con presentación
  ['DIESEL EN TAMBOR DE 200 L', '15101505'],
  ['TAMBOR DE 200 L DE DIESEL', '15101505'],
  ['PIPA DE DIESEL 20000 L', '15101505'],
  ['DIESEL PIPA 10000 LTS', '15101505'],
  ['GASOLINA MAGNA PIPA', '15101514'],
  ['PIPA DE GAS LP', '15111510'],
  ['GAS LP CILINDRO 30 KG', '15111510'],
  ['TURBOSINA EN TAMBOR DE 200 L', '15101504'],
];

/** [descripción, clave esperada]: lubricantes y fluidos (material peligroso "0" según el catálogo). */
const NO_PELIGROSOS: [string, string][] = [
  ['COMBUSTOLEO', '15101702'],
  ['COMBUSTÓLEO', '15101702'],
  ['CONBUSTOLEO', '15101702'],
  ['ACEITE PARA MOTOR 15W40', '15121501'],
  ['ACEITE PARA MOTOR 15W-40', '15121501'],
  ['ACEITE HIDRAULICO', '15121504'],
  ['ACIETE HIDRAULICO', '15121504'],
  ['ACEITE HIDRUALICO', '15121504'],
  ['LUBRICANTE', '15121520'],
  ['LUBRICATE', '15121520'],
  ['GRASA LUBRICANTE', '15121902'],
  ['GRAZA LUBRICANTE', '15121902'],
  ['ANTICONGELANTE', '15121807'],
  ['ANTICONJELANTE', '15121807'],
  ['ADITIVO PARA DIESEL', '15111700'],
  ['ADITIVO PARA DISEL', '15111700'],
  ['ACEITE PARA MOTOR 15W40 CUBETA 19 L', '15121501'],
  ['CUBETA 19 L ACEITE HIDRAULICO', '15121504'],
  ['ACEITE HIDRAULICO TAMBOR DE 200 L', '15121504'],
  ['TAMBOR DE 200 L ACEITE PARA MOTOR 15W40', '15121501'],
  ['GRASA LUBRICANTE CUBETA 19 KG', '15121902'],
  ['LUBRICANTE GARRAFA 5 L', '15121520'],
  ['ANTICONGELANTE GARRAFA 4 L', '15121807'],
  ['GARRAFA DE ANTICONGELANTE', '15121807'],
];

describe('combustibles', () => {
  it.each(COMBUSTIBLES)('%s → %s, material peligroso y con número ONU', (descripcion, clave) => {
    const p = primera(descripcion);
    expect(p.code).toBe(clave);
    expect(p.mp).toBe('1');
    expect(p.puntos).toBeGreaterThanOrEqual(70);
    expect(onuSugeridas(p.code).length).toBeGreaterThan(0);
  });

  it('la clave del combustible gana con claridad a "Motores diesel" y "Control electrónico de motor"', () => {
    for (const d of ['DIESEL', 'GASOLINA']) {
      const [a, b] = cargarClasificador().classify(d, 8).list;
      expect(a?.code.startsWith('1510')).toBe(true);
      expect(b?.code.startsWith('1510')).toBe(true);
    }
  });
});

describe('lubricantes y fluidos', () => {
  it.each(NO_PELIGROSOS)('%s → %s, sin material peligroso', (descripcion, clave) => {
    const p = primera(descripcion);
    expect(p.code).toBe(clave);
    expect(p.mp).toBe('0');
    expect(p.puntos).toBeGreaterThanOrEqual(70);
  });
});

/** [descripción, clave esperada]: refacciones, equipos y otros productos que mencionan un combustible o un envase. */
const CONTRAEJEMPLOS: [string, string][] = [
  ['FILTRO DE DIESEL', '40161513'],
  ['FILTRO DE GASOLINA', '40161513'],
  ['BOMBA DE GASOLINA', '40151532'],
  ['BOMBA DE DIESEL', '40151532'],
  ['TANQUE DE GAS', '24111800'],
  ['TANQUE DE GAS LP', '24111800'],
  ['TANQUE DE DIESEL', '25172406'],
  ['TAPON DE TANQUE DE DIESEL', '25172408'],
  ['ACEITE DE COCINA', '50151513'],
  ['ACEITE VEGETAL COMESTIBLE', '50151513'],
  ['ACEITE DE OLIVA', '50151513'],
  ['MOTOR DIESEL', '26101504'],
  ['INYECTOR DIESEL', '26101740'],
  ['SENSOR DE NIVEL DE DIESEL', '41111900'],
  ['MANGUERA PARA GASOLINA', '40142000'],
  ['REGULADOR PARA GAS LP', '40142201'],
  ['MONTACARGAS DE GAS LP', '24101602'],
  ['MEDIDOR DE GASOLINA', '41113634'],
  ['TAMBOR DE FRENO', '25171714'],
  ['FILTRO DE ACEITE', '40161504'],
  ['BOMBA DE ACEITE', '40151524'],
  ['LAMPARA DE QUEROSENO', '39111609'],
  ['CUBETA DE PLASTICO 19 L', '41121813'],
];

describe('contraejemplos: no se vuelven combustible ni lubricante', () => {
  it.each(CONTRAEJEMPLOS)('%s → %s', (descripcion, clave) => {
    const p = primera(descripcion);
    expect(p.code).toBe(clave);
    expect(p.code).not.toMatch(/^151[01]/);
    expect(onuSugeridas(p.code)).toEqual([]);
  });

  it('el aceite de cocina no es lubricante', () => {
    for (const d of ['ACEITE DE COCINA', 'ACEITE VEGETAL COMESTIBLE', 'ACEITE DE OLIVA']) expect(primera(d).code).not.toMatch(/^1512/);
  });

  it('el fluido para escape diésel (urea) y el gas natural no son diésel ni gas LP', () => {
    expect(primera('DIESEL EXHAUST FLUID').code).not.toBe('15101505');
    expect(primera('GAS NATURAL LICUADO').code).not.toBe('15111510');
    expect(primera('JET SKI').code).not.toBe('15101504');
  });

  it('una descripción larga con muchos números no traba las reglas de combustible', () => {
    const larga = `MOTOR ${'1/2 - 3 '.repeat(500)}DIESEL`;
    const t0 = performance.now();
    expect(primera(larga).code).not.toMatch(/^151[01]/);
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});
