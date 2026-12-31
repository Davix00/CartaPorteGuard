/**
 * Cuándo el revisor de XML avisa de la clave y cuándo se calla. El conjunto
 * completo está en avisos.csv y se mide con `npm run banco:avisos`.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { crearAvisador, filasAvisos, type Aviso } from '../scripts/avisos.ts';
import { MERCANCIAS } from '../src/data/mercancias.ts';
import { clavesEquivalentes } from '../src/data/equivalentes.ts';
import * as motor from '../src/index.ts';
import { seContradicen } from '../src/index.ts';
import { cargarClasificador, DATA_DIR } from './helpers.ts';

const avisa = crearAvisador(motor, DATA_DIR);
const clasificador = cargarClasificador();
const clave = (c: string) => {
  const r = clasificador.lookup(c);
  if (!r) throw new Error(`${c} no está en el catálogo`);
  return r;
};

const CASOS: [texto: string, actual: string, aviso: Aviso][] = [
  // Errores claros.
  ['TAMBOR DE FRENO', '25171903', 'equivocada'],
  ['BOLSA DE AIRE PARA SUSPENSION', '25172003', 'equivocada'],
  ['RONDANA PLANA', '25171700', 'equivocada'],
  ['RONDANA', '25171700', 'equivocada'],
  // Nunca una más general.
  ['AJUSTADOR DE FRENO', '25171707', 'nada'],
  ['REMACHE', '31162211', 'nada'],
  ['MANGUERA DE AIRE', '40142002', 'nada'],
  ['CAMARA DE FRENO', '25171717', 'nada'],
  // La general vale; hay una más específica.
  ['TAMBOR DE FRENO', '25171700', 'especifica'],
  ['BALERO CONICO', '31171500', 'especifica'],
  ['FARO', '25172900', 'especifica'],
  // La clave del sistema que dice el texto.
  ['MANGUERA PARA CAMARA DE FRENO', '25171700', 'especifica'],
  ['ROTOCHAMBER DE FRENO', '25171700', 'nada'],
  ['LLANTA PARA EJE DE TRACCION', '25173800', 'equivocada'],
  // El aceite de motor no es una pieza del motor.
  ['ACEITE PARA MOTOR 15W40', '26101700', 'equivocada'],
  // Se llama igual, pero en un camión es otra cosa.
  ['RADIADOR PARA TRACTOCAMION', '40101801', 'equivocada'],
  ['RADIADOR DE MOTOR', '40101801', 'equivocada'],
  ['RADIADOR PARA OFICINA', '40101801', 'nada'],
  ['TAMBOR DE FRENO', '60131405', 'equivocada'],
  ['ESPEJO PARA TRACTOCAMION', '56101504', 'equivocada'],
  // Los nombres que valen igual en un camión que en otra máquina no se marcan.
  ['EMBRAGUE PARA TRACTOCAMION', '31163000', 'nada'],
  ['VALVULA PARA TRACTOCAMION', '40141600', 'nada'],
  // «Chamber» es la cámara de freno.
  ['MANGUERA PARA CHAMBER', '25171700', 'nada'],
  ['MANGUERA PARA ROTOCHAMBER', '25171700', 'nada'],
  ['MANGUERA PARA MAXI CHAMBER', '25171700', 'nada'],
  // La manita une las líneas de freno del tractor y el remolque.
  ['MANITA DE ACOPLE', '25171716', 'nada'],
  ['MANITA DE AIRE PARA FRENO DE REMOLQUE', '25171716', 'nada'],
  ['MANITA DE ACOPLE', '25171700', 'nada'],
  ['MANITA DE ACOPLE', '25172504', 'equivocada'],
  ['MANGUERA PARA AGUA', '25171716', 'equivocada'],
  // Lo mismo con otro nombre.
  ['WINCHE PARA CARGA', '24101608', 'nada'],
  ['CABRESTANTE PARA CARGA', '24101608', 'nada'],
  ['WINCHE PARA CARGA', '24101651', 'nada'],
];

describe('avisos de clave en el XML', () => {
  it.each(CASOS)('%s con %s → %s', (texto, actual, aviso) => expect(avisa(texto, actual)).toBe(aviso));

  it('el banco de avisos no baja', () => {
    const filas = filasAvisos(readFileSync(new URL('avisos.csv', import.meta.url), 'utf8'));
    expect(filas.length).toBeGreaterThanOrEqual(150);
    const dio = filas.map((f) => ({ f, d: avisa(f.descripcion, f.clave) }));
    const claros = dio.filter(({ f }) => f.esperado[0] === 'equivocada');
    expect(claros.filter(({ d }) => d === 'equivocada').length).toBeGreaterThanOrEqual(74);
    expect(dio.filter(({ f, d }) => f.esperado[0] !== 'equivocada' && d === 'equivocada').length).toBeLessThanOrEqual(3);
  });
});

describe('la misma pieza con claves distintas', () => {
  const choca = (texto: string, a: string, b: string) => seContradicen({ descripcion: texto, clave: clave(a) }, { descripcion: texto, clave: clave(b) });
  it('no choca con la general, con un sinónimo ni con la del sistema', () => {
    expect(choca('TAMBOR DE FRENO', '25171700', '25171714')).toBe(false);
    expect(choca('WINCHE PARA CARGA', '24101608', '24101651')).toBe(false);
    expect(choca('MANGUERA PARA CAMARA DE FRENO', '25171700', '40142002')).toBe(false);
  });
  it('choca si son cosas distintas', () => {
    expect(choca('AMORTIGUADOR', '25172504', '25172003')).toBe(true);
    expect(choca('TAMBOR DE FRENO', '25171903', '25171714')).toBe(true);
  });
});

it('los pares «A=B» de mercancias.ts están en equivalentes.ts', () => {
  const pares = MERCANCIAS.flatMap(([, claves, reglas]) => [claves, ...(reglas ?? []).map(([, c]) => c)]).flatMap((c) => c.split(' ').filter((x) => x.includes('=')));
  expect(pares.length).toBeGreaterThan(0);
  for (const p of pares) {
    const [a = '', ...otras] = p.replace('?', '').split('=');
    for (const b of otras) expect(clavesEquivalentes(a, b), p).toBe(true);
  }
});
