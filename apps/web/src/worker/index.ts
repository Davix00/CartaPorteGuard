/** Catálogo en Web Worker: API tipada para las pestañas. Ver README de apps/web/src/worker. */
export { CatalogoProvider } from './CatalogoProvider.tsx';
export { useCatalogo, useEstadoConfirmaciones, type UsoCatalogo } from './catalogo-context.ts';
export type { CatalogoApi, EstadoCarga, OpcionesLoteCliente } from './cliente.ts';
export type {
  ArchivoExportado,
  CambioConfirmacion,
  EntradaLote,
  EstadoConfirmaciones,
  FilaConfirmacion,
  InfoCatalogo,
  MaterialPeligroso,
  ModoImportacion,
  OpcionesClasificar,
  OpcionesLote,
  PaginaConfirmaciones,
  PrevioImportacion,
  ResultadoConfirmar,
  ResultadoLote,
  ResumenImportacion,
} from './protocol.ts';
