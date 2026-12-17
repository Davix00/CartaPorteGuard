import { useCallback, useEffect, useRef, useState } from 'react';
import { agregarAlHistorial, guardarHistorial, leerHistorial, type Almacen, type EntradaHistorial } from './historial.ts';

/** `localStorage` si se puede usar; `null` si el navegador lo bloquea (modo privado, políticas). */
function almacenLocal(): Almacen | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Búsquedas recientes (localStorage). Se guardan solo en este navegador. */
export function useHistorial() {
  const [lista, setLista] = useState<EntradaHistorial[]>(() => leerHistorial(almacenLocal()));
  const montado = useRef(false);

  // Persistir después de cada cambio (no en el primer render: no hay nada nuevo que guardar).
  useEffect(() => {
    if (!montado.current) {
      montado.current = true;
      return;
    }
    guardarHistorial(almacenLocal(), lista);
  }, [lista]);

  const registrar = useCallback((entrada: Omit<EntradaHistorial, 'fecha'>) => {
    const fecha = Date.now();
    setLista((l) => agregarAlHistorial(l, { ...entrada, fecha }));
  }, []);

  const borrar = useCallback(() => setLista([]), []);

  return { historial: lista, registrar, borrar };
}
