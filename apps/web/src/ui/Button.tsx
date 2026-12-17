import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: acción principal (una por bloque) · secondary: acciones comunes · ghost: acciones discretas · danger: destructivas. */
  variant?: ButtonVariant;
  /** sm 36 px · md 44 px (por omisión, objetivo táctil) · lg 52 px. */
  size?: ButtonSize;
  /** Ícono a la izquierda del texto. */
  icon?: NombreIcono;
  /** Muestra un indicador y desactiva el botón. */
  loading?: boolean;
  fullWidth?: boolean;
  /** Permite que el texto ocupe varias líneas (chips con textos largos). */
  wrap?: boolean;
  children?: ReactNode;
}

const VARIANTES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover shadow-sm',
  secondary: 'bg-surface text-ink border border-line-strong/60 hover:bg-surface-2 hover:border-line-strong',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'bg-surface text-error border border-error/50 hover:bg-error-soft',
};

const TAMANOS: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 text-sm gap-1.5',
  md: 'min-h-11 px-4 text-[0.9375rem] gap-2',
  lg: 'min-h-13 px-5 text-base gap-2',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  loading = false,
  fullWidth = false,
  wrap = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center rounded-control font-medium',
        wrap ? 'py-1.5 text-left' : 'whitespace-nowrap',
        'transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px',
        'disabled:pointer-events-none disabled:opacity-55',
        VARIANTES[variant],
        TAMANOS[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} /> : null}
      {children}
    </button>
  );
}

/** Indicador de actividad circular; hereda el color del texto. */
export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={cn('animate-spin', className)}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
