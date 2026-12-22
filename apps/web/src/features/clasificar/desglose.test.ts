import { Clasificador, IndiceConfirmaciones, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contextoLectura, desglosar, penalizaciones } from './desglose.ts';
import { legible } from './lectura.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const motor = new Clasificador(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));
const casos = JSON.parse(readFileSync(new URL('../../../../../packages/engine/test/casos-publicos.json', import.meta.url), 'utf8')) as {
  casos: { descripcion: string }[];
};

function analizar(q: string, i = 0) {
  const r = motor.classify(q, 80);
  const c = r.list[i];
  if (!c) throw new Error(`sin candidata ${i} para ${q}`);
  return { r, c, d: desglosar(c, contextoLectura(r, (x) => legible(x, q, r.fixes))) };
}

describe('desglosar', () => {
  it('compresor: pieza y diccionario completos, cobertura en 0 explicada', () => {
    const { d } = analizar('COMPRESOR PWR PRO PARA KENWORTH T680');
    expect(d.suma).toBe(95);
    expect(d.porcentaje).toBeGreaterThanOrEqual(60);
    expect(d.filas.map((f) => [f.id, f.valor, f.maximo, f.nivel])).toEqual([
      ['H', 40, 40, 'completo'],
      ['T', 20, 20, 'completo'],
      ['C', 0, 10, 'nada'],
      ['X', 10, 10, 'completo'],
      ['D', 25, 25, 'completo'],
    ]);
    expect(d.filas[0]?.explicacion).toBe('Habla justo de la pieza que leí: «compresor».');
    expect(d.filas[2]?.explicacion).toContain('el diccionario sabe que «compresor» va en esta clave');
    expect(d.filas[4]?.explicacion).toBe('Sí: para «compresor» la tiene como su opción principal.');
    expect(d.penalizaciones).toEqual([]);
    expect(d.resumen).toBe('Es la pieza que leí y el diccionario la recomienda.');
  });

  it('la suma son puntos y puede pasar de 100; el porcentaje no', () => {
    const { d } = analizar('MORTIGUADOR DELANTERO');
    expect(d.suma).toBe(105);
    expect(d.porcentaje).toBeLessThanOrEqual(99);
  });

  it('otros términos: menciona las palabras extra', () => {
    const { d } = analizar('PINTURA EN AEROSOL NEGRO');
    expect(d.filas[1]?.explicacion).toBe('También aparecen las demás palabras de tu descripción: «aerosol».');
  });

  it('clave genérica y material peligroso sin regla: penalizaciones legibles', () => {
    const { r } = analizar('BATERIA 12V');
    const c = r.list.find((x) => x.code === '26111701');
    expect(c).toBeDefined();
    if (!c) return;
    expect(penalizaciones(c)).toEqual([{ motivo: 'Puede ser material peligroso y el diccionario no la indica para esta pieza.', puntos: -4 }]);
    const generica = motor.classify('FILTRO').list.find((x) => x.code === '40161500');
    expect(generica && penalizaciones(generica).map((p) => p.puntos)).toEqual([-3]);
  });

  it('sin diccionario: lo dice en lenguaje simple', () => {
    const { d } = analizar('CARBURADOR');
    expect(d.filas[4]?.explicacion).toBe('«carburador» no está en el diccionario de refacciones: la clave salió por coincidencia de texto.');
  });

  it('las penalizaciones explicadas suman exactamente P en casos reales (sin "otros ajustes")', () => {
    const textos = casos.casos.map((x) => x.descripcion);
    const extra = ['TAZA DE BALERO', 'GASOLINA', 'BATERIA 12V', 'ACEITE DE MOTOR 15W40', 'GUANTE DE NITRILO', 'EXTINTOR PQS 9KG', 'AZUCAR', 'MANZANA ROJA', 'LECHE EN POLVO', 'TRIPLAY', 'SILLA DE MADERA', 'POLLO CONGELADO', 'ANALIZADOR DE LECHE'];
    let revisadas = 0;
    for (const q of [...textos, ...extra]) {
      const r = motor.classify(q, 80);
      for (const c of r.list) {
        const pen = penalizaciones(c);
        expect(pen.reduce((a, p) => a + p.puntos, 0)).toBe(c.parts.P);
        expect(pen.some((p) => p.motivo === 'Otros ajustes del motor.')).toBe(false);
        revisadas++;
      }
    }
    expect(revisadas).toBeGreaterThan(500);
  });

  it('texto igual al catálogo: fila «Descripción completa»', () => {
    const { d } = analizar('LECHE EN POLVO');
    expect(d.filas.find((f) => f.id === 'L')).toMatchObject({ nombre: 'Descripción completa', valor: 30, maximo: 30, nivel: 'completo' });
    expect(d.resumen).toBe('Tu texto trae la descripción del SAT completa.');
  });

  it('nivel de "Otros términos" sin pieza se mide contra 10', () => {
    const { d } = analizar('COMPRESOR PWR PRO PARA KENWORTH T680');
    const t = d.filas.find((f) => f.id === 'T');
    expect(t?.nivel).toBe('completo');
  });
});

