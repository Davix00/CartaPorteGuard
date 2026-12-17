/**
 * Qué columna es cuál: detección por encabezados (o por contenido si no los
 * hay) y armado de los artículos a validar. Lógica del original, más robusta:
 * busca el encabezado en las primeras filas y no repite columnas.
 */
import { fold } from '@ccp/engine';
import { tieneDatos, type Hoja } from './leer.ts';

export type Campo = 'descripcion' | 'clave' | 'codigo' | 'onu' | 'embalaje';

/** Índice de columna por campo; −1 = no está en el archivo. */
export type MapaColumnas = Record<Campo, number>;

export interface InfoCampo {
  campo: Campo;
  etiqueta: string;
  ayuda: string;
  obligatorio?: boolean;
}

export const CAMPOS: readonly InfoCampo[] = [
  { campo: 'descripcion', etiqueta: 'Descripción', ayuda: 'El nombre del artículo', obligatorio: true },
  { campo: 'clave', etiqueta: 'Clave actual', ayuda: 'La clave de producto que usas hoy (8 dígitos)' },
  { campo: 'codigo', etiqueta: 'Código del artículo', ayuda: 'Tu código interno, para ubicarlo' },
  { campo: 'onu', etiqueta: 'Clave de material peligroso (ONU)', ayuda: '4 dígitos, p. ej. 1950' },
  { campo: 'embalaje', etiqueta: 'Embalaje', ayuda: 'Clave del tipo de embalaje, p. ej. 4G' },
];

export const SIN_COLUMNAS: MapaColumnas = { descripcion: -1, clave: -1, codigo: -1, onu: -1, embalaje: -1 };

/** Máximo de artículos por lista (como el original). */
export const MAX_ARTICULOS = 30_000;

/** Artículo listo para validar. */
export interface Articulo {
  /** Posición en la lista (0…n−1). */
  id: number;
  /** Número de fila en el archivo (desde 1). */
  fila: number;
  codigo: string;
  descripcion: string;
  /** Clave normalizada a 8 dígitos ('' si no trae). */
  clave: string;
  /** Clave tal como venía. */
  claveTexto: string;
  /** Clave ONU normalizada a 4 dígitos ('' si no trae). */
  onu: string;
  embalaje: string;
}

export interface Deteccion {
  /** Índice de la fila de encabezados en `filas`, o −1 si no hay. */
  encabezado: number;
  columnas: MapaColumnas;
  /** `true` si no hay duda de cuál es cada columna (no hace falta que el usuario revise). */
  seguro: boolean;
}

const PATRONES: Record<Campo, RegExp> = {
  clave: /(clave ?sat|clave ?prod|clave ?actual|clave ?ccp|clave carta porte|bienes ?transp|clavesat|claveprodserv|^clave$|^cve ?sat|ncm)/,
  descripcion: /(descrip|nombre|itemname|concepto|mercanc)/,
  onu: /(peligros|cvemat|cve ?mp|cve ?material|\bonu\b|^un$|numero un)/,
  embalaje: /embalaje/,
  codigo: /^(codigo|cod\b|cod\.|itemcode|articulo|art\.?$|sku|numero|num\.? ?art|no\.? ?art|no\.? de parte|numero de parte|id$|clave interna|referencia)/,
};

/** Orden en que se asignan (cada columna se usa una sola vez). */
const ORDEN: readonly Campo[] = ['clave', 'descripcion', 'onu', 'embalaje', 'codigo'];

/** ¿La hoja tiene alguna celda con datos? */
export const tieneDatosHoja = (h: Hoja): boolean => h.filas.some(tieneDatos);

