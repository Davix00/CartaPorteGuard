/**
 * Genera un conjunto de prueba sintético a partir del catálogo público, para
 * medir el motor con textos que nadie miró al ajustarlo.
 *
 *   npm run banco:generar -- --salida=capturas/prueba.csv [--semilla=7] [--n=150] [--excluir=a.csv,b.csv]
 *
 * Por categoría (n filas cada una):
 *   A exacta           la descripción tal cual
 *   B marca inventada  marca que no existe, al inicio o en medio, con medidas y empaque
 *   B marca-palabra    marca que también es una palabra del catálogo («AURORA», «DELTA»), al inicio
 *   C typo             un error de dedo en una palabra de 5 letras o más
 *   D variación        singular/plural cambiado, sin enlaces o con una palabra menos
 *
 * Las marcas inventadas se arman con sílabas al azar y se descartan si aparecen
 * en el catálogo, en las listas del motor o en los CSV de `--excluir`. Las
 * marcas-palabra se eligen al azar, no a mano. El resultado depende solo de la
 * semilla.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ABBR, BRAND, fold, KNOWN, STOP, toks, type FilaCatalogo } from '../src/index.ts';

const args = new Map(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string | undefined]));
const semilla = Number(args.get('semilla') ?? 7);
const n = Number(args.get('n') ?? 150);
const salida = resolve(args.get('salida') ?? 'capturas/prueba-sintetica.csv');

let estado = semilla >>> 0;
/** mulberry32: azar repetible. */
function azar(): number {
  estado = (estado + 0x6d2b79f5) >>> 0;
  let t = estado;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entero = (max: number) => Math.floor(azar() * max);
const uno = <T,>(xs: readonly T[]): T => xs[entero(xs.length)] as T;

const datos = join(dirname(fileURLToPath(import.meta.url)), '../../../apps/web/public/data');
const catalogo = JSON.parse(readFileSync(join(datos, 'catalogo.json'), 'utf8')) as FilaCatalogo[];

const CATEGORIAS: [string, RegExp][] = [
  ['alimentos', /^50(?!21)/],
  ['combustibles', /^151[01]/],
  ['refacciones', /^(?:251[78]|26)/],
  ['muebles', /^56/],
  ['ropa', /^53/],
  ['quimicos', /^(?:12|13|3121)/],
  ['medicina', /^(?:51|42)/],
  ['otros', /^(?:1[014]|2[0-47]|3[0129]|4[0134-9]|52|60)/],
];

const usadas = new Set<string>();
for (const f of catalogo) for (const w of fold(`${f[1]} ${f[2]}`).split(/[^a-z]+/)) usadas.add(w);
for (const lista of [BRAND, STOP, KNOWN]) for (const w of lista) usadas.add(w);
for (const w of ABBR.keys()) usadas.add(w);
for (const ruta of (args.get('excluir') ?? '').split(',').filter(Boolean)) for (const w of fold(readFileSync(ruta, 'utf8')).split(/[^a-z]+/)) usadas.add(w);

const SILABAS = 'za ze zi vo ve tri tra plu pla nor nex mur mo lu li ko ki jor je hel gra glo fen fa dru dro cre bri bra bel az or ex ul'.split(' ');
const FINALES = ['x', 'n', 'r', 'sa', 'tec', 'mex', 'lux', 'co', 'dor', 'ma'];
function marcaInventada(): string {
  for (;;) {
    const m = uno(SILABAS) + uno(SILABAS) + (azar() < 0.4 ? uno(SILABAS) : '') + uno(FINALES);
    if (!usadas.has(m) && m.length >= 5) return m;
  }
}
/** Palabras del catálogo que nunca inician una descripción: podrían ser una marca. */
const iniciales = new Set(catalogo.map((f) => toks(f[1], true)[0]));
const palabrasMarca = [...new Set(catalogo.flatMap((f) => toks(f[1], true)))].filter((w) => w.length >= 5 && !iniciales.has(w)).sort();

const RUIDO = [
  () => `${uno([6, 10, 24, 36, 48])} PIEZAS`,
  () => `CAJA CON ${uno([4, 8, 15, 40])}`,
  () => `${uno([250, 400, 750])} G`,
  () => `${uno([3, 7, 15, 22])} KG`,
  () => `MOD ${uno(['XR', 'TB', 'QM'])}-${100 + entero(900)}`,
  () => `LOTE ${1000 + entero(9000)}`,
  () => `${1 + entero(9)}/${uno([4, 8, 16])}`,
  () => `COLOR ${uno(['VERDE', 'AZUL', 'NEGRO'])}`,
  () => `${20 + entero(80)} X ${20 + entero(80)} CM`,
  () => 'NUEVO',
  () => 'USO INDUSTRIAL',
  () => 'IMPORTADO',
];
const ruido = () => Array.from({ length: 1 + entero(3) }, () => uno(RUIDO)()).join(' ');
const caja = (s: string) => (azar() < 0.6 ? s.toLocaleUpperCase('es-MX') : s.toLocaleLowerCase('es-MX'));

function typo(s: string): string | null {
  const ws = s.split(' ');
  const largas = ws.map((w, i) => (/^\p{L}{5,}$/u.test(w) ? i : -1)).filter((i) => i >= 0);
  if (!largas.length) return null;
  const i = uno(largas);
  const w = ws[i] as string;
  const p = 1 + entero(w.length - 2);
  const letra = uno([...'abcdeilmnoprst']);
  ws[i] = uno([
    () => w.slice(0, p) + w.slice(p + 1),
    () => w.slice(0, p) + (w[p] as string) + w.slice(p),
    () => w.slice(0, p) + letra + w.slice(p + 1),
    () => w.slice(0, p) + (w[p + 1] ?? '') + (w[p] as string) + w.slice(p + 2),
  ])();
  return ws[i] === w ? null : ws.join(' ');
}

const alternar = (w: string) => (/[aeo]s$/i.test(w) && w.length > 4 ? w.slice(0, -1) : /[aeo]$/i.test(w) && w.length > 3 ? `${w}s` : w);
function variacion(s: string): string | null {
  const ws = s.split(' ').filter(Boolean);
  const modo = entero(3);
  if (modo === 0) return ws.map((w, i) => (i ? w : alternar(w))).join(' ');
  if (modo === 1) return ws.length > 2 ? ws.filter((w) => !/^(?:de|del|la|el|los|las|para)$/i.test(w)).join(' ') : null;
  // Sin una palabra del final; no se quita la única que distingue a la clave si quedan menos de dos.
  return ws.length > 3 ? ws.slice(0, -1).join(' ').replace(/ (?:de|del|la|el|los|las|para|o|y|con|sin)$/i, '') : null;
}

const filas: string[][] = [];
for (const [categoria, re] of CATEGORIAS) {
  const claves = catalogo.filter((f) => re.test(f[0]));
  for (let i = 0; i < n; ) {
    const f = uno(claves);
    const x = i / n;
    let grupo: string;
    let texto: string | null;
    if (x < 0.2) [grupo, texto] = ['A exacta', f[1]];
    else if (x < 0.5) {
      grupo = 'B marca inventada';
      const marca = marcaInventada();
      texto = caja(x < 0.36 ? `${marca} ${f[1]} ${ruido()}` : `${f[1]} ${marca} ${ruido()}`);
    } else if (x < 0.65) [grupo, texto] = ['B marca-palabra', caja(`${uno(palabrasMarca)} ${f[1]} ${ruido()}`)];
    else if (x < 0.8) [grupo, texto] = ['C typo', typo(f[1])];
    else [grupo, texto] = ['D variación', variacion(f[1])];
    if (!texto) continue;
    filas.push([String(filas.length + 1), categoria, grupo, texto, f[0], f[1]]);
    i++;
  }
}
const esc = (s: string) => (/[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
mkdirSync(dirname(salida), { recursive: true });
writeFileSync(salida, `n;categoria;grupo;descripcion;clave_esperada;desc_esperada\n${filas.map((f) => f.map(esc).join(';')).join('\n')}\n`);
console.log(`${filas.length} filas en ${salida} (semilla ${semilla})`);
