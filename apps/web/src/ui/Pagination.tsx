import { Button } from './Button.tsx';

export interface PaginationProps {
  /** Página actual, desde 0. */
  page: number;
  pageCount: number;
  onChange(page: number): void;
  /** Total de elementos filtrados, para el texto "N artículos". */
  total?: number;
  itemLabel?: string;
}

/** Paginación simple: Anterior · Página X de Y · Siguiente. */
export function Pagination({ page, pageCount, onChange, total, itemLabel = 'elementos' }: PaginationProps) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3 pt-4">
      <Button size="sm" icon="izquierda" disabled={page <= 0} onClick={() => onChange(page - 1)}>
        Anterior
      </Button>
      <p className="text-sm text-ink-muted" aria-live="polite">
        Página <span className="font-semibold text-ink">{page + 1}</span> de {pageCount}
        {total !== undefined ? ` · ${total.toLocaleString('es-MX')} ${itemLabel}` : ''}
      </p>
      <Button size="sm" disabled={page >= pageCount - 1} onClick={() => onChange(page + 1)}>
        Siguiente
      </Button>
    </nav>
  );
}
