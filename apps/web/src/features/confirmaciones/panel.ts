/**
 * Panel "Mis confirmaciones": abierto o cerrado, compartido por las pestañas
 * (el botón que lo abre y el panel pueden estar en componentes distintos).
 */
import { useSyncExternalStore } from 'react';

let abierto = false;
const oyentes = new Set<() => void>();

function fijar(valor: boolean) {
  if (abierto === valor) return;
  abierto = valor;
  for (const fn of oyentes) fn();
}

export const abrirConfirmaciones = () => fijar(true);
export const cerrarConfirmaciones = () => fijar(false);

const suscribir = (fn: () => void) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};

/** `true` mientras el panel está abierto. */
export function usePanelConfirmaciones(): boolean {
  return useSyncExternalStore(suscribir, () => abierto, () => false);
}
