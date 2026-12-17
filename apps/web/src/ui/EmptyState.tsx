import type { ReactNode } from 'react';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';

export interface EmptyStateProps {
  icon?: NombreIcono;
  title: ReactNode;
  description?: ReactNode;
  /** Botón o enlace de acción. */
  action?: ReactNode;
  className?: string;
}

/** Estado vacío: qué falta y qué hacer a continuación. */
export function EmptyState({ icon = 'info', title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center sm:py-14', className)}>
      <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-ink-muted">
        <Icon name={icon} size={22} />
      </span>
      <p className="mt-4 text-base font-semibold text-ink">{title}</p>
      {description ? <div className="mt-1 max-w-md text-sm text-ink-muted">{description}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
