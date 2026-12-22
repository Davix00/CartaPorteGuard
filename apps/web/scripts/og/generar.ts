/**
 * Genera las imágenes para compartir a partir de plantillas HTML, con Edge (o Chrome) sin ventana:
 *   public/og.png                1200×627  vista previa en LinkedIn, X, WhatsApp… (og:image, twitter:image)
 *   public/apple-touch-icon.png  180×180   ícono al agregar la app a la pantalla de inicio (iOS)
 *
 * Uso (desde la raíz del repo):
 *   npm run og
 *
 * Las plantillas (og.html, icono.html) toman los tokens del tema claro y la geometría de las manchas
 * de src/index.css, el escudo de public/favicon.svg y los textos de src/app/marca.ts; así la imagen
 * sigue a la app. Cambia la plantilla, corre `npm run og` y versiona los PNG que resulten.
 *
 * Navegador: la variable NAVEGADOR (ruta del ejecutable) o, por omisión, Edge o Chrome en sus rutas
 * habituales. Las fuentes son las del sistema (Segoe UI Variable y Cascadia Mono): genera en
 * Windows 11 para que salga igual que la app.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';
import { MARCA } from '../../src/app/marca.ts';

const AQUI = dirname(fileURLToPath(import.meta.url));
const WEB = resolve(AQUI, '../..');
const PUBLICO = join(WEB, 'public');

/** og.png: LinkedIn pide < 5 MB; nos quedamos muy por debajo para que cargue rápido. */
const MAX_BYTES = 1024 * 1024;
const AVISO_BYTES = 300 * 1024;

interface Imagen {
  plantilla: string;
  salida: string;
  ancho: number;
  alto: number;
}

const IMAGENES: readonly Imagen[] = [
  { plantilla: 'og.html', salida: 'og.png', ancho: MARCA.imagen.ancho, alto: MARCA.imagen.alto },
  { plantilla: 'icono.html', salida: 'apple-touch-icon.png', ancho: 180, alto: 180 },
];

const NAVEGADORES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

function buscarNavegador(): string {
  const propio = process.env.NAVEGADOR;
  if (propio) {
    if (!existsSync(propio)) throw new Error(`NAVEGADOR=${propio} no existe.`);
    return propio;
  }
  const hallado = NAVEGADORES.find((r) => existsSync(r));
  if (!hallado) throw new Error('No encontré Edge ni Chrome. Indica la ruta del ejecutable en la variable NAVEGADOR.');
  return hallado;
}

const escaparHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Tokens y manchas del tema claro, leídos de src/index.css (la única fuente). */
function estilosDeLaApp(): { tokens: string; manchas: string } {
  const css = readFileSync(join(WEB, 'src', 'index.css'), 'utf8');
  const claro = /:root,\s*\[data-theme='light'\]\s*\{([^}]*)\}/.exec(css)?.[1];
  if (!claro) throw new Error("src/index.css: no encontré el bloque del tema claro (:root, [data-theme='light'] { … }).");
  const valor = (nombre: string) => {
    const v = new RegExp(`${nombre}:\\s*([^;]+);`).exec(css)?.[1];
    if (!v) throw new Error(`src/index.css: no encontré ${nombre}.`);
    return v.trim();
  };
  const manchas = /\.fondo-manchas\s*\{[^}]*?background:\s*([^;]+);/.exec(css)?.[1];
  if (!manchas) throw new Error('src/index.css: no encontré el background de .fondo-manchas.');
  const extra = ['--glass-filter', '--font-sans', '--font-mono', '--shadow-raised'].map((n) => `  ${n}: ${valor(n)};`).join('\n');
  return { tokens: `:root {${claro.trimEnd()}\n${extra}\n}`, manchas: manchas.trim() };
}

function rellenar(plantilla: string, valores: Readonly<Record<string, string>>): string {
  return plantilla.replace(/\{\{([A-Z_]+)\}\}/g, (_, clave: string) => {
    const v = valores[clave];
    if (v === undefined) throw new Error(`Plantilla: marcador {{${clave}}} sin valor.`);
    return v;
  });
}

/** Lee un PNG y devuelve sus bytes con su ancho y alto (cabecera IHDR). */
function leerPng(archivo: string): { bytes: Buffer; ancho: number; alto: number } {
  const bytes = readFileSync(archivo);
  if (bytes.length < 33 || bytes.toString('latin1', 1, 4) !== 'PNG' || bytes.toString('latin1', 12, 16) !== 'IHDR') {
    throw new Error(`${archivo} no es un PNG.`);
  }
  return { bytes, ancho: bytes.readUInt32BE(16), alto: bytes.readUInt32BE(20) };
}

