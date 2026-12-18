/** Textos y utilidades compartidos por el panel y las pestañas. */
import type { BadgeTone } from '../../ui/index.ts';

/** Aviso de privacidad del panel (texto aprobado). */
export const TEXTO_PRIVACIDAD = 'Se guardan solo en este navegador. Si borras los datos del navegador, se pierden: expórtalas para respaldar.';

/** "1 confirmación", "1,234 confirmaciones". */
export const cantidad = (n: number): string => `${n.toLocaleString('es-MX')} ${n === 1 ? 'confirmación' : 'confirmaciones'}`;

/** Resultado de una acción del panel, con una acción opcional (p. ej. deshacer). */
export interface Aviso {
  tono: Extract<BadgeTone, 'ok' | 'advertencia' | 'error' | 'info'>;
  texto: string;
  accion?: { texto: string; hacer(): void };
}

/** Descarga un texto como archivo. */
export function descargarTexto(nombre: string, contenido: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** "La clave 25172003 quedó confirmada para «…»". Recorta descripciones largas. */
export const recortar = (s: string, n = 60): string => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
