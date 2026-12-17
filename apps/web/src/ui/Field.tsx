import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from './cn.ts';

const CONTROL =
  'w-full rounded-control border border-line-strong/70 bg-surface text-ink placeholder:text-ink-muted/80 ' +
  'transition-[border-color,box-shadow] duration-150 hover:border-line-strong ' +
  'focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/25 ' +
  'disabled:opacity-60 aria-invalid:border-error';

interface Base {
  label: ReactNode;
  /** Oculta la etiqueta visualmente (sigue disponible para lectores de pantalla). */
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
}

export type TextInputProps = Base & Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { size?: 'md' | 'lg' };

/** Campo de texto con etiqueta, ayuda y error. `size="lg"` para la búsqueda principal. */
export function TextInput({ label, hideLabel, hint, error, size = 'md', className, id, ...rest }: TextInputProps) {
  const auto = useId();
  const idCampo = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={idCampo} className={cn('mb-1.5 block text-sm font-medium text-ink', hideLabel && 'sr-only')}>
        {label}
      </label>
      <input
        id={idCampo}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${idCampo}-ayuda` : undefined}
        className={cn(CONTROL, size === 'lg' ? 'min-h-13 px-4 text-lg' : 'min-h-11 px-3.5')}
        {...rest}
      />
      {hint || error ? (
        <p id={`${idCampo}-ayuda`} className={cn('mt-1.5 text-sm', error ? 'text-error' : 'text-ink-muted')}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}

export type TextAreaProps = Base & TextareaHTMLAttributes<HTMLTextAreaElement> & { mono?: boolean };

/** Área de texto (pegar listas o XML). `mono` para contenido técnico. */
export function TextArea({ label, hideLabel, hint, error, mono, className, id, rows = 6, ...rest }: TextAreaProps) {
  const auto = useId();
  const idCampo = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={idCampo} className={cn('mb-1.5 block text-sm font-medium text-ink', hideLabel && 'sr-only')}>
        {label}
      </label>
      <textarea
        id={idCampo}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${idCampo}-ayuda` : undefined}
        className={cn(CONTROL, 'px-3.5 py-3 leading-relaxed', mono ? 'font-mono text-[0.8125rem]' : 'text-sm')}
        {...rest}
      />
      {hint || error ? (
        <p id={`${idCampo}-ayuda`} className={cn('mt-1.5 text-sm', error ? 'text-error' : 'text-ink-muted')}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
}
