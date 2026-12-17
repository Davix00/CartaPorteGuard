import { motion } from 'motion/react';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';
import { transicionSuave } from './motion.ts';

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
  className?: string;
}

/**
 * Pestañas accesibles (patrón WAI-ARIA tabs): flechas ←/→, Inicio y Fin mueven
 * el foco y activan la pestaña; solo la pestaña activa está en el orden de tabulación.
 */
export function Tabs<K extends string>({ items, value, onChange, label, idPrefix, className }: TabsProps<K>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const mover = (e: KeyboardEvent<HTMLDivElement>) => {
    const actual = items.findIndex((t) => t.id === value);
    let siguiente = -1;
    if (e.key === 'ArrowRight') siguiente = (actual + 1) % items.length;
    else if (e.key === 'ArrowLeft') siguiente = (actual - 1 + items.length) % items.length;
    else if (e.key === 'Home') siguiente = 0;
    else if (e.key === 'End') siguiente = items.length - 1;
    if (siguiente < 0) return;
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
      className={cn('grid grid-flow-col auto-cols-fr gap-1 rounded-control bg-surface-2 p-1 sm:inline-grid sm:auto-cols-auto', className)}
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
              'relative flex min-h-11 items-center justify-center gap-2 rounded-[calc(var(--radius-control)-2px)] px-3 text-sm font-medium transition-colors duration-150 sm:px-4',
              activa ? 'text-ink' : 'text-ink-muted hover:text-ink',
            )}
          >
            {activa ? (
              <motion.span
                layoutId={`${idPrefix}-indicador`}
                transition={transicionSuave}
                className="absolute inset-0 rounded-[calc(var(--radius-control)-2px)] bg-surface shadow-card"
                aria-hidden="true"
              />
            ) : null}
            <span className="relative flex items-center gap-2">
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
  className?: string;
}

/** Panel asociado a una pestaña (role="tabpanel", enfocable). */
export function TabPanel({ id, idPrefix, children, className }: TabPanelProps) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} tabIndex={0} className={cn('focus-visible:outline-offset-4', className)}>
      {children}
    </div>
  );
}
