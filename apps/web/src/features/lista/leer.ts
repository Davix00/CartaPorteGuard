/**
 * Lectura de listas: texto pegado desde Excel, CSV/TXT y libros de Excel.
 * Sin DOM: se prueba en Node (leer.test.ts). La lectura de `File` está en archivo.ts.
 */
import type * as XLSXTipos from 'xlsx';

/** Una hoja leída: filas de texto (incluye las vacías para conservar el número de fila). */
export interface Hoja {
  nombre: string;
  /** Número (desde 1) de la fila del archivo que corresponde a `filas[0]`. */
  inicio: number;
  filas: string[][];
}

/** `null` = una columna por renglón (texto pegado sin tabuladores). */
export type Separador = '\t' | ',' | ';' | null;

/**
 * Separador de un texto. Lo pegado desde Excel siempre usa tabuladores; si no
 * los hay, en texto pegado cada renglón es una sola columna (una descripción
 * puede llevar comas). En un CSV se elige entre `;` y `,` por el primer renglón.
 */
export function detectarSeparador(texto: string, origen: 'pegado' | 'archivo'): Separador {
  if (texto.includes('\t')) return '\t';
  if (origen === 'pegado') return null;
  const primera = texto.split(/\r?\n/, 1)[0] ?? '';
  return primera.split(';').length > primera.split(',').length ? ';' : ',';
}

/**
 * Convierte texto delimitado en filas. Respeta comillas como Excel (`""` dentro
 * de una celda entre comillas y saltos de línea dentro de la celda). Conserva
 * las filas vacías para que el número de fila coincida con el del archivo.
 */
export function parsearTexto(texto: string, separador: Separador): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let comillas = false;
  const t = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (c === '"') comillas = false;
      else celda += c;
      continue;
    }
    if (c === '"' && celda === '') comillas = true;
    else if (separador !== null && c === separador) {
      fila.push(celda);
      celda = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = '';
    } else celda += c;
  }
  if (celda !== '' || fila.length) {
    fila.push(celda);
    filas.push(fila);
  }
  return limpiarFilas(filas);
}

/** Celdas como texto sin espacios sobrantes; quita las filas vacías del final. */
export function limpiarFilas(filas: readonly (readonly unknown[])[]): string[][] {
  const out = filas.map((f) => f.map((x) => (x === null || x === undefined ? '' : String(x)).replace(/\s+/g, ' ').trim()));
  while (out.length && !tieneDatos(out[out.length - 1] as string[])) out.pop();
  return out;
}

export const tieneDatos = (fila: readonly string[]): boolean => fila.some((c) => c !== '');

/**
 * Decodifica un CSV/TXT: UTF-8 si es válido; si no, Windows-1252 (el "CSV"
 * que guarda Excel en Windows en español). Así no se pierden los acentos.
 */
export function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Lee todas las hojas con datos de un libro de Excel (.xlsx o .xls). */
export function leerLibro(XLSX: typeof XLSXTipos, datos: ArrayBuffer | Uint8Array): Hoja[] {
  const libro = XLSX.read(datos, { type: 'array', cellDates: false });
  const hojas: Hoja[] = [];
  for (const nombre of libro.SheetNames) {
    const ws = libro.Sheets[nombre];
    if (!ws || !ws['!ref']) continue;
    const filas = limpiarFilas(XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: '', blankrows: true }));
    if (!filas.some(tieneDatos)) continue;
    hojas.push({ nombre, inicio: XLSX.utils.decode_range(ws['!ref']).s.r + 1, filas });
  }
  return hojas;
}

/** Hoja única a partir de texto (pegado o CSV). */
export function hojaDeTexto(texto: string, origen: 'pegado' | 'archivo', nombre = ''): Hoja {
  return { nombre, inicio: 1, filas: parsearTexto(texto, detectarSeparador(texto, origen)) };
}
