import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { decodificar, detectarSeparador, hojaDeTexto, leerLibro, parsearTexto } from './leer.ts';

describe('detectarSeparador', () => {
  it('lo pegado desde Excel usa tabuladores', () => {
    expect(detectarSeparador('a\tb\nc\td', 'pegado')).toBe('\t');
  });
  it('texto pegado sin tabuladores: una columna (las comas son parte de la descripción)', () => {
    expect(detectarSeparador('TORNILLO 1/2, CABEZA HEX', 'pegado')).toBeNull();
  });
  it('CSV: elige ; o , por el primer renglón', () => {
    expect(detectarSeparador('a;b;c\n1;2;3', 'archivo')).toBe(';');
    expect(detectarSeparador('a,b,c\n1,2,3', 'archivo')).toBe(',');
  });
});

describe('parsearTexto', () => {
  it('TSV con CRLF, comillas de Excel y espacios sobrantes', () => {
    const t = 'Descripción\tClave\r\n  FILTRO DE ACEITE \t40161504\r\n"BALATA ""TIPO A""\nTRASERA"\t25171707\r\n';
    expect(parsearTexto(t, '\t')).toEqual([
      ['Descripción', 'Clave'],
      ['FILTRO DE ACEITE', '40161504'],
      ['BALATA "TIPO A" TRASERA', '25171707'],
    ]);
  });
  it('conserva filas vacías intermedias (número de fila real) y quita las del final', () => {
    expect(parsearTexto('A\n\nB\n\n\n', null)).toEqual([['A'], [''], ['B']]);
  });
  it('sin separador, cada renglón es una celda', () => {
    expect(parsearTexto('TORNILLO 1/2, CABEZA HEX\nTUERCA', null)).toEqual([['TORNILLO 1/2, CABEZA HEX'], ['TUERCA']]);
  });
  it('quita el BOM', () => {
    expect(parsearTexto('﻿a,b', ',')).toEqual([['a', 'b']]);
  });
  it('hojaDeTexto detecta el separador según el origen', () => {
    expect(hojaDeTexto('x;y\n1;2', 'archivo').filas).toEqual([
      ['x', 'y'],
      ['1', '2'],
    ]);
  });
});

describe('decodificar', () => {
  it('UTF-8 válido', () => {
    expect(decodificar(new TextEncoder().encode('Descripción;Válvula'))).toBe('Descripción;Válvula');
  });
  it('CSV de Excel en Windows-1252 conserva los acentos', () => {
    // "Válvula ñ" en Windows-1252
    expect(decodificar(new Uint8Array([0x56, 0xe1, 0x6c, 0x76, 0x75, 0x6c, 0x61, 0x20, 0xf1]))).toBe('Válvula ñ');
  });
});

describe('leerLibro', () => {
  it('también lee .xls (Excel 97-2003)', () => {
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([['Descripción', 'Clave'], ['BALATA', 25171707]]), 'Hoja1');
    const buf = XLSX.write(libro, { bookType: 'xls', type: 'array' }) as ArrayBuffer;
    expect(leerLibro(XLSX, buf)[0]?.filas).toEqual([
      ['Descripción', 'Clave'],
      ['BALATA', '25171707'],
    ]);
  });

  it('lee todas las hojas con datos, con el número de la primera fila', () => {
    const libro = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([[], ['Lista de artículos'], [], ['Descripción', 'Clave SAT'], ['AMORTIGUADOR', 25172003]]);
    XLSX.utils.book_append_sheet(libro, ws, 'Datos');
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([]), 'Vacía');
    const buf = XLSX.write(libro, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const hojas = leerLibro(XLSX, buf);
    expect(hojas).toHaveLength(1);
    expect(hojas[0]?.nombre).toBe('Datos');
    const h = hojas[0] as (typeof hojas)[number];
    // El número de fila real (inicio + índice) se conserva aunque haya filas vacías arriba.
    const i = h.filas.findIndex((f) => f[0] === 'AMORTIGUADOR');
    expect(h.inicio + i).toBe(5);
    expect(h.filas[i]).toEqual(['AMORTIGUADOR', '25172003']);
    expect(h.filas.at(-2)).toEqual(['Descripción', 'Clave SAT']);
  });
});
