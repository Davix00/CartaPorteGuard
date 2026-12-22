/**
 * Páginas estáticas y portada con contenido en el HTML servido.
 *
 * En el build:
 * - rellena #root de index.html con la app ya pintada (src/paginas/render.tsx) y agrega su JSON-LD;
 * - escribe cada página como `<ruta>/index.html`, sin JavaScript de la app y con su misma hoja de estilos;
 *   Vercel las sirve en la URL limpia (/claves/cemento) sin configuración;
 * - escribe sitemap.xml y robots.txt con MARCA.sitio.
 * En `npm run dev` sirve las mismas páginas al vuelo.
 */
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { MARCA } from '../../src/app/marca.ts';
import type * as render from '../../src/paginas/render.tsx';

type Render = typeof render;
type Pagina = ReturnType<Render['paginas']>[number];

const MODULO = '/src/paginas/render.tsx';
const RAIZ = new URL('../../', import.meta.url);
const leer = (ruta: string) => readFileSync(new URL(ruta, RAIZ), 'utf8');

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** `<` escapado: un texto con «</script>» no puede cerrar la etiqueta. */
const jsonLd = (datos: unknown[]) => datos.map((d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`).join('\n    ');

/** El script que aplica el tema antes de pintar se toma de index.html: hay una sola copia. */
function scriptDeTema(): string {
  const s = /<script>[\s\S]*?ccp-tema[\s\S]*?<\/script>/.exec(leer('index.html'))?.[0];
  if (!s) throw new Error('index.html: no encontré el script que aplica el tema.');
  return s;
}

function documento(p: Pagina, estilos: string): string {
  const url = `${MARCA.sitio}${p.ruta}`;
  const imagen = `${MARCA.sitio}${MARCA.imagen.ruta}`;
  return `<!doctype html>
<html lang="es-MX">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapar(p.titulo)}</title>
    <meta name="description" content="${escapar(p.descripcion)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:locale" content="es_MX" />
    <meta property="og:site_name" content="${escapar(MARCA.nombre)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escapar(p.titulo)}" />
    <meta property="og:description" content="${escapar(p.descripcion)}" />
    <meta property="og:image" content="${imagen}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="${MARCA.imagen.ancho}" />
    <meta property="og:image:height" content="${MARCA.imagen.alto}" />
    <meta property="og:image:alt" content="${escapar(MARCA.imagenAlt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#f6f7eb" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    ${scriptDeTema()}
    <link rel="stylesheet" href="${estilos}" />
    ${jsonLd(p.jsonLd)}
  </head>
  <body>
    ${p.cuerpo}
  </body>
</html>
`;
}

function sitemap(rutas: readonly string[]): string {
  const urls = rutas.map((r) => `  <url><loc>${MARCA.sitio}${r}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

const robots = () => `User-agent: *\nAllow: /\n\nSitemap: ${MARCA.sitio}/sitemap.xml\n`;

export function paginasEstaticas(define: Record<string, string>): Plugin {
  let build = false;
  let modulo: Render | undefined;
  let listas: Pagina[] = [];
  const catalogo = () => JSON.parse(leer('public/data/catalogo.json')) as Parameters<Render['paginas']>[0];

  return {
    name: 'paginas-estaticas',
    configResolved(c) {
      build = c.command === 'build';
    },

    /** Un servidor de Vite solo para cargar el módulo TSX en Node; se cierra enseguida. */
    async buildStart() {
      if (!build) return;
      const servidor = await createServer({
        root: decodeURIComponent(RAIZ.pathname).replace(/^\/([A-Za-z]:)/, '$1'),
        configFile: false,
        appType: 'custom',
        logLevel: 'error',
        define,
        plugins: [react()],
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true },
      });
      try {
        modulo = (await servidor.ssrLoadModule(MODULO)) as Render;
        listas = modulo.paginas(catalogo());
      } finally {
        await servidor.close();
      }
    },

    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!modulo) return html;
        const verificacion = MARCA.verificacionGoogle ? `<meta name="google-site-verification" content="${escapar(MARCA.verificacionGoogle)}" />\n    ` : '';
        const hueco = '<div id="root"></div>';
        if (!html.includes(hueco)) throw new Error('index.html: no encontré <div id="root"></div>.');
        const cuerpo = modulo.portada();
        const cabeza = `  ${verificacion}${jsonLd(modulo.JSON_LD_PORTADA)}\n  </head>`;
        return html.replace(hueco, () => `<div id="root">${cuerpo}</div>`).replace('</head>', () => cabeza);
      },
    },

    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const css = Object.keys(bundle).filter((f) => f.endsWith('.css'));
        if (css.length !== 1) throw new Error(`Esperaba una hoja de estilos y hay ${css.length}: ${css.join(', ')}`);
        for (const p of listas) this.emitFile({ type: 'asset', fileName: `${p.ruta.slice(1)}/index.html`, source: documento(p, `/${css[0]}`) });
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(['/', ...listas.map((p) => p.ruta)]) });
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots() });
      },
    },

    configureServer(servidor: ViteDevServer) {
      servidor.middlewares.use((req, res, sigue) => {
        const ruta = (req.url ?? '/').split(/[?#]/)[0]!;
        const enviar = (tipo: string, texto: string) => {
          res.setHeader('Content-Type', `${tipo}; charset=utf-8`);
          res.end(texto);
        };
        if (ruta === '/robots.txt') return enviar('text/plain', robots());
        if (ruta !== '/sitemap.xml' && !/^\/[a-z0-9/-]+$/.test(ruta)) return sigue();
        servidor
          .ssrLoadModule(MODULO)
          .then((m) => {
            const todas = (m as Render).paginas(catalogo());
            if (ruta === '/sitemap.xml') return enviar('application/xml', sitemap(['/', ...todas.map((p) => p.ruta)]));
            const p = todas.find((x) => x.ruta === ruta.replace(/\/$/, ''));
            if (!p) return sigue();
            enviar('text/html', documento(p, '/src/index.css'));
          })
          .catch(sigue);
      });
    },
  };
}
