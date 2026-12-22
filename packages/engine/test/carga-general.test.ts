/**
 * Regresión pública de carga general: casos escritos a mano desde las
 * descripciones del catálogo, con marcas inventadas. Cubre lo que el banco de
 * pruebas local (scripts/banco.ts) mide a gran escala.
 */
import { describe, expect, it } from 'vitest';
import { empatadas, PUNTOS_EMPATE, sumaPuntos } from '../src/index.ts';
import { NOMBRES_COMUNES } from '../src/data/nombres-comunes.ts';
import { cargarClasificador } from './helpers.ts';

const motor = cargarClasificador();
const top = (q: string) => motor.classify(q).list[0];
const desc = (clave: string) => motor.lookup(clave)?.desc;

describe('texto idéntico al catálogo', () => {
  it.each(['Leche en polvo', 'Cemento', 'Pollo, procesado con aditivos', 'Pollo, procesado sin aditivos', 'Ácido muriático', 'Papel higiénico', 'Hidróxido de sodio', 'Muebles'])('%s va primero', (q) => {
    for (const texto of [q, q.toUpperCase(), q.normalize('NFD').replace(/\p{M}/gu, '')]) {
      const c = top(texto);
      expect(c?.desc).toBe(q);
      expect(c?.score).toBe(99);
    }
  });
});

describe('claves hermanas: decide la palabra que las distingue', () => {
  it.each([
    ['POLLO PROCESADO SIN ADITIVOS CHARCA 10 KG', '50112010'],
    ['POLLO PROCESADO CON ADITIVOS CHARCA 10 KG', '50112011'],
    ['TARIMAS DE PLASTICO', '24112702'],
    ['TARIMAS DE MADERA', '24112701'],
    ['BLOQUES DE CONCRETO', '30131502'],
    ['VARILLAS DE ALUMINIO', '30102406'],
  ])('%s', (q, clave) => expect(top(q)?.code).toBe(clave));
});

describe('la marca y el ruido no cambian el artículo', () => {
  it.each([
    ['ZURBENTA LECHE EN POLVO 900 G', '50131704'],
    ['Cemento gris Zurbenta saco 50 kg', '30111601'],
    ['TRIMOLEX MESA DE COMEDOR 6 PERSONAS ENTREGA A DOMICILIO', '56101543'],
    ['PAPEL HIGIENICO ZURBENTA PAQUETE CON 12 ROLLOS', '14111704'],
  ])('%s', (q, clave) => expect(top(q)?.code).toBe(clave));
});

describe('carga general: lo que la gente escribe', () => {
  it.each([
    ['arroz', '50221101'],
    ['leche', '50131706'],
    ['triplay', '11122001'],
    ['acido sulfurico', '12352301'],
    ['alimento para ganado', '10121500'],
    ['sosa caustica', '12352316'],
    ['Arroz blanco en costal 50 kg', '50221101'],
    ['Ácido sulfúrico 98 % en tambor', '12352301'],
    ['cloro', '47131807'],
    ['grava', '11111611'],
    ['celulares', '43191501'],
    ['refrigerador', '52141501'],
    ['lavadora', '52141601'],
  ])('%s', (q, clave) => {
    const c = top(q);
    expect(c?.code).toBe(clave);
    expect(c?.score).toBeGreaterThanOrEqual(60);
  });

  it('el producto antes que el equipo que lo nombra', () => {
    expect(top('leche')?.desc).not.toMatch(/analizador|probador/i);
    expect(top('cerveza')?.code).toBe('50202201');
    expect(top('caja de jeringas')?.desc).toMatch(/^jeringas/i);
  });

  it('cada nombre común apunta a una clave vigente y la encuentra', () => {
    for (const [clave, nombres] of NOMBRES_COMUNES) {
      expect(desc(clave), clave).toBeDefined();
      for (const n of nombres) expect(top(n)?.code, n).toBe(clave);
    }
  });
});

describe('ortografía e inglés', () => {
  it.each([
    ['VARILA DE ACERO', '30102404', 'varilla'],
    ['CEMNETO GRIS', '30111601', 'cemento'],
  ])('%s se corrige', (q, clave, corregida) => {
    const r = motor.classify(q);
    expect(r.list[0]?.code).toBe(clave);
    expect(r.fixes.map(([, b]) => b)).toContain(corregida);
  });

  it('una palabra corta sin contexto no se corrige a otra cosa', () => {
    expect(motor.classify('sosa').fixes).toEqual([]);
  });

  it.each([
    ['WHOLE MILK POWDER BAG', '50131704'],
    ['WHEELCHAIR STANDARD', '42192210'],
  ])('%s', (q, clave) => expect(top(q)?.code).toBe(clave));
});

describe('sin información no se inventa una clave', () => {
  it.each(['', '   ', '12345', 'COD 2202', 'REF. 55-2384', 'asdfgh qwerty', '!!! ???'])('«%s» no devuelve nada', (q) => {
    expect(motor.classify(q).list).toEqual([]);
  });
});

describe('porcentaje y empates', () => {
  it('entre todas las claves no suman más de 100 % y no dependen de cuántas se pidan', () => {
    for (const q of ['galletas', 'medicamentos', 'pollo', 'mueble de madera', 'balata trasera', 'leche entera']) {
      const lista = motor.classify(q, 80).list;
      expect(lista.reduce((s, c) => s + c.score, 0) - lista.length, q).toBeLessThanOrEqual(100);
      expect(motor.classify(q, 3).list.map((c) => c.score)).toEqual(lista.slice(0, 3).map((c) => c.score));
    }
  });

  it('avisa del empate cuando el texto no alcanza para decidir', () => {
    const lista = motor.classify('galletas').list;
    const empate = empatadas(lista);
    expect(empate.length).toBeGreaterThan(0);
    for (const c of empate) expect(sumaPuntos((lista[0] as (typeof lista)[0]).parts) - sumaPuntos(c.parts)).toBeLessThan(PUNTOS_EMPATE);
    expect(lista[0]?.score).toBeLessThanOrEqual(50);
    expect(empatadas(motor.classify('Leche en polvo').list)).toEqual([]);
    expect(empatadas([])).toEqual([]);
  });

  it('si el nombre del artículo no aparece, nunca es confianza media o alta', () => {
    expect(top('REFACCIONES USADAS')?.score ?? 0).toBeLessThanOrEqual(40);
  });
});
