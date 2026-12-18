/** Importar y exportar confirmaciones: CSV/JSON con los casos raros de Excel. */
import { describe, expect, it } from 'vitest';
import { aCsv, aJson, decodificarTexto, ErrorFormato, leerConfirmaciones, limpiarClave, nombreExportacion, registrosCsv } from './formato.ts';

const filas = (texto: string, nombre?: string) => leerConfirmaciones(texto, nombre).filas.map((f) => [f.fila, f.descripcion, f.clave]);

describe('claves', () => {
  it('respeta ceros a la izquierda y limpia lo que deja Excel', () => {
    expect(limpiarClave('01010101')).toEqual({ clave: '01010101' });
    expect(limpiarClave('1010101')).toEqual({ clave: '01010101' });
    expect(limpiarClave('="01010101"')).toEqual({ clave: '01010101' });
    expect(limpiarClave(' 25172003.0 ')).toEqual({ clave: '25172003' });
    expect(limpiarClave("'25172003")).toEqual({ clave: '25172003' });
    expect(limpiarClave('2517 2003')).toEqual({ clave: '25172003' });
  });

  it('motivo cuando falta o no tiene 8 dígitos', () => {
    expect(limpiarClave('')).toEqual({ motivo: 'Falta la clave' });
    expect(limpiarClave('ABC')).toEqual({ motivo: 'La clave «ABC» no tiene 8 dígitos' });
    expect(limpiarClave('123456789')).toEqual({ motivo: 'La clave «123456789» no tiene 8 dígitos' });
  });
});

describe('CSV', () => {
  it('con encabezado, coma, BOM y CRLF', () => {
    const r = leerConfirmaciones('﻿descripcion,clave\r\nBALATA DELANTERA,25171706\r\nFILTRO DE AIRE,40161505\r\n');
    expect(r).toMatchObject({ formato: 'csv', separador: ',', encabezado: true, invalidas: [] });
    expect(r.filas.map((f) => [f.fila, f.descripcion, f.clave])).toEqual([
      [2, 'BALATA DELANTERA', '25171706'],
      [3, 'FILTRO DE AIRE', '40161505'],
    ]);
  });

  it('sin encabezado y con punto y coma (Excel en español)', () => {
    expect(filas('Válvula de freno;25171700\nAmortiguador, delantero;25172003\n')).toEqual([
      [1, 'Válvula de freno', '25171700'],
      [2, 'Amortiguador, delantero', '25172003'],
    ]);
  });

  it('comillas con separador, comillas dobles y saltos de línea dentro', () => {
    const texto = 'descripcion,clave\n"FILTRO, AIRE ""PRIMARIO""",40161505\n"MANGUERA\nHIDRAULICA",40142020\nTAPON,25172408\n';
    expect(filas(texto)).toEqual([
      [2, 'FILTRO, AIRE "PRIMARIO"', '40161505'],
      [3, 'MANGUERA HIDRAULICA', '40142020'],
      [4, 'TAPON', '25172408'],
    ]);
  });

  it('comas sin comillas en la descripción: todo lo que no es la clave es descripción', () => {
    expect(filas('descripcion,clave\nBALATA, DELANTERA, 4707,25171706\n')).toEqual([[2, 'BALATA, DELANTERA, 4707', '25171706']]);
    expect(filas('FILTRO DE AIRE,40161505\nBALATA, DELANTERA,25171706\nFOCO,39111610\n')).toEqual([
      [1, 'FILTRO DE AIRE', '40161505'],
      [2, 'BALATA, DELANTERA', '25171706'],
      [3, 'FOCO', '39111610'],
    ]);
  });

  it('columnas al revés, con y sin encabezado', () => {
    expect(filas('Clave SAT;Descripción\n25171706;BALATA\n')).toEqual([[2, 'BALATA', '25171706']]);
    expect(filas('25171706,BALATA\n40161505,FILTRO DE AIRE\n')).toEqual([
      [1, 'BALATA', '25171706'],
      [2, 'FILTRO DE AIRE', '40161505'],
    ]);
  });

  it('tabuladores (pegado desde Excel) y claves sin el cero que quitó Excel', () => {
    expect(filas('NO EXISTE\t1010101\nBALATA\t25171706')).toEqual([
      [1, 'NO EXISTE', '01010101'],
      [2, 'BALATA', '25171706'],
    ]);
  });

  it('filas inválidas con su número de fila (cuenta encabezado y renglones vacíos)', () => {
    const r = leerConfirmaciones('descripcion;clave\nBALATA;25171706\n\n;40161505\nFILTRO;ABC\nFOCO;\nTAPON;25172408');
    expect(r.filas.map((f) => f.fila)).toEqual([2, 7]);
    expect(r.invalidas).toEqual([
      { fila: 4, motivo: 'Falta la descripción' },
      { fila: 5, motivo: 'La clave «ABC» no tiene 8 dígitos' },
      { fila: 6, motivo: 'Falta la clave' },
    ]);
  });

  it('archivo vacío o de una sola columna', () => {
    expect(() => leerConfirmaciones('﻿  \n')).toThrow(ErrorFormato);
    expect(() => leerConfirmaciones('BALATA\nFILTRO')).toThrow(/dos columnas/);
  });

  it('CSV de Excel en Windows-1252 o UTF-8 con BOM', () => {
    const ansi = new Uint8Array([0x56, 0xe1, 0x6c, 0x76, 0x75, 0x6c, 0x61, 0x3b, 0x32, 0x35, 0x31, 0x37, 0x31, 0x37, 0x30, 0x30]); // "Válvula;25171700"
    expect(filas(decodificarTexto(ansi))).toEqual([[1, 'Válvula', '25171700']]);
    const utf8 = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Válvula,25171700')]);
    expect(filas(decodificarTexto(utf8))).toEqual([[1, 'Válvula', '25171700']]);
  });

  it('registros RFC 4180', () => {
    expect(registrosCsv('a,"b,c"\r\n"d""e",f', ',')).toEqual([
      ['a', 'b,c'],
      ['d"e', 'f'],
    ]);
  });
});