describe('desglose con tus confirmaciones', () => {
  const desglose = (q: string, ix: IndiceConfirmaciones, code: string) => {
    const r = motor.classify(q, 80, undefined, ix);
    const c = r.list.find((x) => x.code === code);
    if (!c) throw new Error(`sin ${code} para ${q}`);
    return { r, c, d: desglosar(c, contextoLectura(r, (x) => legible(x, q, r.fixes))) };
  };

  it('exacta: fila «Tus confirmaciones» con 25 y resumen propio', () => {
    const ix = new IndiceConfirmaciones(motor);
    ix.fijar('AMORTIGUADOR DELANTERO', '25172011', 1);
    const { r, d } = desglose('Amortiguador delantero', ix, '25172011');
    expect(r.list[0]?.code).toBe('25172011');
    const s = d.filas.find((f) => f.id === 'S');
    expect(s).toMatchObject({ nombre: 'Tus confirmaciones', valor: 25, maximo: 25, nivel: 'completo' });
    expect(s?.explicacion).toContain('la confirmaste para esta misma descripción');
    expect(d.resumen).toBe('La confirmaste tú para esta descripción.');
  });

  it('parecida: cita la descripción confirmada y suma el bono', () => {
    const ix = new IndiceConfirmaciones(motor);
    ix.fijar('SENSOR DE PRESION DE AIRE DE MOTOR', '41111957', 1);
    const { d } = desglose('SENSOR DE PRESION DE AIRE', ix, '41111957');
    const s = d.filas.find((f) => f.id === 'S');
    expect(s).toMatchObject({ valor: 15, maximo: 20 });
    expect(s?.explicacion).toBe('Parecida a una que confirmaste: «SENSOR DE PRESION DE AIRE DE MOTOR» (75 % de palabras en común).');
    expect(d.resumen).toContain('Sube por una confirmación tuya parecida.');
  });

  it('otra descripción que se lee como la misma pieza: no dice que la confirmaste para esta', () => {
    const ix = new IndiceConfirmaciones(motor);
    ix.fijar('AMORTIGUADOR DELANTERO PARA CAMION', '25172011', 1);
    const { r, d } = desglose('AMORTIGUADOR TRASERO PARA CAMION', ix, '25172011');
    expect(r.list[0]?.code).toBe('25172011');
    const s = d.filas.find((f) => f.id === 'S');
    expect(s).toMatchObject({ valor: 25, maximo: 25 });
    expect(s?.explicacion).toBe(
      'Parecida a una que confirmaste: «AMORTIGUADOR DELANTERO PARA CAMION». No es la misma descripción, pero se lee como la misma pieza, así que su clave va primero.',
    );
    expect(d.resumen).not.toContain('La confirmaste tú');
    expect(d.resumen).toContain('se lee como la misma pieza');
  });

  it('sin confirmaciones no aparece la fila', () => {
    const { d } = analizar('AMORTIGUADOR DELANTERO');
    expect(d.filas.map((f) => f.id)).toEqual(['H', 'T', 'C', 'X', 'D']);
  });
});
