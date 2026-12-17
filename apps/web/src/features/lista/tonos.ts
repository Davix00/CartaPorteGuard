/** Clases (literales, para que Tailwind las encuentre) e íconos por tono del semáforo. */
import type { NombreIcono } from '../../ui/index.ts';
import type { TonoEstado } from './estados.ts';

export const TEXTO_TONO: Record<TonoEstado, string> = {
  ok: 'text-ok',
  advertencia: 'text-warn',
  error: 'text-error',
  info: 'text-primary',
  neutral: 'text-ink-muted',
};

export const FONDO_TONO: Record<TonoEstado, string> = {
  ok: 'bg-ok',
  advertencia: 'bg-warn',
  error: 'bg-error',
  info: 'bg-primary',
  neutral: 'bg-line-strong',
};

/** Marca de color a la izquierda de la fila (además del texto del estado). */
export const MARCA_TONO: Record<TonoEstado, string> = {
  ok: 'shadow-[inset_3px_0_0_var(--ok)]',
  advertencia: 'shadow-[inset_3px_0_0_var(--warn)]',
  error: 'shadow-[inset_3px_0_0_var(--error)]',
  info: 'shadow-[inset_3px_0_0_var(--primary)]',
  neutral: 'shadow-[inset_3px_0_0_var(--line-strong)]',
};

export const ICONO_TONO: Record<TonoEstado, NombreIcono> = {
  ok: 'ok',
  advertencia: 'alerta',
  error: 'error',
  info: 'info',
  neutral: 'circulo',
};
