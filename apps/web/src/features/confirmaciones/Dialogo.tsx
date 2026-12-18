import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../ui/index.ts';

export interface DialogoProps {
  abierto: boolean;
  onCerrar(): void;
  /** id del título (nombre accesible). */
  titulo: string;
  /** id de la descripción (para `alertdialog`). */
  descripcion?: string;
  /** `alertdialog` para confirmar acciones destructivas. */
  alerta?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Diálogo modal nativo (`<dialog>` + `showModal()`): el navegador atrapa el
 * foco, cierra con Esc, deja el resto de la página inerte y devuelve el foco
 * al cerrar. Clic fuera del contenido también cierra. La superficie la pone el
 * contenido (un `<Card>`), así hereda el estilo del sistema de diseño.
 */
export function Dialogo({ abierto, onCerrar, titulo, descripcion, alerta = false, className, children }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  // Sin desplazar la página de fondo mientras está abierto.
  useEffect(() => {
    if (!abierto) return;
    const html = document.documentElement;
    const antes = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = antes;
    };
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      role={alerta ? 'alertdialog' : undefined}
      aria-labelledby={titulo}
      aria-describedby={descripcion}
      onClose={onCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      className={cn(
        'm-auto overflow-visible bg-transparent p-0 text-ink backdrop:bg-canvas/80 backdrop:backdrop-blur-sm',
        className,
      )}
    >
      {abierto ? children : null}
    </dialog>
  );
}
