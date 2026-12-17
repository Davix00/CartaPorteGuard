import type { ReactNode } from 'react';
import type { BadgeTone } from './Badge.tsx';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';

const TONOS: Record<BadgeTone, { caja: string; icono: NombreIcono; color: string }> = {
  ok: { caja: 'bg-ok-soft border-ok/30', icono: 'ok', color: 'text-ok' },
  advertencia: { caja: 'bg-warn-soft border-warn/30', icono: 'alerta', color: 'text-warn' },
  error: { caja: 'bg-error-soft border-error/30', icono: 'error', color: 'text-error' },
  info: { caja: 'bg-primary-soft border-primary/25', icono: 'info', color: 'text-primary' },
  neutral: { caja: 'bg-surface-2 border-line', icono: 'info', color: 'text-ink-muted' },
};

export interface CalloutProps {
  tone?: BadgeTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Aviso en línea (empate técnico, compatibilidad baja, error de lectura…). */
export function Callout({ tone = 'info', title, children, className }: CalloutProps) {
  const t = TONOS[tone];
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={cn('flex gap-3 rounded-control border px-4 py-3 text-sm', t.caja, className)}>
      <Icon name={t.icono} size={18} className={cn('mt-0.5 shrink-0', t.color)} />
      <div className="min-w-0 text-ink">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title ? 'mt-0.5 text-ink-muted' : '')}>{children}</div> : null}
      </div>
    </div>
  );
}
