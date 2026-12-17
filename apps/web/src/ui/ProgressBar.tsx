import { cn } from './cn.ts';

export interface ProgressBarProps {
  /** Avance 0–1; sin valor se muestra indeterminado. */
  value?: number | undefined;
  /** Nombre accesible. */
  label: string;
  className?: string;
}

/** Barra de avance (determinada o indeterminada). */
export function ProgressBar({ value, label, className }: ProgressBarProps) {
  const pct = value === undefined ? undefined : Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-surface-2', className)}
    >
      {pct === undefined ? (
        <div className="absolute inset-y-0 w-2/5 animate-shimmer rounded-full bg-primary/70" />
      ) : (
        <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
      )}
    </div>
  );
}
