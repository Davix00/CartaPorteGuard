/**
 * Menú de la app en dos niveles: cuatro secciones (Artículos, Vehículos, XML y Reportar) y, dentro de
 * Artículos, dos modos (uno por uno y lista completa).
 *
 * Lo que se abre es una pantalla. Se refleja en el hash de la URL (#clasificar, #lista, #xml,
 * #vehiculo, #reportar) para poder compartir el enlace, y se recuerda en localStorage para la
 * siguiente visita, salvo «Reportar»: quien vuelve viene a usar la herramienta. Esos nombres no
 * cambian: hay enlaces y navegadores que ya los tienen guardados.
 */
import { useSyncExternalStore } from 'react';
import type { TabItem } from '../ui/index.ts';

export type ModoArticulos = 'clasificar' | 'lista';
export type IdPestana = ModoArticulos | 'xml' | 'vehiculo' | 'reportar';
export type IdSeccion = 'articulos' | 'vehiculos' | 'xml' | 'reportar';

export const SECCIONES: readonly TabItem<IdSeccion>[] = [
  { id: 'articulos', label: 'Artículos', icon: 'caja' },
  { id: 'vehiculos', label: 'Vehículos', icon: 'camion' },
  { id: 'xml', label: 'XML', icon: 'xml' },
  { id: 'reportar', label: 'Reportar', icon: 'bandera' },
];

export const MODOS_ARTICULOS: readonly TabItem<ModoArticulos>[] = [
  { id: 'clasificar', label: 'Uno por uno', icon: 'buscar' },
  { id: 'lista', label: 'Lista completa', icon: 'lista' },
];

const SECCION: Record<IdPestana, IdSeccion> = { clasificar: 'articulos', lista: 'articulos', vehiculo: 'vehiculos', xml: 'xml', reportar: 'reportar' };
export const seccionDe = (id: IdPestana): IdSeccion => SECCION[id];

const CLAVE = 'ccp-pestana';
const CLAVE_MODO = 'ccp-modo-articulos';
const esPestana = (v: unknown): v is IdPestana => typeof v === 'string' && Object.hasOwn(SECCION, v);
const esModo = (v: unknown): v is ModoArticulos => MODOS_ARTICULOS.some((m) => m.id === v);

function guardado(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null; // sin almacenamiento
  }
}

function guardar(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // no se pudo recordar
  }
}

export function leerPestana(): IdPestana {
  const hash = window.location.hash.slice(1);
  if (esPestana(hash)) return hash;
  const ultima = guardado(CLAVE);
  return esPestana(ultima) && ultima !== 'reportar' ? ultima : 'clasificar';
}

/** Último modo de Artículos abierto en esta página; el guardado solo cuenta al llegar. */
let modo: ModoArticulos | null = null;

function recordarModo(id: IdPestana) {
  if (!esModo(id) || id === modo) return;
  modo = id;
  guardar(CLAVE_MODO, id);
}

function ultimoModo(): ModoArticulos {
  if (modo) return modo;
  const v = guardado(CLAVE_MODO);
  return esModo(v) ? v : 'clasificar';
}

const oyentes = new Set<() => void>();
export function suscribirPestana(fn: () => void) {
  // También se recuerda el modo al que se llegó con un enlace, no solo el que se eligió en el menú.
  const alCambiar = () => {
    recordarModo(leerPestana());
    fn();
  };
  recordarModo(leerPestana());
  oyentes.add(alCambiar);
  window.addEventListener('hashchange', alCambiar);
  return () => {
    oyentes.delete(alCambiar);
    window.removeEventListener('hashchange', alCambiar);
  };
}

/** Abre una pantalla: cambia el hash, la recuerda y avisa. */
export function abrirPestana(id: IdPestana) {
  history.replaceState(null, '', `#${id}`);
  if (id !== 'reportar') guardar(CLAVE, id);
  for (const fn of oyentes) fn();
}

/** Abre una sección del menú; Artículos vuelve al último modo usado. */
export function abrirSeccion(id: IdSeccion) {
  abrirPestana(id === 'articulos' ? ultimoModo() : id === 'vehiculos' ? 'vehiculo' : id);
}

/** Pantalla abierta. */
export const usePestanaActiva = (): IdPestana => useSyncExternalStore(suscribirPestana, leerPestana, () => 'clasificar' as const);
