import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn.ts';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Elemento HTML (section para bloques con título, div por omisión). */
  as?: 'div' | 'section' | 'article';
  /** Relleno interno: none para tablas a sangre, md por omisión. */
  padding?: 'none' | 'sm' | 'md' | 'lg';
  /** Realza la tarjeta (resultado principal). */
  tone?: 'default' | 'primary';
  /**
   * glass (por omisión): vidrio esmerilado. solid: superficie opaca, para tarjetas
   * con tablas largas (evita recalcular el desenfoque detrás de cientos de filas).
   */
  surface?: 'glass' | 'solid';
}

const RELLENO = { none: '', sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' } as const;

/** Superficie elevada (vidrio esmerilado) para agrupar contenido. */
export function Card({ as: Tag = 'div', padding = 'md', tone = 'default', surface = 'glass', className, ...rest }: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-card border shadow-card',
        surface === 'glass' ? 'vidrio' : 'bg-surface',
        tone === 'primary' ? 'border-primary/35' : surface === 'glass' ? 'border-glass-line' : 'border-line',
        RELLENO[padding],
        className,
      )}
      {...rest}
    />
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Botones o controles a la derecha del título. */
  actions?: ReactNode;
  /** Nivel del encabezado (h2 por omisión). */
  level?: 2 | 3;
  className?: string;
}

/** Título de tarjeta con descripción y acciones opcionales. */
export function CardHeader({ title, description, actions, level = 2, className }: CardHeaderProps) {
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2', className)}>
      <div className="min-w-0">
        <H className="text-base font-semibold tracking-tight text-ink sm:text-lg">{title}</H>
        {description ? <p className="mt-0.5 text-sm text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
