import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ButtonSize, ButtonVariant } from './Button.tsx';
import { Button } from './Button.tsx';
import { copiarTexto } from './clipboard.ts';
import { Icon } from './Icon.tsx';
import { useToast } from './toast-context.ts';

export interface CopyButtonProps {
  /** Texto que se copia. */
  text: string;
  /** Texto del botón (por omisión "Copiar"). */
  label?: string;
  /** Texto mientras se confirma (por omisión "Copiado"). */
  copiedLabel?: string;
  /** Si se da, además muestra un toast con este mensaje. */
  toastMessage?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Solo ícono (requiere `label` como nombre accesible). */
  iconOnly?: boolean;
  className?: string;
}

/** Botón que copia al portapapeles y confirma con un cambio de ícono y texto durante 1.6 s. */
export function CopyButton({
  text,
  label = 'Copiar',
  copiedLabel = 'Copiado',
  toastMessage,
  variant = 'secondary',
  size = 'sm',
  iconOnly = false,
  className,
}: CopyButtonProps) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'error'>('listo');
  const temporizador = useRef<number | undefined>(undefined);
  const { notify } = useToast();

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  async function copiar() {
    window.clearTimeout(temporizador.current);
    try {
      await copiarTexto(text);
      setEstado('copiado');
      if (toastMessage) notify({ message: toastMessage, tone: 'ok' });
    } catch {
      setEstado('error');
      notify({ message: 'No se pudo copiar; selecciona el texto a mano.', tone: 'error' });
    }
    temporizador.current = window.setTimeout(() => setEstado('listo'), 1600);
  }

  const texto = estado === 'copiado' ? copiedLabel : estado === 'error' ? 'Sin copiar' : label;
  return (
    <Button
      variant={variant}
      size={size}
      onClick={copiar}
      className={className}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
    >
      <span className="relative inline-grid size-4 place-items-center">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={estado}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.14 }}
            className={estado === 'copiado' ? 'text-ok' : estado === 'error' ? 'text-error' : undefined}
          >
            <Icon name={estado === 'copiado' ? 'check' : estado === 'error' ? 'alerta' : 'copiar'} size={16} />
          </motion.span>
        </AnimatePresence>
      </span>
      {iconOnly ? null : <span>{texto}</span>}
      <span className="sr-only" aria-live="polite">
        {estado === 'copiado' ? copiedLabel : ''}
      </span>
    </Button>
  );
}
