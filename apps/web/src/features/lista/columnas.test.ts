import { describe, expect, it } from 'vitest';
import { armarArticulos, detectarColumnas, letraColumna, normalizarClave, normalizarOnu, SIN_COLUMNAS } from './columnas.ts';

describe('detectarColumnas', () => {
  it('por encabezados (sin importar acentos ni mayúsculas)', () => {
    const d = detectarColumnas([
      ['Código', 'Descripción del artículo', 'Clave SAT', 'Clave material peligroso', 'Embalaje'],
      ['A-1', 'FILTRO DE ACEITE', '40161504', '', ''],
    ]);
    expect(d).toEqual({ encabezado: 0, columnas: { codigo: 0, descripcion: 1, clave: 2, onu: 3, embalaje: 4 }, seguro: true });
  });

  it('encuentra el encabezado debajo de un título', () => {
    const d = detectarColumnas([['Inventario de refacciones'], [''], ['Artículo', 'Nombre', 'BienesTransp'], ['A-1', 'BALATA', '25171707']]);
    expect(d.encabezado).toBe(2);
    expect(d.columnas).toMatchObject({ codigo: 0, descripcion: 1, clave: 2 });
  });

  it('encabezados sin "descripción": toma la columna con más texto y pide revisar', () => {
    const d = detectarColumnas([
      ['Artículo', 'Clave', 'Texto'],
      ['A-1', '25172003', 'AMORTIGUADOR DELANTERO PARA CAMION'],
    ]);
    expect(d.columnas).toMatchObject({ codigo: 0, clave: 1, descripcion: 2 });
    expect(d.seguro).toBe(false);
  });

  it('sin encabezados: clave de 8 dígitos, ONU de 4 y descripción la más larga', () => {
    const d = detectarColumnas([
      ['A-1', 'AMORTIGUADOR DELANTERO', '25172003', ''],
      ['A-2', 'PINTURA EN AEROSOL NEGRO', '31211507', '1950'],
      ['A-3', 'FILTRO DE ACEITE', '40161504', ''],
    ]);
    expect(d).toEqual({ encabezado: -1, columnas: { ...SIN_COLUMNAS, codigo: 0, descripcion: 1, clave: 2, onu: 3 }, seguro: false });
  });

  it('una sola columna: son descripciones, sin duda', () => {
    expect(detectarColumnas([['AMORTIGUADOR'], ['BALATA']])).toEqual({ encabezado: -1, columnas: { ...SIN_COLUMNAS, descripcion: 0 }, seguro: true });
  });

  it('dos columnas descripción + clave: sin duda', () => {
    expect(detectarColumnas([['AMORTIGUADOR', '25172003']]).seguro).toBe(true);
  });

  it('sin datos', () => {
    expect(detectarColumnas([['', '']]).columnas).toEqual(SIN_COLUMNAS);
  });
});

describe('normalizar', () => {
  it('clave: 8 dígitos, ceros que Excel borró, vacíos', () => {
    expect(normalizarClave('25172003')).toBe('25172003');
    expect(normalizarClave('1010101')).toBe('01010101');
    expect(normalizarClave('2517-2003')).toBe('25172003');
    expect(normalizarClave('N/A')).toBe('');
    expect(normalizarClave('0')).toBe('');
    expect(normalizarClave('')).toBe('');
  });
  it('ONU: 4 dígitos, prefijo UN, textos como "No"', () => {
    expect(normalizarOnu('1950')).toBe('1950');
    expect(normalizarOnu('UN1263')).toBe('1263');
    expect(normalizarOnu('4')).toBe('0004');
    expect(normalizarOnu('No')).toBe('');
    expect(normalizarOnu('Sí')).toBe('');
    expect(normalizarOnu('19500')).toBe('19500');
  });
  it('letra de columna como Excel', () => {
    expect([0, 1, 25, 26, 27].map(letraColumna)).toEqual(['A', 'B', 'Z', 'AA', 'AB']);
  });
});

describe('armarArticulos', () => {
  const filas = [
    ['Código', 'Descripción', 'Clave'],
    ['A-1', 'FILTRO DE ACEITE', '40161504'],
    ['', '', ''],
    ['A-2', '', '25172003'],
    ['Código', 'Descripción', 'Clave'],
    ['A-3', 'BALATA', '1010101'],
  ];
  const columnas = { ...SIN_COLUMNAS, codigo: 0, descripcion: 1, clave: 2 };

  it('omite vacías, sin descripción y encabezados repetidos; conserva el número de fila', () => {
    const r = armarArticulos(filas, 0, columnas, 1);
    expect(r.sinDescripcion).toBe(1);
    expect(r.articulos.map((a) => [a.id, a.fila, a.codigo, a.clave])).toEqual([
      [0, 2, 'A-1', '40161504'],
      [1, 6, 'A-3', '01010101'],
    ]);
  });

  it('respeta el máximo', () => {
    const r = armarArticulos(filas, 0, columnas, 1, 1);
    expect(r.articulos).toHaveLength(1);
    expect(r.recortadas).toBe(1);
  });
});
