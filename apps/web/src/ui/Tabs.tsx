import { motion } from 'motion/react';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';
import { transicionSuave } from './motion.ts';
import { pestanaConTecla } from './teclado.ts';

export interface TabItem<K extends string> {
  id: K;
  label: string;
  /** Texto en pantallas angostas (< 640 px). */
  shortLabel?: string;
  icon?: NombreIcono;
}

export interface TabsProps<K extends string> {
  items: readonly TabItem<K>[];
  value: K;
  onChange(id: K): void;
  /** Nombre accesible de la lista de pestañas. */
  label: string;
  /** Prefijo de ids; debe coincidir con el de <TabPanel>. */
  idPrefix: string;
  /** `secundaria`: segundo nivel dentro de una pestaña; subrayado, sin el fondo del menú principal. */
  variant?: 'principal' | 'secundaria';
  className?: string;
}

/**
 * Pestañas accesibles (patrón WAI-ARIA tabs): flechas ←/→, Inicio y Fin mueven
 * el foco y activan la pestaña; solo la pestaña activa está en el orden de tabulación.
 */
export function Tabs<K extends string>({ items, value, onChange, label, idPrefix, variant = 'principal', className }: TabsProps<K>) {
  const secundaria = variant === 'secundaria';
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const mover = (e: KeyboardEvent<HTMLDivElement>) => {
    const siguiente = pestanaConTecla(
      e.key,
      items.findIndex((t) => t.id === value),
      items.length,
    );
    if (siguiente === null) return;
    e.preventDefault();
    const item = items[siguiente];
    if (!item) return;
    onChange(item.id);
    refs.current[siguiente]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      onKeyDown={mover}
      className={cn(
        'grid grid-flow-col auto-cols-fr',
        secundaria ? 'border-b border-line-strong/40 sm:justify-start sm:auto-cols-auto sm:gap-2' : 'gap-1 rounded-control bg-surface-2 p-1 sm:inline-grid sm:auto-cols-auto',
        className,
      )}
    >
      {items.map((t, i) => {
        const activa = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${idPrefix}-tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={activa}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={activa ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={cn(
              'relative flex min-h-11 items-center justify-center gap-2 rounded-[calc(var(--radius-control)-2px)] font-medium transition-colors duration-150 sm:px-4',
              // En el teléfono el icono va arriba: cuatro apartados en una fila no caben con el icono al lado.
              secundaria ? 'px-3 text-sm' : 'px-1 py-1.5 text-xs sm:py-0 sm:text-sm',
              // El subrayado va sobre el lienzo, donde el texto solo puede ser ink o ink-muted (DESIGN.md).
              activa ? cn('font-semibold', secundaria ? 'text-ink' : 'text-primary') : 'text-ink-muted hover:text-ink',
            )}
          >
            {activa ? (
              <motion.span
                layoutId={`${idPrefix}-indicador`}
                transition={transicionSuave}
                className={cn(
                  'absolute',
                  secundaria ? 'inset-x-0 -bottom-px h-[3px] rounded-full bg-primary' : 'inset-0 rounded-[calc(var(--radius-control)-2px)] bg-primary-soft shadow-card ring-1 ring-primary/20',
                )}
                aria-hidden="true"
              />
            ) : null}
            <span className={cn('relative flex items-center', secundaria ? 'gap-2' : 'flex-col gap-0.5 sm:flex-row sm:gap-2')}>
              {t.icon ? <Icon name={t.icon} size={18} className={activa ? 'text-primary' : undefined} /> : null}
              {t.shortLabel ? (
                <>
                  <span className="sm:hidden">{t.shortLabel}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </>
              ) : (
                t.label
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps {
  id: string;
  idPrefix: string;
  children: ReactNode;
  /** `false` si lo primero del panel ya recibe el foco (p. ej. otro nivel de pestañas). */
  enfocable?: boolean;
  className?: string;
}

/** Panel asociado a una pestaña (role="tabpanel"). */
export function TabPanel({ id, idPrefix, children, enfocable = true, className }: TabPanelProps) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} tabIndex={enfocable ? 0 : undefined} className={cn('focus-visible:outline-offset-4', className)}>
      {children}
    </div>
  );
}