/** Letra de columna como en Excel: 0 → A, 26 → AA. */
export function letraColumna(i: number): string {
  let n = i + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Número de columnas (máximo entre las primeras 200 filas con datos). */
export function contarColumnas(filas: readonly string[][]): number {
  let n = 0;
  let vistas = 0;
  for (const f of filas) {
    if (!tieneDatos(f)) continue;
    let ultima = f.length;
    while (ultima > 0 && f[ultima - 1] === '') ultima--;
    n = Math.max(n, ultima);
    if (++vistas >= 200) break;
  }
  return n;
}

function porEncabezado(celdas: readonly string[]): { columnas: MapaColumnas; porPatron: Set<Campo> } {
  const h = celdas.map((c) => fold(c).trim());
  const columnas: MapaColumnas = { ...SIN_COLUMNAS };
  const usadas = new Set<number>();
  const porPatron = new Set<Campo>();
  for (const campo of ORDEN) {
    const j = h.findIndex((x, i) => !usadas.has(i) && x.length > 0 && x.length <= 60 && PATRONES[campo].test(x) && (campo !== 'descripcion' || !/clave|cve/.test(x)));
    if (j >= 0) {
      columnas[campo] = j;
      usadas.add(j);
      porPatron.add(campo);
    }
  }
  return { columnas, porPatron };
}

const OCHO_DIGITOS = /^\d{8}$/;

/** Detecta la fila de encabezados y la columna de cada campo. */
export function detectarColumnas(filas: readonly string[][]): Deteccion {
  const conDatos: number[] = [];
  for (let i = 0; i < filas.length && conDatos.length < 200; i++) if (tieneDatos(filas[i] as string[])) conDatos.push(i);
  const n = contarColumnas(filas);
  if (!conDatos.length || n === 0) return { encabezado: -1, columnas: { ...SIN_COLUMNAS }, seguro: false };

  // 1) Encabezados en alguna de las primeras 10 filas con datos.
  for (const i of conDatos.slice(0, 10)) {
    const { columnas, porPatron } = porEncabezado(filas[i] as string[]);
    if (!porPatron.has('descripcion') && !porPatron.has('clave')) continue;
    let seguro = porPatron.has('descripcion');
    if (columnas.descripcion < 0) {
      // Hay encabezados pero ninguno dice "descripción": la columna con más texto.
      columnas.descripcion = masLarga(filas, conDatos.filter((x) => x > i), n, columnas);
      seguro = false;
    }
    return { encabezado: i, columnas, seguro };
  }

  // 2) Sin encabezados: por contenido (como el original).
  const columnas: MapaColumnas = { ...SIN_COLUMNAS };
  if (n === 1) return { encabezado: -1, columnas: { ...columnas, descripcion: 0 }, seguro: true };
  const muestra = conDatos.map((i) => filas[i] as string[]);
  const proporcion = (j: number, re: RegExp) => muestra.filter((r) => re.test(r[j] ?? '')).length / muestra.length;
  const todas = [...Array(n).keys()];
  columnas.clave = todas.find((j) => proporcion(j, OCHO_DIGITOS) > 0.5) ?? -1;
  columnas.onu = todas.find((j) => j !== columnas.clave && proporcion(j, /^\d{4}$/) > 0.05 && proporcion(j, /^(\d{4})?$/) > 0.95) ?? -1;
  columnas.descripcion = masLarga(filas, conDatos, n, columnas);
  columnas.codigo = todas.find((j) => j !== columnas.clave && j !== columnas.onu && j !== columnas.descripcion) ?? -1;
  return { encabezado: -1, columnas, seguro: n === 2 && columnas.clave >= 0 };
}

/** Columna libre con más texto (la descripción suele ser la más larga). */
function masLarga(filas: readonly string[][], indices: readonly number[], n: number, ocupadas: MapaColumnas): number {
  const usadas = new Set(Object.values(ocupadas).filter((j) => j >= 0));
  let mejor = -1;
  let largo = -1;
  for (let j = 0; j < n; j++) {
    if (usadas.has(j)) continue;
    let total = 0;
    for (const i of indices.slice(0, 200)) total += (filas[i]?.[j] ?? '').length;
    if (total > largo) {
      largo = total;
      mejor = j;
    }
  }
  return mejor;
}

/** Clave de producto a 8 dígitos: quita lo que no es número y completa ceros a la izquierda (Excel los borra). */
export function normalizarClave(valor: string): string {
  const d = valor.replace(/\D/g, '');
  if (!d || /^0+$/.test(d)) return '';
  return d.length < 8 ? d.padStart(8, '0') : d;
}

/** Clave ONU a 4 dígitos (quita "UN"/"ONU"); textos como "No" o "N/A" cuentan como vacío. */
export function normalizarOnu(valor: string): string {
  const t = valor.trim().toUpperCase().replace(/^(ONU|UN)\s*-?\s*/, '');
  if (/^\d{1,4}$/.test(t)) return /^0+$/.test(t) ? '' : t.padStart(4, '0');
  return /\d/.test(t) ? t : '';
}

export interface ArticulosArmados {
  articulos: Articulo[];
  /** Filas con datos pero sin descripción (se omiten). */
  sinDescripcion: number;
  /** Filas que no entraron por pasar de MAX_ARTICULOS. */
  recortadas: number;
}

/** Arma los artículos con el mapa de columnas elegido (omite filas vacías y sin descripción). */
export function armarArticulos(
  filas: readonly string[][],
  encabezado: number,
  columnas: MapaColumnas,
  inicio = 1,
  max = MAX_ARTICULOS,
): ArticulosArmados {
  const articulos: Articulo[] = [];
  let sinDescripcion = 0;
  let recortadas = 0;
  const celda = (f: readonly string[], j: number) => (j >= 0 ? (f[j] ?? '').trim() : '');
  const tituloDescripcion = encabezado >= 0 ? fold(celda(filas[encabezado] ?? [], columnas.descripcion)) : null;
  for (let i = encabezado + 1; i < filas.length; i++) {
    const f = filas[i] as string[];
    if (!tieneDatos(f)) continue;
    const descripcion = celda(f, columnas.descripcion);
    if (!descripcion) {
      sinDescripcion++;
      continue;
    }
    // Encabezado repetido (listas pegadas por bloques o exportes paginados).
    if (tituloDescripcion && fold(descripcion) === tituloDescripcion) continue;
    if (articulos.length >= max) {
      recortadas++;
      continue;
    }
    const claveTexto = celda(f, columnas.clave);
    articulos.push({
      id: articulos.length,
      fila: inicio + i,
      codigo: celda(f, columnas.codigo),
      descripcion,
      clave: normalizarClave(claveTexto),
      claveTexto,
      onu: normalizarOnu(celda(f, columnas.onu)),
      embalaje: celda(f, columnas.embalaje).toUpperCase(),
    });
  }
  return { articulos, sinDescripcion, recortadas };
}