/**
 * Declara el espacio de color: el navegador ya pinta en sRGB (--force-color-profile=srgb), pero su
 * PNG no lo dice. Inserta un bloque sRGB (intención perceptual) justo después de IHDR.
 */
function marcarSrgb(archivo: string, bytes: Buffer): void {
  // Los bloques de color van antes de los datos (IDAT): si ya hay uno, no se toca.
  for (let o = 8; o + 8 <= bytes.length; o += 12 + bytes.readUInt32BE(o)) {
    const tipo = bytes.toString('latin1', o + 4, o + 8);
    if (tipo === 'sRGB' || tipo === 'iCCP') return;
    if (tipo === 'IDAT') break;
  }
  const tipoYDatos = Buffer.from([0x73, 0x52, 0x47, 0x42, 0]); // «sRGB» + 0 (perceptual)
  const bloque = Buffer.alloc(4 + tipoYDatos.length + 4);
  bloque.writeUInt32BE(1, 0);
  tipoYDatos.copy(bloque, 4);
  bloque.writeUInt32BE(crc32(tipoYDatos), 4 + tipoYDatos.length);
  const finIhdr = 8 + 4 + 4 + 13 + 4;
  writeFileSync(archivo, Buffer.concat([bytes.subarray(0, finIhdr), bloque, bytes.subarray(finIhdr)]));
}

function fotografiar(navegador: string, html: string, salida: string, ancho: number, alto: number, perfil: string): void {
  rmSync(salida, { force: true });
  execFileSync(
    navegador,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--force-color-profile=srgb',
      '--force-device-scale-factor=1',
      `--user-data-dir=${perfil}`,
      `--window-size=${ancho},${alto}`,
      `--screenshot=${salida}`,
      pathToFileURL(html).href,
    ],
    { stdio: 'pipe', timeout: 60_000 },
  );
  if (!existsSync(salida)) throw new Error(`El navegador no escribió ${salida}.`);
  const png = leerPng(salida);
  if (png.ancho !== ancho || png.alto !== alto) {
    throw new Error(`${salida}: salió de ${png.ancho}×${png.alto} y debía ser ${ancho}×${alto}.`);
  }
  marcarSrgb(salida, png.bytes);
}

const navegador = buscarNavegador();
const { tokens, manchas } = estilosDeLaApp();
const escudo = readFileSync(join(PUBLICO, 'favicon.svg'), 'utf8').trim();
const [nombreA, nombreB] = MARCA.partes;
// «sin sustos» en coral, si el lema lo trae.
const lema = escaparHtml(MARCA.subtitulo).replace(/(sin sustos)$/, '<em>$1</em>');
const valores = { TOKENS: tokens, MANCHAS: manchas, ESCUDO: escudo, NOMBRE_A: escaparHtml(nombreA), NOMBRE_B: escaparHtml(nombreB), LEMA: lema, COMPAT: String(MARCA.imagenEjemplo.compat) };

const tmp = mkdtempSync(join(tmpdir(), 'ccp-og-'));
try {
  for (const img of IMAGENES) {
    const html = join(tmp, img.plantilla);
    writeFileSync(html, rellenar(readFileSync(join(AQUI, img.plantilla), 'utf8'), valores));
    const salida = join(PUBLICO, img.salida);
    fotografiar(navegador, html, salida, img.ancho, img.alto, join(tmp, 'perfil'));
    const bytes = statSync(salida).size;
    if (bytes > MAX_BYTES) throw new Error(`${img.salida} pesa ${Math.round(bytes / 1024)} kB (máximo ${MAX_BYTES / 1024} kB).`);
    const aviso = bytes > AVISO_BYTES ? ` (más de ${AVISO_BYTES / 1024} kB: conviene aligerar la plantilla)` : '';
    console.log(`${relative(process.cwd(), salida)}  ${img.ancho}×${img.alto}  ${Math.round(bytes / 1024)} kB${aviso}`);
  }
} finally {
  // Edge puede tardar en soltar el perfil temporal; si no se borra, no pasa nada.
  try {
    rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* queda en la carpeta temporal del sistema */
  }
}
