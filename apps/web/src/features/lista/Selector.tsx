import { useId, type ReactNode } from 'react';
import { cn, Icon } from '../../ui/index.ts';

export interface OpcionSelector {
  valor: number;
  texto: string;
}

export interface SelectorProps {
  label: ReactNode;
  valor: number;
  opciones: readonly OpcionSelector[];
  onCambio(valor: number): void;
  hint?: ReactNode;
  className?: string;
}

/** Lista desplegable nativa con el estilo de los campos del sistema de diseño (teclado y lectores de pantalla nativos). */
export function Selector({ label, valor, opciones, onCambio, hint, className }: SelectorProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={valor}
          onChange={(e) => onCambio(Number(e.target.value))}
          aria-describedby={hint ? `${id}-ayuda` : undefined}
          className={cn(
            'min-h-11 w-full cursor-pointer appearance-none truncate rounded-control border border-line-strong/70 bg-surface py-2 pr-10 pl-3.5 text-[0.9375rem] text-ink',
            'transition-[border-color,box-shadow] duration-150 hover:border-line-strong',
            'focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/25 focus-visible:outline-none',
          )}
        >
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
        <Icon name="derecha" size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 rotate-90 text-ink-muted" />
      </div>
      {hint ? (
        <p id={`${id}-ayuda`} className="mt-1.5 text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
