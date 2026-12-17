/** Catálogo en Web Worker: API tipada para las pestañas. Ver README de apps/web/src/worker. */
export { CatalogoProvider } from './CatalogoProvider.tsx';
export { useCatalogo, type UsoCatalogo } from './catalogo-context.ts';
export type { CatalogoApi, EstadoCarga, OpcionesLoteCliente } from './cliente.ts';
export type { EntradaLote, InfoCatalogo, MaterialPeligroso, OpcionesClasificar, OpcionesLote, ResultadoLote } from './protocol.ts';
