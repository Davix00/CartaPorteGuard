import { createContext, useContext } from 'react';

export type ToastTone = 'ok' | 'advertencia' | 'error' | 'info';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  /** Milisegundos visibles (por omisión 2400). */
  duration?: number;
}

export interface ToastApi {
  /** Muestra un aviso breve en la parte inferior; lo anuncian los lectores de pantalla. */
  notify(opciones: ToastOptions | string): void;
}

export const ToastContext = createContext<ToastApi | null>(null);

/** Acceso al sistema de avisos. Requiere `<ToastProvider>` (ya está en main.tsx). */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return ctx;
}
