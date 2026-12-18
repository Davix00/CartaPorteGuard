/** Lógica del worker con los datos reales (sin navegador). */
import { llaveConfirmacion, type ConfirmacionGuardada, type DatosAutotransporte, type DatosPeligrosos, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Cancelado, ServicioCatalogo, TAMANO_BLOQUE } from './servicio.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../public/data/${f}`, import.meta.url), 'utf8')) as T;

const catalogo = leer<FilaCatalogo[]>('catalogo.json');
const diccionario = leer<EntradaDiccionario[]>('diccionario.json');
const servicio = new ServicioCatalogo(catalogo, diccionario);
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

/* ---------- Confirmaciones (datos inventados) ---------- */

const AHORA = Date.UTC(2026, 0, 15, 12);
const guardada = (descripcion: string, clave: string, fecha: number): ConfirmacionGuardada => ({ llave: llaveConfirmacion(descripcion), descripcion, clave, fecha });
const servicioConfirmaciones = (lista: ConfirmacionGuardada[] = []) => {
  const s = new ServicioCatalogo(catalogo, diccionario);
  if (lista.length) s.cargarConfirmaciones(lista);
  return s;
};
const resumenLista = (s: ServicioCatalogo) => s.listarConfirmaciones('', 0, 1000).filas.map((f) => [f.descripcion, f.clave]);

