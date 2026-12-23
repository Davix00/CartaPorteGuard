/**
 * Pestañas de la app y pestaña activa. La activa se refleja en el hash de la
 * URL (#clasificar, #lista, #xml, #vehiculo) para poder compartir el enlace, y se recuerda
 * en localStorage para la siguiente visita.
 */
import { useCallback, useSyncExternalStore } from 'react';
import type { TabItem } from '../ui/index.ts';

export type IdPestana = 'clasificar' | 'lista' | 'xml' | 'vehiculo';

export const PESTANAS: readonly TabItem<IdPestana>[] = [
  { id: 'clasificar', label: 'Clasificar artículo', shortLabel: 'Clasificar', icon: 'buscar' },
  { id: 'lista', label: 'Validar lista', shortLabel: 'Lista', icon: 'lista' },
  { id: 'xml', label: 'Validar XML', shortLabel: 'XML', icon: 'xml' },
  { id: 'vehiculo', label: 'Vehículo', icon: 'camion' },
];

const CLAVE = 'ccp-pestana';
const esPestana = (v: unknown): v is IdPestana => PESTANAS.some((p) => p.id === v);

function leer(): IdPestana {
  const hash = window.location.hash.slice(1);
  if (esPestana(hash)) return hash;
  try {
    const guardada = localStorage.getItem(CLAVE);
    if (esPestana(guardada)) return guardada;
  } catch {
    // sin almacenamiento: pestaña por omisión
  }
  return 'clasificar';
}

const oyentes = new Set<() => void>();
function suscribir(fn: () => void) {
  oyentes.add(fn);
  window.addEventListener('hashchange', fn);
  return () => {
    oyentes.delete(fn);
    window.removeEventListener('hashchange', fn);
  };
}

/** Pestaña activa y función para cambiarla. */
export function usePestanaActiva(): [IdPestana, (id: IdPestana) => void] {
  const activa = useSyncExternalStore(suscribir, leer, () => 'clasificar' as const);
  const cambiar = useCallback((id: IdPestana) => {
    history.replaceState(null, '', `#${id}`);
    try {
      localStorage.setItem(CLAVE, id);
    } catch {
      // no se pudo recordar
    }
    for (const fn of oyentes) fn();
  }, []);
  return [activa, cambiar];
}
