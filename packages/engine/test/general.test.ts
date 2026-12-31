/** «Descripción demasiado general»: los tres niveles, elegir un uso y lo que no debe caer aquí. */
import { describe, expect, it } from 'vitest';
import { MAX_USOS } from '../src/classify/general.ts';
import { familiaDe } from '../src/data/familias.ts';
import { consejoGeneral, EJEMPLO_DE_OTRO, fraseGeneral, IndiceConfirmaciones, llaveConfirmacion, type DescripcionGeneral } from '../src/index.ts';
import { cargarClasificador } from './helpers.ts';

const motor = cargarClasificador();
const general = (texto: string): DescripcionGeneral => {
  const g = motor.classify(texto).general;
  if (!g) throw new Error(`«${texto}» no salió general`);
  return g;
};

describe('nivel 1: se conoce el producto', () => {
  it.each(['GOMITAS PARA MANITA', 'GOMITA P/MANITA', 'GOMAS DE MANITAS ROJA Y AZUL'])('%s', (texto) => {
    const g = general(texto);
    expect(g.nivel).toBe('conocido');
    expect(consejoGeneral(g)).toBe('Escríbela así: «empaque de hule para conexión de aire de freno».');
    expect(g.usos.length).toBeGreaterThan(1);
    expect(motor.classify(texto).list[0]?.score).toBeLessThanOrEqual(35);
  });
});

describe('nivel 2: alguna palabra coincide', () => {
  it('«gomitas» puede ser dulce, empaque o pieza de hule', () => {
    const g = general('GOMITAS');
    expect(g).toMatchObject({ nivel: 'parcial', entendidas: ['gomitas'], desconocidas: [] });
    expect(g.usos.map((u) => u.nombre)).toEqual(['Pieza de vehículo', 'Empaque o sello', 'Dulces y chocolates']);
    expect(g.ejemplo).toBeUndefined();
  });

  it('dice qué palabras entendió y cuáles no', () => {
    const g = general('BRONTILES PARA MESA');
    expect(g).toMatchObject({ nivel: 'parcial', entendidas: ['mesa'], desconocidas: ['brontiles'] });
    expect(fraseGeneral(g)).toBe('Se entiende «mesa», pero el catálogo no conoce «brontiles».');
  });

  it('ofrece como máximo cuatro usos, cada uno con sus claves', () => {
    for (const texto of ['TAPA', 'SOPORTE', 'BASE', 'MISTRELA PARA TUBO']) {
      const { usos } = general(texto);
      expect(usos.length, texto).toBeGreaterThan(1);
      expect(usos.length, texto).toBeLessThanOrEqual(MAX_USOS);
      for (const u of usos) for (const c of u.claves) expect(familiaDe(c.code)).toBe(u.nombre);
    }
  });

  it.each(['GOMITAS', 'TAPA', 'SOPORTE', 'GOMITAS PARA MANITA'])('%s: al elegir un uso salen solo las claves de esa familia', (texto) => {
    for (const { nombre, claves } of general(texto).usos) {
      const r = motor.classify(texto, 8, claves.map((c) => c.code), undefined, undefined, nombre);
      expect(r.general).toBeUndefined();
      expect(r.list.length, nombre).toBeGreaterThan(0);
      for (const c of r.list) expect(familiaDe(c.code)).toBe(nombre);
      expect(r.list[0]?.score).toBeLessThanOrEqual(60);
    }
  });
});

describe('nivel 3: nada dice qué es', () => {
  it.each(['ZORBITRAN 3000', 'PLIMFOR DE GUASTEN', 'FLURBOX TRINEL', 'VUNTRESCO LARDIMO', 'CAJA CON 12 TRUNQUELES', 'MATERIAL DIVERSO', 'PIEZA PARA CAMION', 'CAJAS CON MERCANCIA', 'REFACCION USADA'])('%s', (texto) => {
    const g = general(texto);
    expect(g.nivel).toBe('nada');
    expect(g.usos).toEqual([]);
    expect(g.ejemplo).toBeUndefined();
    expect(consejoGeneral(g)).toContain(`Ejemplo de otro producto: «${EJEMPLO_DE_OTRO}»`);
    expect(motor.classify(texto).list[0]?.score ?? 0).toBeLessThanOrEqual(35);
  });

  it('nombra las palabras como se escribieron, no como se corrigieron', () => {
    expect(general('FLURBOX TRINEL').desconocidas).toEqual(['flurbox', 'trinel']);
    expect(general('PIÑATRÓN').desconocidas).toEqual(['piñatrón']);
  });

  it('no lista unidades, normas ni adjetivos sueltos, y a lo más 3 palabras de cada tipo', () => {
    const palabras = (texto: string) => (({ entendidas, desconocidas }) => ({ entendidas, desconocidas }))(general(texto));
    expect(palabras('ZORLIMEX RECTO MAXIMA CALIDAD ASTM 20 LTS')).toEqual({ entendidas: [], desconocidas: ['zorlimex'] });
    expect(palabras('BRONTILES PARA MESA RECTA ASTM')).toEqual({ entendidas: ['mesa'], desconocidas: ['brontiles'] });
    expect(palabras('TOTE 1000 LTS')).toEqual({ entendidas: ['tote'], desconocidas: [] });
    expect(palabras('PLIMFOR GUASTEN ZORBITRAN KORVEX LARDIMO').desconocidas).toEqual(['plimfor', 'guasten', 'zorbitran']);
  });

  it('un texto sin letras no se explica', () => {
    expect(motor.classify('12345').general).toBeUndefined();
    expect(motor.classify('').general).toBeUndefined();
  });
});

describe('lo que no debe caer aquí', () => {
  it.each(['CEMENTO', 'LLANTA 11R22.5', 'BALATA', 'AMORTIGUADOR', 'FILTRO', 'BATERIA', 'ACEITE', 'CASCO', 'GUANTES', 'PAPEL', 'TORNILLOS', 'MANGUERA', 'TARIMA', 'ARROZ', 'BOLSAS', 'TAPA P/RADIADOR', 'SOPORTE DE MOTOR', 'TAPA DE DISTRIBUCION', 'BANDA GATES 6PK2100', 'CADENA'])('%s', (texto) => {
    expect(motor.classify(texto).general).toBeUndefined();
  });
});

it('la clave que confirmó la persona manda', () => {
  for (const [texto, clave] of [['GOMITAS PARA MANITA', '31181700'], ['ZORBITRAN 3000', '12352123'], ['ADBLUE', '25173700']] as const) {
    const indice = new IndiceConfirmaciones(motor, [{ llave: llaveConfirmacion(texto), descripcion: texto, clave, fecha: 1 }]);
    const r = motor.classify(texto, 8, undefined, indice);
    expect(r.list[0]?.code).toBe(clave);
    expect(r.general).toBeUndefined();
    expect(r.aproximada).toBeUndefined();
  }
});
