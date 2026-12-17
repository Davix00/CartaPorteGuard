import { Clasificador, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { correccionesLegibles, legible, motivoSinResultados, otrosTerminos, resumenParaLector } from './lectura.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const motor = new Clasificador(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));

describe('legible', () => {
  it('devuelve el tramo original cuando la pieza son varias palabras', () => {
    const q = 'BOLSA DE AIRE PARA SUSPENSIÓN 1R14';
    const r = motor.classify(q);
    expect(r.head).toEqual(['bolsa', 'aire']);
    expect(legible(r.head, q, r.fixes)).toBe('bolsa de aire');
  });

  it('conserva acentos y quita plurales del motor solo en la raíz interna', () => {
    expect(legible(['suspension'], 'Suspensión neumática')).toBe('suspensión');
    expect(legible(['cabl'], 'CABLE DE ACELERADOR')).toBe('cable');
  });

  it('muestra la palabra corregida, no la mal escrita', () => {
    const q = 'MORTIGUADOR DELANTERO';
    const r = motor.classify(q);
    expect(legible(r.head, q, r.fixes)).toBe('amortiguador');
    expect(correccionesLegibles(r, q)).toEqual([['mortiguador', 'amortiguador']]);
  });

  it('expande abreviaturas conocidas', () => {
    expect(legible(['amortiguador'], 'AMORT DEL')).toBe('amortiguador');
  });

  it('si no encuentra la raíz en el texto, la devuelve tal cual', () => {
    expect(legible(['xyz'], 'otra cosa')).toBe('xyz');
    expect(legible([], 'algo')).toBe('');
  });
});

describe('otrosTerminos y motivoSinResultados', () => {
  it('separa la pieza de las demás palabras', () => {
    const r = motor.classify('PINTURA EN AEROSOL NEGRO');
    expect(otrosTerminos(r)).toEqual(['aerosol']);
  });

  it('distingue "no leí nada" de "no hay coincidencias"', () => {
    expect(motivoSinResultados(motor.classify('KIT 123 FREIGHTLINER'))).toBe('sin-palabras');
    const r = motor.classify('xyzzy qwerty');
    expect(r.list).toHaveLength(0);
    expect(motivoSinResultados(r)).toBe('sin-coincidencias');
  });
});

describe('resumenParaLector', () => {
  it('lee la clave dígito por dígito y menciona las demás', () => {
    expect(resumenParaLector({ code: '25172709', desc: 'Aire acondicionado vehicular', score: 95 }, 'Alta', 7)).toBe(
      'Clave sugerida 2 5 1 7 2 7 0 9: Aire acondicionado vehicular. Compatibilidad 95 %, confianza alta. Hay 7 claves posibles más.',
    );
    expect(resumenParaLector({ code: '1', desc: 'X', score: 50 }, 'Baja', 1)).toContain('Hay 1 clave posible más.');
    expect(resumenParaLector({ code: '1', desc: 'X', score: 50 }, 'Baja', 0)).not.toContain('Hay');
  });
});
