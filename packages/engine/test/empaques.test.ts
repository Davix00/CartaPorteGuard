/**
 * «EMPAQUE de PRODUCTO» es el producto, aunque venga pegado o con faltas, salvo
 * que lo que siga sea el material o el uso del empaque.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generar, leerProductos } from '../scripts/empaques.ts';
import { cargarClasificador } from './helpers.ts';

const motor = cargarClasificador();
const primera = (q: string) => motor.classify(q, 1).list[0];

describe('el empaque no es el producto', () => {
  it.each([
    ['galón de anticongelante', '15121807'],
    ['galón de pintura', '31211500'],
    ['jabas de brocoli', '50402000'],
    ['caja master de sal de mesa', '50171551'],
    ['saco de de cemento', '30111601'],
    ['bolsa de playera polo', '53103000'],
    ['tarima de madera aserrada', '11121600'],
    ['caja de plástico molido', '11141602'],
  ])('%s', (texto, clave) => expect(primera(texto)?.code).toBe(clave));
});

describe('el empaque sí es el artículo', () => {
  it.each([
    ['tarima de madera', '24112701'],
    ['cubeta de plástico', '41121813'],
    ['caja de cartón', '24121503'],
    ['canasta de plástico', '24112006'],
    ['tambor de freno', '25171714'],
    ['pipa de fumar', '50211609'],
    ['juego de mesa', '60141102'],
    ['bolsa de papel', '24111502'],
  ])('%s', (texto, clave) => expect(primera(texto)?.code).toBe(clave));
});

describe('empaques mal escritos y palabras pegadas', () => {
  it.each([
    ['tamvor de aceite', '15121500'],
    ['totte de urea', '10171601'],
    ['caga de vino', '50202203'],
    ['tarima dde lechuga', '50404600'],
    ['tarimade haguarrás', '31211803'],
    ['filtrode aceite', '40161504'],
    ['volsá depapel', '24111502'],
    ['cavle deacero', '31151505'],
    ['sobre manilla', '44121503'],
    ['caja de sosacáustica 19 l', '12352316'],
    ['tuvo pvc hidraulico', '40171517'],
    ['gaz lp', '15111510'],
    ['pieza de res en canal', '50111513'],
  ])('%s', (texto, clave) => expect(primera(texto)?.code).toBe(clave));
});

it('si no se reconoce lo que trae, el porcentaje es bajo', () => {
  for (const t of ['supersaco de xyzwk', 'saco demortarcoat', 'tarima de qwertil']) expect(primera(t)?.score ?? 0, t).toBeLessThanOrEqual(45);
});

it('productos con empaque y faltas: al menos 95 % con clave aceptable y 97 % de las seguras', () => {
  const productos = leerProductos(readFileSync(new URL('productos.txt', import.meta.url), 'utf8'));
  // Otra semilla que la de `npm run banco:empaques`.
  const textos = generar(productos, 2, 2026);
  let bien = 0;
  let seguras = 0;
  let segurasBien = 0;
  let masSeguros = 0;
  for (const t of textos) {
    const r = primera(t.conFaltas);
    const ok = !!r && t.producto.claves.includes(r.code);
    if (ok) bien++;
    if (r && r.score >= 80) {
      seguras++;
      if (ok) segurasBien++;
    }
    if ((r?.score ?? 0) > (primera(t.limpio)?.score ?? 0)) masSeguros++;
  }
  expect(bien / textos.length).toBeGreaterThanOrEqual(0.95);
  expect(segurasBien / seguras).toBeGreaterThanOrEqual(0.97);
  expect(masSeguros / textos.length).toBeLessThanOrEqual(0.02);
}, 60_000);
