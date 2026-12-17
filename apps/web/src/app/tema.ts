/**
 * Tema claro/oscuro. Por omisión sigue al sistema (prefers-color-scheme); la
 * elección manual se recuerda en localStorage ("ccp-tema"). El script en línea
 * de index.html aplica lo mismo antes de pintar: mantener ambos en sincronía.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type PreferenciaTema = 'sistema' | 'claro' | 'oscuro';
export type Tema = 'light' | 'dark';

const CLAVE = 'ccp-tema';
const CONSULTA = '(prefers-color-scheme: dark)';
const COLOR_BARRA: Record<Tema, string> = { light: '#f3f5f7', dark: '#0e1114' };

export function leerPreferencia(): PreferenciaTema {
  try {
    const v = localStorage.getItem(CLAVE);
    if (v === 'sistema' || v === 'claro' || v === 'oscuro') return v;
  } catch {
    // almacenamiento bloqueado (modo privado, políticas): se usa el sistema
  }
  return 'sistema';
}

function guardarPreferencia(p: PreferenciaTema): void {
  try {
    localStorage.setItem(CLAVE, p);
  } catch {
    // no se pudo recordar; el tema igual se aplica en esta visita
  }
}

function sistemaOscuro(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(CONSULTA).matches;
}

export function resolverTema(p: PreferenciaTema, oscuroDelSistema = sistemaOscuro()): Tema {
  return p === 'oscuro' || (p === 'sistema' && oscuroDelSistema) ? 'dark' : 'light';
}

export function aplicarTema(t: Tema): void {
  const raiz = document.documentElement;
  raiz.dataset.theme = t;
  raiz.style.colorScheme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLOR_BARRA[t]);
}

/* Preferencia como almacén externo, para que todos los componentes la compartan. */
let preferencia: PreferenciaTema = typeof window === 'undefined' ? 'sistema' : leerPreferencia();
const oyentes = new Set<() => void>();
const suscribirPreferencia = (fn: () => void) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};

function suscribirSistema(fn: () => void) {
  const mq = window.matchMedia?.(CONSULTA);
  mq?.addEventListener('change', fn);
  return () => mq?.removeEventListener('change', fn);
}

/** Preferencia de tema (sistema/claro/oscuro), el tema resuelto y cómo cambiarla. */
export function useTema(): { preferencia: PreferenciaTema; tema: Tema; cambiar(p: PreferenciaTema): void } {
  const pref = useSyncExternalStore(suscribirPreferencia, () => preferencia, () => 'sistema' as const);
  const oscuro = useSyncExternalStore(suscribirSistema, sistemaOscuro, () => false);
  const tema = resolverTema(pref, oscuro);

  useEffect(() => aplicarTema(tema), [tema]);

  const cambiar = useCallback((p: PreferenciaTema) => {
    preferencia = p;
    guardarPreferencia(p);
    for (const fn of oyentes) fn();
  }, []);

  return { preferencia: pref, tema, cambiar };
}
