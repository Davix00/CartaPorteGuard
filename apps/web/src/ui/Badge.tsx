import type { ReactNode } from 'react';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';

/** Tonos de semáforo; coinciden con `TonoSemaforo` del motor (`mpInfo(...).tono`, `confianza(...).tono`). */
export type BadgeTone = 'ok' | 'advertencia' | 'error' | 'info' | 'neutral';

const TONOS: Record<BadgeTone, { clase: string; icono: NombreIcono | null }> = {
  ok: { clase: 'bg-ok-soft text-ok', icono: 'ok' },
  advertencia: { clase: 'bg-warn-soft text-warn', icono: 'alerta' },
  error: { clase: 'bg-error-soft text-error', icono: 'error' },
  info: { clase: 'bg-primary-soft text-primary', icono: 'info' },
  neutral: { clase: 'bg-surface-2 text-ink-muted', icono: null },
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  /** Muestra el ícono del tono (por omisión sí): el color nunca es la única señal. */
  withIcon?: boolean;
  /** Texto para lectores de pantalla cuando el contenido visible es solo un número. */
  srLabel?: string;
  className?: string;
}

/** Etiqueta de estado tipo semáforo: ok / advertencia / error (+ info y neutral). */
export function Badge({ tone = 'neutral', children, withIcon = true, srLabel, className }: BadgeProps) {
  const t = TONOS[tone];
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap',
        t.clase,
        className,
      )}
    >
      {withIcon && t.icono ? <Icon name={t.icono} size={14} className="shrink-0" /> : null}
      {srLabel ? <span className="sr-only">{srLabel}: </span> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}
