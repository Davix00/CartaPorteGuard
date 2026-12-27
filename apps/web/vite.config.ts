import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { paginasEstaticas } from './scripts/paginas/plugin.ts';
import { MARCADORES_HTML } from './src/app/marca.ts';

/** Versión de los datos (generada por `npm run data`): se inyecta para el `?v=` de las URL y el pie de página. */
const datos = JSON.parse(readFileSync(new URL('./public/data/meta.json', import.meta.url), 'utf8')) as unknown;

const escaparHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Reemplaza %MARCA_…% en index.html con los textos de src/app/marca.ts; un marcador desconocido detiene el build. */
function marcaEnHtml(): Plugin {
  return {
    name: 'marca-en-html',
    transformIndexHtml(html) {
      return html.replace(/%MARCA_([A-Z_]+)%/g, (_, clave: string) => {
        const valor = MARCADORES_HTML[clave];
        if (valor === undefined) throw new Error(`index.html: marcador %MARCA_${clave}% sin valor en src/app/marca.ts`);
        return escaparHtml(valor);
      });
    },
  };
}

/** Versión que va en los reportes de error. Vercel da el commit publicado; en local queda solo la de package.json. */
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);

const define = { __DATOS__: JSON.stringify(datos), __VERSION__: JSON.stringify(commit ? `${version} (${commit})` : version) };

export default defineConfig({
  // Rutas relativas: la app funciona servida desde la raíz o desde una subcarpeta.
  base: './',
  plugins: [react(), tailwindcss(), marcaEnHtml(), paginasEstaticas(define)],
  define,
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
  },
});