describe('confirmaciones en el servicio', () => {
  it('confirmar guarda, devuelve la clave anterior y sube la versión', () => {
    const s = servicioConfirmaciones();
    const v0 = s.estadoConfirmaciones(true).version;
    const a = s.confirmar([{ descripcion: 'Amortiguador delantero', clave: '25172003' }], AHORA);
    expect(a.resultado).toEqual({ anteriores: [null], rechazados: [], versionAntes: v0, version: v0 + 1 });
    expect(a.persistir.guardar).toEqual([guardada('Amortiguador delantero', '25172003', AHORA)]);
    const b = s.confirmar([{ descripcion: 'AMORTIGUADOR  DELANTERO', clave: '25172011' }], AHORA + 1);
    expect(b.resultado.anteriores).toEqual(['25172003']);
    expect(s.estadoConfirmaciones(true)).toMatchObject({ total: 1, version: v0 + 2, sinClaveVigente: 0 });
  });

  it('borrar con clave null y rechazar claves mal escritas o fuera del catálogo', () => {
    const s = servicioConfirmaciones([guardada('FILTRO DE AIRE', '40161513', 1)]);
    const r = s.confirmar(
      [
        { descripcion: 'FILTRO DE AIRE', clave: null },
        { descripcion: 'VALVULA DE FRENO', clave: '2517170' },
        { descripcion: 'VALVULA DE FRENO', clave: '99999999' },
        { descripcion: '   ', clave: '25171700' },
      ],
      AHORA,
    );
    expect(r.resultado.anteriores).toEqual(['40161513', null, null, null]);
    expect(r.resultado.rechazados.map((x) => x.indice)).toEqual([1, 2, 3]);
    expect(r.resultado.rechazados[1]?.motivo).toContain('no está en el catálogo');
    expect(r.persistir).toEqual({ guardar: [], borrar: [llaveConfirmacion('FILTRO DE AIRE')] });
    expect(s.estadoConfirmaciones(true).total).toBe(0);
  });

  it('sin cambios no sube la versión', () => {
    const s = servicioConfirmaciones();
    const r = s.confirmar([{ descripcion: 'BALATA', clave: '1' }], AHORA);
    expect(r.resultado.version).toBe(r.resultado.versionAntes);
  });

  it('clasificar usa la confirmación; la de una clave que ya no existe se ignora y se avisa', () => {
    const s = servicioConfirmaciones([guardada('FILTRO DE AIRE', '40161513', 1), guardada('BALATA DE DISCO', '99999999', 2)]);
    const r = s.clasificarArticulo({ descripcion: 'filtro de aire', clave: '40161504' }, { limite: 80, top: 3 });
    expect(r.top[0]?.code).toBe('40161513');
    expect(r.confirmada).toMatchObject({ clave: '40161513', por: 'texto' });
    const b = s.clasificarArticulo({ descripcion: 'BALATA DE DISCO' }, { limite: 80, top: 3 });
    expect(b.confirmada).toBeUndefined();
    expect(b.confirmadaIgnorada).toMatchObject({ clave: '99999999' });
    expect(s.estadoConfirmaciones(false)).toMatchObject({ total: 2, persistente: false, sinClaveVigente: 1 });
    // Sin confirmaciones, igual que antes.
    expect(servicio.clasificarArticulo({ descripcion: 'filtro de aire' }, { limite: 80 })).toEqual(servicioConfirmaciones().clasificarArticulo({ descripcion: 'filtro de aire' }, { limite: 80 }));
  });

  it('lista la más reciente primero y busca sin acentos o por clave', () => {
    const s = servicioConfirmaciones([guardada('Válvula de freno', '25171700', 1), guardada('FILTRO DE AIRE', '40161513', 3), guardada('Amortiguador', '25172003', 2)]);
    const p = s.listarConfirmaciones('', 0, 2);
    expect(p).toMatchObject({ total: 3, coincidencias: 3 });
    expect(p.filas.map((f) => f.clave)).toEqual(['40161513', '25172003']);
    expect(p.filas[0]?.descripcionSat).toBeTruthy();
    expect(s.listarConfirmaciones('valvula', 0, 10).filas.map((f) => f.descripcion)).toEqual(['Válvula de freno']);
    expect(s.listarConfirmaciones('2517', 0, 10).coincidencias).toBe(2);
    expect(s.listarConfirmaciones('freno 2517', 0, 10).coincidencias).toBe(1);
  });

  it('importar CSV: previo con nuevas, iguales, actualizadas, repetidas e inválidas con su fila', () => {
    const s = servicioConfirmaciones([guardada('AMORTIGUADOR DELANTERO', '25172003', 1), guardada('FILTRO DE AIRE', '40161513', 2)]);
    const csv = ['descripcion;clave', 'AMORTIGUADOR DELANTERO;25172003', 'Filtro de aire;40161513', 'MANGUERA;123', 'VALVULA;99999999', 'amortiguador delantero;25172011', 'VALVULA DE FRENO;25171700'].join('\n');
    const previo = s.analizarImportacion(csv, 'mis.csv');
    expect(previo).toMatchObject({ nombre: 'mis.csv', formato: 'csv', validas: 3, nuevas: 1, iguales: 1, actualizadas: 1, repetidas: 1, actuales: 2 });
    expect(previo.invalidas.map((x) => x.fila)).toEqual([4, 5]);
    expect(previo.invalidas[1]?.motivo).toContain('no está en el catálogo');

    const { resumen, persistir } = s.aplicarImportacion(previo.ficha, 'combinar', AHORA);
    expect(resumen).toMatchObject({ modo: 'combinar', nuevas: 1, actualizadas: 1, iguales: 1, repetidas: 1, borradas: 0, total: 3 });
    expect(persistir.guardar.map((c) => c.clave).sort()).toEqual(['25171700', '25172011']);
    expect(s.clasificarArticulo({ descripcion: 'AMORTIGUADOR DELANTERO' }, {}).top[0]?.code).toBe('25172011');
    // La ficha solo sirve una vez.
    expect(() => s.aplicarImportacion(previo.ficha, 'combinar')).toThrow(/ya no está disponible/);
  });

  it('importar y reemplazar borra las que no venían en el archivo', () => {
    const s = servicioConfirmaciones([guardada('AMORTIGUADOR DELANTERO', '25172003', 1), guardada('FILTRO DE AIRE', '40161513', 2), guardada('BALATA', '25172502', 3)]);
    const previo = s.analizarImportacion('FILTRO DE AIRE,40161513\nVALVULA DE FRENO,25171700', 'otra.csv');
    const { resumen, persistir } = s.aplicarImportacion(previo.ficha, 'reemplazar', AHORA);
    expect(resumen).toMatchObject({ modo: 'reemplazar', nuevas: 1, iguales: 1, actualizadas: 0, borradas: 2, total: 2 });
    expect(persistir.reemplazar?.map((c) => c.clave).sort()).toEqual(['25171700', '40161513']);
    // Sin fecha en el archivo, la última fila queda como la más reciente.
    expect(resumenLista(s)).toEqual([
      ['VALVULA DE FRENO', '25171700'],
      ['FILTRO DE AIRE', '40161513'],
    ]);
  });

  it.each(['csv', 'json'] as const)('exportar → importar (%s) conserva todo', (formato) => {
    const origen = servicioConfirmaciones([
      guardada('Amortiguador "delantero", lado izq.', '25172003', 1),
      guardada('Válvula de freno; 1/2"', '25171700', 2),
      guardada('FILTRO DE AIRE', '40161513', 3),
    ]);
    const archivo = origen.exportarConfirmaciones(formato, AHORA);
    expect(archivo).toMatchObject({ nombre: `confirmaciones-2026-01-15.${formato}`, cantidad: 3 });
    const destino = servicioConfirmaciones([guardada('BALATA', '25172502', 9)]);
    const previo = destino.analizarImportacion(archivo.contenido, archivo.nombre);
    expect(previo).toMatchObject({ formato, validas: 3, nuevas: 3, invalidas: [] });
    destino.aplicarImportacion(previo.ficha, 'reemplazar', AHORA);
    expect(resumenLista(destino)).toEqual(resumenLista(origen));
    if (formato === 'json') expect(destino.listarConfirmaciones('', 0, 10).filas.map((f) => f.fecha)).toEqual([3, 2, 1]);
  });

  it('borrar todas', () => {
    const s = servicioConfirmaciones([guardada('FILTRO DE AIRE', '40161513', 1), guardada('BALATA', '25172502', 2)]);
    expect(s.borrarConfirmaciones()).toEqual({ borradas: 2, persistir: { reemplazar: [], guardar: [], borrar: [] } });
    expect(s.estadoConfirmaciones(true).total).toBe(0);
    expect(s.exportarConfirmaciones('csv', AHORA).cantidad).toBe(0);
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
