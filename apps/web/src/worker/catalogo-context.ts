import { createContext, useContext, useSyncExternalStore } from 'react';
import type { CatalogoApi, ClienteCatalogo, EstadoCarga } from './cliente.ts';
import type { EstadoConfirmaciones } from './protocol.ts';

export const CatalogoContext = createContext<ClienteCatalogo | null>(null);

export interface UsoCatalogo {
  /** API del worker: classify, classifyMany, lookup, buscarPeligrosos, autotransporte… */
  api: CatalogoApi;
  /** Estado de la carga inicial (cargando con avance, listo con info, o error). */
  carga: EstadoCarga;
  /** `true` cuando el catálogo ya se puede consultar sin espera. */
  listo: boolean;
  /** Reintenta la carga después de un error. */
  reintentar(): void;
}

/**
 * Acceso al catálogo desde cualquier componente.
 *
 * ```tsx
 * const { api, listo } = useCatalogo();
 * const r = await api.classify('AMORTIGUADOR DELANTERO');
 * ```
 */
export function useCatalogo(): UsoCatalogo {
  const cliente = useContext(CatalogoContext);
  if (!cliente) throw new Error('useCatalogo debe usarse dentro de <CatalogoProvider>');
  const carga = useSyncExternalStore(cliente.suscribir, cliente.obtenerEstado, cliente.obtenerEstado);
  return { api: cliente, carga, listo: carga.estado === 'listo', reintentar: () => cliente.reintentar() };
}

/**
 * Resumen de las confirmaciones guardadas en este navegador (total, versión,
 * si se pueden guardar). La versión cambia con cada cambio, también si vino de
 * otra pestaña: úsala para volver a clasificar.
 */
export function useEstadoConfirmaciones(): EstadoConfirmaciones {
  const cliente = useContext(CatalogoContext);
  if (!cliente) throw new Error('useEstadoConfirmaciones debe usarse dentro de <CatalogoProvider>');
  return useSyncExternalStore(cliente.suscribir, cliente.obtenerConfirmaciones, cliente.obtenerConfirmaciones);
}
