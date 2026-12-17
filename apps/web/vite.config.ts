import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Versión de los datos (generada por `npm run data`): se inyecta para el `?v=` de las URL y el pie de página. */
const datos = JSON.parse(readFileSync(new URL('./public/data/meta.json', import.meta.url), 'utf8')) as unknown;

export default defineConfig({
  // Rutas relativas: la app funciona servida desde la raíz o desde una subcarpeta.
  base: './',
  plugins: [react(), tailwindcss()],
  define: {
    __DATOS__: JSON.stringify(datos),
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
  },
});
