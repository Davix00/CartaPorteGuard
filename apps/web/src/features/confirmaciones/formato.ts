/**
 * Importar y exportar confirmaciones (descripción → clave), sin navegador.
 *
 * - CSV `descripcion,clave`: con o sin encabezado, separador `,` o `;` (Excel
 *   en español usa `;`) o tabulador, comillas (con `""` y saltos de línea
 *   dentro), BOM UTF-8 y claves como texto (se respetan los ceros a la
 *   izquierda; si Excel quitó el cero de una clave de 7 dígitos, se repone).
 * - JSON con versión de formato: `{ tipo: "confirmaciones", version: 1,
 *   confirmaciones: [{ descripcion, clave, fecha }] }`. También acepta una
 *   lista simple de `{ descripcion, clave }` o de `[descripcion, clave]`.
 *
 * Aquí solo se lee y se valida la forma; que la clave exista en el catálogo lo
 * revisa el worker (es quien tiene el catálogo).
 */

/** Versión del formato JSON que escribe esta app. */
export const VERSION_FORMATO = 1;
export const TIPO_FORMATO = 'confirmaciones';

export interface FilaImportada {
  /** Número de fila en el archivo (como la ve Excel, contando el encabezado) o posición en la lista JSON. */
  fila: number;
  descripcion: string;
  /** Clave de 8 dígitos. */
  clave: string;
  /** Fecha de la confirmación si el archivo la trae (ms). */
  fecha?: number;
}

export interface FilaInvalida {
  fila: number;
  motivo: string;
}

export interface LecturaImportacion {
  formato: 'csv' | 'json';
  filas: FilaImportada[];
  invalidas: FilaInvalida[];
  /** Separador detectado (CSV). */
  separador?: ',' | ';' | '\t';
  /** `true` si la primera fila con datos era un encabezado (CSV). */
  encabezado?: boolean;
}

/** Error que impide leer el archivo completo (no una fila). */
export class ErrorFormato extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorFormato';
  }
}

/** Texto de un archivo: UTF-8 (con o sin BOM) o, si no lo es, Windows-1252 (CSV de Excel en Windows en español). */
export function decodificarTexto(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

const sinBom = (t: string) => (t.charCodeAt(0) === 0xfeff ? t.slice(1) : t);
const limpia = (s: unknown) => (typeof s === 'string' ? s : s == null ? '' : String(s)).replace(/\s+/g, ' ').trim();

/**
 * Normaliza una clave escrita a mano o exportada por Excel: quita espacios,
 * comillas, `="…"` y un `.0` final. Devuelve la clave de 8 dígitos o un motivo.
 */
export function limpiarClave(valor: unknown): { clave: string } | { motivo: string } {
  let v = limpia(valor);
  const formula = /^="?([^"]*)"?$/.exec(v);
  if (formula) v = formula[1] ?? '';
  v = v.replace(/^['"]+|['"]+$/g, '').replace(/\s+/g, '').replace(/\.0+$/, '');
  if (!v) return { motivo: 'Falta la clave' };
  if (/^\d{7}$/.test(v)) v = `0${v}`; // Excel quita el cero de 01010101
  if (!/^\d{8}$/.test(v)) return { motivo: `La clave «${limpia(valor).slice(0, 20)}» no tiene 8 dígitos` };
  return { clave: v };
}

const pareceClave = (s: string) => 'clave' in limpiarClave(s);

/* ---------- CSV ---------- */

/** Separador más frecuente fuera de comillas en la primera línea con datos. */
function detectarSeparador(texto: string): ',' | ';' | '\t' {
  const cuenta = { ',': 0, ';': 0, '\t': 0 };
  let comillas = false;
  let datos = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i] as string;
    if (ch === '"') comillas = !comillas;
    else if (!comillas && (ch === '\n' || ch === '\r')) {
      if (datos) break;
    } else if (!comillas && (ch === ',' || ch === ';' || ch === '\t')) {
      cuenta[ch]++;
      datos = true;
    } else if (ch.trim()) datos = true;
  }
  if (cuenta['\t'] > cuenta[';'] && cuenta['\t'] > cuenta[',']) return '\t';
  return cuenta[';'] > cuenta[','] ? ';' : ',';
}

