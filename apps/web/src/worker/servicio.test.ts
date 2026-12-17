/** Lógica del worker con los datos reales (sin navegador). */
import type { DatosAutotransporte, DatosPeligrosos, EntradaDiccionario, FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Cancelado, ServicioCatalogo, TAMANO_BLOQUE } from './servicio.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8')) as T;

const servicio = new ServicioCatalogo(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));
servicio.cargarPeligrosos(leer<DatosPeligrosos>('peligrosos.json'));

describe('ServicioCatalogo', () => {
  it('classify devuelve 8 candidatas por omisión', () => {
    const r = servicio.classify('VALVULA DE FRENO');
    expect(r.list.length).toBeLessThanOrEqual(8);
    expect(r.list[0]?.code).toBe('25171700');
  });

  it('clasificarArticulo con clave actual: candidato, posición y fila del catálogo', () => {
    const r = servicio.clasificarArticulo({ descripcion: 'AMORTIGUADOR DELANTERO', clave: '25172011' }, { limite: 80, top: 3 });
    expect(r.top).toHaveLength(3);
    expect(r.top[0]?.code).toBe('25172003');
    expect(r.actual?.enCatalogo?.code).toBe('25172011');
    expect(r.actual?.posicion).toBeGreaterThan(0);
    expect(r.actual?.candidato?.score).toBeGreaterThan(0);
  });

  it('clave inexistente: enCatalogo null y sin candidato', () => {
    const r = servicio.clasificarArticulo({ descripcion: 'FILTRO DE ACEITE', clave: '99999999' }, { limite: 80 });
    expect(r.actual).toEqual({ clave: '99999999', enCatalogo: null, candidato: null, posicion: -1 });
  });

  it('conCabeza agrega headOf', () => {
    expect(servicio.clasificarArticulo({ descripcion: 'BOLSA DE AIRE 1R14' }, { conCabeza: true }).cabeza).toBe('bolsa aire');
  });

  it('clasificarLote informa avance y se puede cancelar', async () => {
    const items = Array.from({ length: TAMANO_BLOQUE * 2 + 10 }, (_, i) => ({ descripcion: i % 2 ? 'FILTRO DE AIRE' : 'BALATA' }));
    const avances: number[] = [];
    const r = await servicio.clasificarLote(items, {}, (h) => avances.push(h), () => false, async () => {});
    expect(r).toHaveLength(items.length);
    expect(avances).toEqual([TAMANO_BLOQUE, TAMANO_BLOQUE * 2, items.length]);
    await expect(servicio.clasificarLote(items, {}, () => {}, () => true, async () => {})).rejects.toBeInstanceOf(Cancelado);
  });

  it('busca material peligroso por número ONU o texto sin acentos', () => {
    expect(servicio.buscarPeligrosos('1950')[0]?.clave).toBe('1950');
    expect(servicio.buscarPeligrosos('aerosol').length).toBeGreaterThan(0);
    expect(servicio.buscarPeligrosos('', 40)).toHaveLength(40);
  });
});

describe('datos de autotransporte', () => {
  const at = leer<DatosAutotransporte>('autotransporte.json');
  it('configuración vehicular con ejes, llantas y remolque', () => {
    const t3s2 = at.configAutotransporte.find((c) => c.clave === 'T3S2');
    expect(t3s2).toMatchObject({ ejes: 5, llantas: '18', llantasValores: [18], remolque: '1' });
    expect(at.configAutotransporte.find((c) => c.clave === 'C3')?.llantasValores).toEqual([8, 10]);
    expect(at.configAutotransporte.find((c) => c.clave === 'VL')?.remolque).toBe('0,1');
  });
  it('remolques y permisos', () => {
    expect(at.subTipoRem.some((s) => s.clave === 'CTR004')).toBe(true);
    expect(at.tipoPermiso.find((p) => p.clave === 'TPXX00')?.transporte).toEqual(['01', '02', '03']);
  });
});
