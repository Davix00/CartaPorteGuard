import { useState, type ReactNode } from 'react';
import { CatalogoContext } from './catalogo-context.ts';
import { obtenerCatalogo, type ClienteCatalogo } from './cliente.ts';

/** Inicia el worker del catálogo (una vez) y lo pone a disposición de `useCatalogo()`. */
export function CatalogoProvider({ children, cliente }: { children: ReactNode; cliente?: ClienteCatalogo }) {
  const [valor] = useState(() => cliente ?? obtenerCatalogo());
  return <CatalogoContext.Provider value={valor}>{children}</CatalogoContext.Provider>;
}