/** Registros del CSV (RFC 4180): comillas, `""` y saltos de línea dentro de comillas. */
export function registrosCsv(texto: string, sep: string): string[][] {
  const out: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i] as string;
    if (comillas) {
      if (ch === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else comillas = false;
      } else campo += ch;
    } else if (ch === '"' && campo.trim() === '') {
      comillas = true;
      campo = '';
    } else if (ch === sep) {
      fila.push(campo);
      campo = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo);
      out.push(fila);
      fila = [];
      campo = '';
    } else campo += ch;
  }
  if (campo !== '' || fila.length) {
    fila.push(campo);
    out.push(fila);
  }
  return out;
}

const NOMBRE_CLAVE = /clave|c_?claveprod|codigo ?sat|\bsat\b|code|key/i;

/** Valor más frecuente (el menor si empatan). */
function moda(xs: readonly number[]): number {
  const n = new Map<number, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
}
const NOMBRE_DESCRIPCION = /desc|articulo|artículo|producto|nombre|material|texto|item|concepto/i;

function leerCsv(texto: string): LecturaImportacion {
  const separador = detectarSeparador(texto);
  const registros = registrosCsv(texto, separador);
  const conDatos = registros.map((r, i) => ({ r, fila: i + 1 })).filter(({ r }) => r.some((c) => c.trim()));
  if (!conDatos.length) throw new ErrorFormato('El archivo está vacío.');

  // Encabezado: la primera fila con datos, si no trae ninguna clave y nombra alguna columna.
  const primera = conDatos[0] as { r: string[]; fila: number };
  const encabezado = !primera.r.some(pareceClave) && primera.r.some((c) => NOMBRE_CLAVE.test(c) || NOMBRE_DESCRIPCION.test(c));
  const datos = encabezado ? conDatos.slice(1) : conDatos;
  const ancho = encabezado ? primera.r.length : moda(datos.slice(0, 50).map((d) => d.r.length));

  let colClave = -1;
  let colDesc = -1;
  if (encabezado) {
    colClave = primera.r.findIndex((c) => NOMBRE_CLAVE.test(c.trim()) && !NOMBRE_DESCRIPCION.test(c.trim()));
    colDesc = primera.r.findIndex((c, j) => j !== colClave && NOMBRE_DESCRIPCION.test(c.trim()));
  }
  if (colClave < 0) {
    // La columna con más claves en las primeras filas.
    const votos = new Map<number, number>();
    for (const { r } of datos.slice(0, 50)) if (r.length === ancho) r.forEach((c, j) => pareceClave(c) && votos.set(j, (votos.get(j) ?? 0) + 1));
    colClave = [...votos.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? (ancho > 1 ? 1 : -1);
  }
  if (colDesc < 0) colDesc = colClave === 0 ? 1 : 0;
  if (ancho < 2 && colClave < 0) throw new ErrorFormato('No encontramos las columnas descripción y clave. Usa un CSV con dos columnas: descripcion,clave.');

  const filas: FilaImportada[] = [];
  const invalidas: FilaInvalida[] = [];
  for (const { r, fila } of datos) {
    let desc = r[colDesc] ?? '';
    let clave = r[colClave] ?? '';
    // Comas sin comillas dentro de la descripción: con 2 columnas, todo lo que no es la clave es descripción.
    if (ancho === 2 && r.length > 2) {
      if (colClave === 1) {
        clave = r[r.length - 1] ?? '';
        desc = r.slice(0, -1).join(separador);
      } else if (colClave === 0) desc = r.slice(1).join(separador);
    }
    const d = limpia(desc);
    const c = limpiarClave(clave);
    if (!d) invalidas.push({ fila, motivo: 'Falta la descripción' });
    else if ('motivo' in c) invalidas.push({ fila, motivo: c.motivo });
    else filas.push({ fila, descripcion: d, clave: c.clave });
  }
  return { formato: 'csv', filas, invalidas, separador, encabezado };
}

/* ---------- JSON ---------- */

function fechaDe(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    if (!Number.isNaN(t)) return t;
  }
  return undefined;
}

