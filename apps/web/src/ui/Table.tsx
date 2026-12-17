import type { ReactNode } from 'react';
import { cn } from './cn.ts';

export interface Column<T> {
  id: string;
  /** Encabezado; también es la etiqueta de la celda en móvil si no hay `mobileLabel`. */
  header: string;
  cell(row: T, index: number): ReactNode;
  /** Etiqueta en móvil ('' para ocultarla). */
  mobileLabel?: string;
  /** En móvil se muestra como título de la tarjeta, sin etiqueta. */
  primary?: boolean;
  align?: 'start' | 'end';
  /** Clases extra para th y td (anchos, mono…). */
  className?: string;
}

export interface TableProps<T> {
  columns: Column<T>[];
  rows: readonly T[];
  rowKey(row: T, index: number): string;
  /** Descripción para lectores de pantalla. */
  caption?: string;
  /** Contenido cuando no hay filas (p. ej. un <EmptyState>). */
  empty?: ReactNode;
  /** Clase por fila (resaltar errores, etc.). */
  rowClassName?(row: T, index: number): string | undefined;
  /** Filas más bajas. */
  dense?: boolean;
  className?: string;
}

/**
 * Tabla responsiva: tabla normal desde 768 px; en pantallas angostas cada fila
 * se muestra como tarjeta con la etiqueta de cada celda (CSS en index.css).
 * Para listas grandes, pagina antes de pasar `rows` (ver <Pagination>).
 */
export function Table<T>({ columns, rows, rowKey, caption, empty, rowClassName, dense = false, className }: TableProps<T>) {
  if (!rows.length && empty) return <>{empty}</>;
  const pad = dense ? 'px-3 py-2' : 'px-4 py-3';
  return (
    <div className={cn('overflow-x-auto rounded-card border border-line bg-surface', className)}>
      <table className="tabla-responsiva w-full border-collapse text-left text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className="bg-surface-2/60">
          <tr>
            {columns.map((c) => (
              <th
                key={c.id}
                scope="col"
                className={cn(
                  pad,
                  'border-b border-line text-xs font-semibold tracking-wide text-ink-muted uppercase',
                  c.align === 'end' && 'text-right',
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={rowKey(row, i)} className={cn('align-top transition-colors hover:bg-overlay', rowClassName?.(row, i))}>
              {columns.map((c) => (
                <td
                  key={c.id}
                  data-label={c.mobileLabel ?? c.header}
                  className={cn(
                    pad,
                    'border-b border-line text-ink',
                    c.align === 'end' && 'text-right',
                    c.primary && 'celda-principal',
                    c.className,
                  )}
                >
                  {c.cell(row, i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