describe('JSON', () => {
  it('formato con versión', () => {
    const texto = JSON.stringify({ tipo: 'confirmaciones', version: 1, confirmaciones: [{ descripcion: 'BALATA', clave: '25171706', fecha: '2026-01-02T03:04:05.000Z' }] });
    const r = leerConfirmaciones(texto, 'mis.json');
    expect(r.formato).toBe('json');
    expect(r.filas).toEqual([{ fila: 1, descripcion: 'BALATA', clave: '25171706', fecha: Date.parse('2026-01-02T03:04:05.000Z') }]);
  });

  it('listas simples de objetos o pares, con claves numéricas', () => {
    expect(filas('[{"descripcion":"BALATA","clave":25171706},["FILTRO","40161505"],{"descripcion":"","clave":"25171706"},{"descripcion":"FOCO","clave":"1"}]')).toEqual([
      [1, 'BALATA', '25171706'],
      [2, 'FILTRO', '40161505'],
    ]);
    expect(leerConfirmaciones('[{"descripcion":"","clave":"25171706"},{"descripcion":"FOCO","clave":"1"}]').invalidas).toEqual([
      { fila: 1, motivo: 'Falta la descripción' },
      { fila: 2, motivo: 'La clave «1» no tiene 8 dígitos' },
    ]);
  });

  it('versión más nueva, otro tipo o JSON dañado', () => {
    expect(() => leerConfirmaciones('{"version":2,"confirmaciones":[]}')).toThrow(/versión más nueva/);
    expect(() => leerConfirmaciones('{"tipo":"otra-cosa","version":1,"confirmaciones":[]}')).toThrow(/no es de confirmaciones/);
    expect(() => leerConfirmaciones('{"version":1,', 'a.json')).toThrow(/dañado/);
    expect(() => leerConfirmaciones('{"hola":1}')).toThrow(/no trae una lista/);
  });
});

describe('exportar → importar', () => {
  const lista = [
    { descripcion: 'FILTRO, AIRE "PRIMARIO"', clave: '40161505', fecha: Date.parse('2026-03-01T10:00:00Z') },
    { descripcion: 'VÁLVULA; FRENO', clave: '25171700', fecha: Date.parse('2026-03-02T10:00:00Z') },
    { descripcion: 'NO EXISTE', clave: '01010101', fecha: Date.parse('2026-03-03T10:00:00Z') },
  ];

  it('CSV ida y vuelta', () => {
    const csv = aCsv(lista);
    expect(csv.startsWith('﻿descripcion,clave\r\n')).toBe(true);
    const r = leerConfirmaciones(csv, 'x.csv');
    expect(r.invalidas).toEqual([]);
    expect(r.filas.map((f) => [f.descripcion, f.clave])).toEqual(lista.map((c) => [c.descripcion, c.clave]));
  });

  it('JSON ida y vuelta (con fechas)', () => {
    const json = aJson(lista, Date.parse('2026-03-04T00:00:00Z'));
    expect(JSON.parse(json)).toMatchObject({ tipo: 'confirmaciones', version: 1, total: 3, exportado: '2026-03-04T00:00:00.000Z' });
    const r = leerConfirmaciones(json, 'x.json');
    expect(r.filas.map((f) => ({ descripcion: f.descripcion, clave: f.clave, fecha: f.fecha }))).toEqual(lista);
    expect(leerConfirmaciones(aJson([]), 'x.json').filas).toEqual([]);
  });

  it('nombre del archivo con la fecha local', () => {
    expect(nombreExportacion('csv', new Date(2026, 0, 5))).toBe('confirmaciones-2026-01-05.csv');
  });
});
