import { problemaPlaca, remolquesDeConfiguracion, type DatosAutotransporte } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aToneladas, configuraciones, EJEMPLOS, permiso, preguntasDe, SIN_PERMISO, TIPOS } from './maqueta.ts';
import { PLACA_REMOLQUES, PLACA_VEHICULO } from './datos-inventados.ts';

const cat = JSON.parse(readFileSync(new URL('../../../public/data/autotransporte.json', import.meta.url), 'utf8')) as DatosAutotransporte;
const config = (c: string) => cat.configAutotransporte.find((x) => x.clave === c);
const ejemplo = (id: string) => EJEMPLOS.find((e) => e.id === id)!;

describe('maqueta de Vehículo', () => {
  it('la camioneta con caja propia es VL, sin permiso requerido', () => {
    const v = ejemplo('camioneta');
    expect(configuraciones(v, v.respuestas)).toEqual(['VL']);
    expect(permiso(v.respuestas)).toMatchObject({ clave: 'TPXX00', numero: SIN_PERMISO });
  });

  it('el tractocamión es T3S2 y exige un remolque', () => {
    const v = ejemplo('tracto');
    expect(configuraciones(v, v.respuestas)).toEqual(['T3S2']);
    expect(config('T3S2')?.remolque).toBe('1');
    expect(remolquesDeConfiguracion('T3S2')).toBe(1);
    expect(permiso(v.respuestas)?.clave).toBe('TPAF01');
  });

  it('el modelo con dos versiones no se adivina', () => {
    const v = ejemplo('preguntas');
    expect(configuraciones(v, {})).toEqual(['VL', 'C2']);
    expect(preguntasDe(v, {})[0]?.id).toBe('llantas');
  });

  it('límites de carga útil del transporte privado', () => {
    const r = (carga: string, persona?: string) => permiso({ flete: 'propio', permiso: 'no', carga, ...(persona ? { persona } : {}) });
    expect(r('de4a8')).toBeNull();
    expect(r('de4a8', 'moral')?.clave).toBe('TPXX00');
    expect(r('de4a8', 'fisica')?.clave).toBeNull();
    expect(r('mas8')?.clave).toBeNull();
    expect(permiso({ flete: 'cobro', permiso: 'no' })?.clave).toBeNull();
  });

  it('todas las claves que puede mostrar existen en los catálogos', () => {
    for (const v of [...EJEMPLOS, ...TIPOS]) {
      for (const c of configuraciones(v, {})) expect(config(c), c).toBeDefined();
      for (const p of preguntasDe(v, {})) {
        if (p.id === 'caja') for (const o of p.opciones) expect(cat.subTipoRem.some((s) => s.clave === o.valor), o.valor).toBe(true);
      }
    }
    for (const c of ['TPAF01', 'TPAF02', 'TPXX00']) expect(cat.tipoPermiso.some((p) => p.clave === c)).toBe(true);
  });

  it('peso en toneladas y placas de ejemplo con formato válido', () => {
    expect(aToneladas(2300)).toBe('2.30');
    for (const p of [PLACA_VEHICULO, ...PLACA_REMOLQUES]) expect(problemaPlaca(p)).toBeNull();
    expect(new Set([PLACA_VEHICULO, ...PLACA_REMOLQUES]).size).toBe(3);
  });
});
