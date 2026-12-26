/** Reporte en texto y filas de Excel de la sección «XML». */
import { Clasificador, validarTextoXml, type DatosAutotransporte, type DatosPeligrosos, type EntradaDiccionario, type FilaCatalogo, type ValidacionXml } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  COLUMNAS_ARCHIVOS,
  COLUMNAS_HALLAZGOS,
  fechaLegible,
  filasArchivos,
  filasHallazgos,
  lineaComprobante,
  lineaResumen,
  lineaVehiculo,
  ruta,
  rutaXml,
  textoReporte,
  textoReporteArchivo,
  ubicacionLegible,
  type ReporteArchivo,
} from './reporte.ts';

const datos = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const fixture = (f: string): string => readFileSync(new URL(`../../../../../packages/engine/src/xml/__fixtures__/${f}`, import.meta.url), 'utf8');
const motor = new Clasificador(datos<FilaCatalogo[]>('catalogo.json'), datos<EntradaDiccionario[]>('diccionario.json'));
const at = datos<DatosAutotransporte>('autotransporte.json');
const catalogos = { peligrosos: datos<DatosPeligrosos>('peligrosos.json'), autotransporte: at };
const descripciones = {
  config: Object.fromEntries(at.configAutotransporte.map((c) => [c.clave, c.descripcion])),
  subTipoRem: Object.fromEntries(at.subTipoRem.map((c) => [c.clave, c.descripcion])),
};

function archivo(nombre: string): ReporteArchivo {
  const r = validarTextoXml(fixture(nombre), motor, catalogos, { usarDom: false });
  if (!r.ok) throw new Error(r.error);
  return { nombre, validacion: r.validacion, descripciones };
}

describe('encabezado', () => {
  const v: ValidacionXml = archivo('correcto.xml').validacion;
  it('fecha, comprobante, ruta y vehículo legibles', () => {
    expect(fechaLegible('2026-11-20T09:30:00')).toBe('20/11/2026 09:30');
    expect(fechaLegible('2026-11-20')).toBe('20/11/2026');
    expect(fechaLegible(null)).toBe('');
    expect(lineaComprobante(v.documento)).toBe('Folio CP-1001 · Traslado · 20/11/2026 09:30');
    expect(ruta(v.documento)).toEqual({
      origen: 'ALMACEN NORTE DE PRUEBA (CP 64000, NLE)',
      destino: 'CLIENTE DE PRUEBA (CP 06000, CMX)',
      paradas: 0,
      km: '910',
    });
    expect(lineaVehiculo(v.documento, descripciones)).toBe('T3S2 (Tractocamión Articulado) · placa 71AB2C · modelo 2021 · 41.5 t · 1 remolque (Caja Cerrada)');
    expect(lineaResumen(v)).toBe('0 errores · 0 advertencias · 4 de 4 mercancías sin observaciones');
  });
});

describe('ubicación de cada hallazgo', () => {
  const v = archivo('vehiculo-datos-invalidos.xml').validacion;
  it('en palabras y como ruta XML', () => {
    const placa = v.hallazgos.find((h) => h.regla === 'placa-remolque-formato');
    if (!placa) throw new Error('falta hallazgo');
    expect(ubicacionLegible(placa)).toBe('Remolque 1 › Placa');
    expect(rutaXml(placa)).toBe('Autotransporte/Remolques/Remolque[1]/@Placa');
    const vm = v.hallazgos.find((h) => h.regla === 'placa-formato');
    expect(vm && ubicacionLegible(vm)).toBe('IdentificacionVehicular › PlacaVM');
  });
});

describe('reporte en texto', () => {
  it('trae encabezado, resultado y cada hallazgo con dónde y cómo corregirlo', () => {
    const t = textoReporteArchivo(archivo('cp155-material-peligroso.xml'));
    expect(t).toContain('Archivo: cp155-material-peligroso.xml');
    expect(t).toContain('Emisor: TRANSPORTES DE PRUEBA (EKU9003173C9)');
    expect(t).toContain('Ruta: ALMACEN NORTE DE PRUEBA (CP 64000, NLE) → CLIENTE DE PRUEBA (CP 06000, CMX) · 910 km');
    expect(t).toContain('Resultado: Tiene errores: corrígelos antes de timbrar. 2 errores · 0 advertencias · 2 de 4 mercancías sin observaciones.');
    expect(t).toContain('2. [ERROR · CP155] Falta el atributo MaterialPeligroso');
    expect(t).toContain('   Dónde: Mercancía 2 (25174002 RADIADOR DE MOTOR) › MaterialPeligroso');
    expect(t).toContain('   Cómo corregirlo: Agrega MaterialPeligroso="No"');
    expect(t).toMatch(/VEHÍCULO Y REMOLQUES\nSin observaciones\./);
  });
  it('las notas van aparte y varios archivos se separan con una línea', () => {
    const t = textoReporte([archivo('peligroso-sin-seguro-ambiental.xml'), archivo('correcto.xml')]);
    expect(t).toContain('   Nota (Mercancía 5 › CveMaterialPeligroso): ONU 1950: AEROSOLES (clase 2).');
    expect(t.split('─'.repeat(40))).toHaveLength(2);
    expect(t).toContain('Resultado: Sin problemas en mercancías ni autotransporte.');
  });
});

describe('Excel', () => {
  const archivos = [archivo('mala-clasificacion.xml'), archivo('correcto.xml')];
  it('una fila por hallazgo con mercancía, clave y descripción', () => {
    const filas = filasHallazgos(archivos);
    expect(filas).toHaveLength(archivos[0]?.validacion.hallazgos.length ?? -1);
    expect(filas.every((f) => f.length === COLUMNAS_HALLAZGOS.length)).toBe(true);
    expect(filas[0]).toEqual([
      'mala-clasificacion.xml',
      'Mercancías',
      'Advertencia',
      '',
      1,
      '25172504',
      'AMORTIGUADOR DELANTERO PARA CAMION',
      'Mercancía 1 › BienesTransp',
      'Mercancias/Mercancia[1]/@BienesTransp',
      'Posible clave equivocada: 25172504',
      expect.stringContaining('25172003'),
      expect.stringContaining('25172003'),
    ]);
  });
  it('una fila por archivo con conteos', () => {
    const filas = filasArchivos(archivos);
    expect(filas.map((f) => f.length)).toEqual([COLUMNAS_ARCHIVOS.length, COLUMNAS_ARCHIVOS.length]);
    expect(filas[0]?.slice(0, 7)).toEqual(['mala-clasificacion.xml', 'Tiene errores: corrígelos antes de timbrar', 1, 4, 4, 0, 59]);
    expect(filas[1]?.slice(0, 4)).toEqual(['correcto.xml', 'Sin problemas en mercancías ni autotransporte', 0, 0]);
  });
});
