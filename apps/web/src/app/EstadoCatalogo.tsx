import { useCatalogo } from '../worker/index.ts';
import { cn } from '../ui/index.ts';

/** Indicador compacto del estado del catálogo (encabezado). */
export function EstadoCatalogo() {
  const { carga } = useCatalogo();
  const pct = carga.estado === 'cargando' && carga.total ? Math.min(99, Math.round((carga.recibidos / carga.total) * 100)) : null;
  const texto =
    carga.estado === 'listo'
      ? `${carga.info.claves.toLocaleString('es-MX')} claves`
      : carga.estado === 'error'
        ? 'Sin catálogo'
        : carga.etapa === 'indexando'
          ? 'Indexando…'
          : `Cargando${pct !== null ? ` ${pct} %` : '…'}`;
  return (
    <p
      data-estado-catalogo={carga.estado}
      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface p-2.5 text-xs font-medium text-ink-muted sm:px-3 sm:py-1.5"
      title={carga.estado === 'listo' ? `Catálogo c_ClaveProdServCP listo · datos ${carga.info.version}` : undefined}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 rounded-full',
          carga.estado === 'listo' ? 'bg-ok' : carga.estado === 'error' ? 'bg-error' : 'animate-pulse bg-warn',
        )}
      />
      <span className="sr-only">Catálogo: </span>
      <span className="sr-only sm:not-sr-only">{texto}</span>
    </p>
  );
}
