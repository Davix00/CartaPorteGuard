/**
 * Búsquedas recientes de "Clasificar artículo", guardadas solo en este
 * navegador (localStorage). Toda lectura y escritura va con try/catch: en modo
 * privado o con el almacenamiento lleno la pestaña sigue funcionando, solo sin
 * recordar.
 */
import { fold } from '@ccp/engine';

export interface EntradaHistorial {
  /** Descripción tal como la escribió la persona. */
  texto: string;
  /** Clave con la que se quedó (la sugerida o la que eligió). */
  clave: string;
  /** Descripción SAT de esa clave. */
  descripcion: string;
  /** Compatibilidad 1–99. */
  compat: number;
  /** Fecha (ms desde 1970). */
  fecha: number;
}

/** Lo mínimo de `Storage` que se usa (permite probar sin navegador). */
export type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const CLAVE_HISTORIAL = 'ccp-clasificar-historial';
export const MAX_HISTORIAL = 8;

const esEntrada = (x: unknown): x is EntradaHistorial => {
  if (!x || typeof x !== 'object') return false;
  const e = x as Record<string, unknown>;
  return (
    typeof e.texto === 'string' &&
    e.texto.trim() !== '' &&
    typeof e.clave === 'string' &&
    typeof e.descripcion === 'string' &&
    typeof e.compat === 'number' &&
    typeof e.fecha === 'number'
  );
};

/** Lee el historial; si falta, está dañado o no hay almacenamiento, devuelve `[]`. */
export function leerHistorial(almacen: Almacen | null): EntradaHistorial[] {
  if (!almacen) return [];
  try {
    const crudo = almacen.getItem(CLAVE_HISTORIAL);
    if (!crudo) return [];
    const datos: unknown = JSON.parse(crudo);
    return Array.isArray(datos) ? datos.filter(esEntrada).slice(0, MAX_HISTORIAL) : [];
  } catch {
    return [];
  }
}

/** Guarda el historial. Devuelve `false` si no se pudo (sin almacenamiento o lleno). */
export function guardarHistorial(almacen: Almacen | null, lista: readonly EntradaHistorial[]): boolean {
  if (!almacen) return false;
  try {
    if (lista.length) almacen.setItem(CLAVE_HISTORIAL, JSON.stringify(lista));
    else almacen.removeItem(CLAVE_HISTORIAL);
    return true;
  } catch {
    return false;
  }
}

/** Misma búsqueda sin importar mayúsculas, acentos ni espacios de más. */
export const mismaBusqueda = (a: string, b: string): boolean => fold(a).replace(/\s+/g, ' ').trim() === fold(b).replace(/\s+/g, ' ').trim();

/**
 * Agrega (o mueve arriba) una búsqueda. Si ya estaba, se reemplaza con la clave
 * más reciente. Devuelve una lista nueva con a lo más `max` entradas.
 */
export function agregarAlHistorial(lista: readonly EntradaHistorial[], entrada: EntradaHistorial, max = MAX_HISTORIAL): EntradaHistorial[] {
  const texto = entrada.texto.replace(/\s+/g, ' ').trim();
  if (!texto) return [...lista];
  return [{ ...entrada, texto }, ...lista.filter((e) => !mismaBusqueda(e.texto, texto))].slice(0, max);
}
