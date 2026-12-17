import { useRef, type KeyboardEvent } from 'react';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';

export interface SegmentOption<V extends string> {
  value: V;
  label: string;
  icon?: NombreIcono;
  /** Muestra solo el ícono (la etiqueta queda como nombre accesible y title). */
  iconOnly?: boolean;
}

export interface SegmentedControlProps<V extends string> {
  options: readonly SegmentOption<V>[];
  value: V;
  onChange(value: V): void;
  /** Nombre accesible del grupo. */
  label: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** Selector de una opción entre pocas (radiogroup): tema, filtros. Flechas para cambiar. */
export function SegmentedControl<V extends string>({ options, value, onChange, label, size = 'md', className }: SegmentedControlProps<V>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const mover = (e: KeyboardEvent<HTMLDivElement>) => {
    const actual = options.findIndex((o) => o.value === value);
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const i = (actual + delta + options.length) % options.length;
    const o = options[i];
    if (!o) return;
    onChange(o.value);
    refs.current[i]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={mover} className={cn('inline-flex rounded-control border border-line bg-surface-2 p-0.5', className)}>
      {options.map((o, i) => {
        const activo = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={activo}
            aria-label={o.iconOnly ? o.label : undefined}
            title={o.iconOnly ? o.label : undefined}
            tabIndex={activo ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-[calc(var(--radius-control)-3px)] font-medium transition-colors duration-150',
              size === 'sm' ? 'min-h-8 min-w-8 px-2 text-xs' : 'min-h-9 min-w-9 px-2.5 text-sm',
              activo ? 'bg-surface text-ink shadow-card' : 'text-ink-muted hover:text-ink',
            )}
          >
            {o.icon ? <Icon name={o.icon} size={size === 'sm' ? 15 : 17} className={activo ? 'text-primary' : undefined} /> : null}
            {o.iconOnly ? null : o.label}
          </button>
        );
      })}
    </div>
  );
}