function leerJson(texto: string): LecturaImportacion {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new ErrorFormato('El archivo JSON está dañado o incompleto.');
  }
  let lista: unknown;
  if (Array.isArray(datos)) lista = datos;
  else if (datos && typeof datos === 'object') {
    const o = datos as Record<string, unknown>;
    const version = o.version ?? VERSION_FORMATO;
    if (typeof version !== 'number') throw new ErrorFormato('El archivo no indica una versión de formato válida.');
    if (version > VERSION_FORMATO) throw new ErrorFormato(`El archivo es de una versión más nueva del formato (${version}). Actualiza la página e inténtalo de nuevo.`);
    if (o.tipo !== undefined && o.tipo !== TIPO_FORMATO) throw new ErrorFormato('El archivo JSON no es de confirmaciones.');
    lista = o.confirmaciones;
  }
  if (!Array.isArray(lista)) throw new ErrorFormato('El archivo JSON no trae una lista de confirmaciones.');

  const filas: FilaImportada[] = [];
  const invalidas: FilaInvalida[] = [];
  lista.forEach((item: unknown, i) => {
    const fila = i + 1;
    let desc: unknown;
    let clave: unknown;
    let fecha: unknown;
    if (Array.isArray(item)) [desc, clave, fecha] = item as unknown[];
    else if (item && typeof item === 'object') ({ descripcion: desc, clave, fecha } = item as Record<string, unknown>);
    const d = limpia(typeof desc === 'string' ? desc : '');
    const c = limpiarClave(typeof clave === 'number' ? String(clave) : clave);
    if (!d) invalidas.push({ fila, motivo: 'Falta la descripción' });
    else if ('motivo' in c) invalidas.push({ fila, motivo: c.motivo });
    else {
      const f = fechaDe(fecha);
      filas.push(f === undefined ? { fila, descripcion: d, clave: c.clave } : { fila, descripcion: d, clave: c.clave, fecha: f });
    }
  });
  return { formato: 'json', filas, invalidas };
}

/** Lee un archivo de confirmaciones (CSV o JSON, según el nombre o el contenido). */
export function leerConfirmaciones(texto: string, nombre = ''): LecturaImportacion {
  const t = sinBom(texto);
  if (!t.trim()) throw new ErrorFormato('El archivo está vacío.');
  const esJson = /\.json$/i.test(nombre) || /^\s*[[{]/.test(t);
  return esJson ? leerJson(t) : leerCsv(t);
}

/* ---------- Exportar ---------- */

export interface ConfirmacionExportable {
  descripcion: string;
  clave: string;
  fecha: number;
}

const campoCsv = (s: string) => (/[",;\r\n\t]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** CSV `descripcion,clave` con BOM (para que Excel lea bien los acentos) y fin de línea CRLF. */
export function aCsv(lista: readonly ConfirmacionExportable[]): string {
  return '﻿' + ['descripcion,clave', ...lista.map((c) => `${campoCsv(c.descripcion)},${c.clave}`)].join('\r\n') + '\r\n';
}

/** JSON con versión de formato; una confirmación por línea para que se pueda revisar a mano. */
export function aJson(lista: readonly ConfirmacionExportable[], ahora = Date.now()): string {
  const items = lista.map((c) => '    ' + JSON.stringify({ descripcion: c.descripcion, clave: c.clave, fecha: new Date(c.fecha).toISOString() }));
  return [
    '{',
    `  "tipo": ${JSON.stringify(TIPO_FORMATO)},`,
    `  "version": ${VERSION_FORMATO},`,
    `  "exportado": ${JSON.stringify(new Date(ahora).toISOString())},`,
    `  "total": ${lista.length},`,
    `  "confirmaciones": [${items.length ? '\n' + items.join(',\n') + '\n  ' : ''}]`,
    '}',
    '',
  ].join('\n');
}

/** Nombre del archivo exportado: confirmaciones-AAAA-MM-DD.csv|json (fecha local). */
export function nombreExportacion(formato: 'csv' | 'json', ahora = new Date()): string {
  const dd = (n: number) => String(n).padStart(2, '0');
  return `confirmaciones-${ahora.getFullYear()}-${dd(ahora.getMonth() + 1)}-${dd(ahora.getDate())}.${formato}`;
}
