/// <reference types="vite/client" />
import type { DatosMeta } from '@ccp/engine';

declare global {
  /** meta.json de los datos generados (inyectado por vite.config.ts con `define`). */
  const __DATOS__: DatosMeta;
}

export {};
