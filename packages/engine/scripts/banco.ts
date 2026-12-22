/**
 * Banco de pruebas del clasificador: corre el motor sobre archivos CSV con la
 * clave esperada y mide top 1, top 3, familia, vacíos y calibración.
 *
 *   npm run banco -- [opciones]
 *   CCP_BANCO="ruta/a.csv,ruta/b.csv" npm run banco -- [opciones]
 *
 * Siempre mide `test/texto-real.csv` (descripciones escritas a mano como las
 * teclea una empresa: es la cifra principal) y después los CSV de CCP_BANCO, que
 * viven fuera del repo. Separador «;», con encabezado; columnas que se leen:
 * `descripcion`, `clave_esperada`, `grupo` y (opcional) `categoria`.
 *
 * `clave_esperada` admite varias claves aceptables separadas por coma (la primera
 * es la principal y decide la parte), o `ninguna` cuando el texto no dice qué es:
 * ahí se acierta si no hay respuesta o si va con menos de 50 %.
 *
 * Opciones:
 *   --parte=ajuste|reserva   Solo esa parte (por omisión, todo y cada parte).
 *   --categorias             Tabla por categoría y grupo.
 *   --fallas=N               Hasta N fallas por categoría, SOLO de la parte de ajuste.
 *   --filtro=texto           Solo fallas cuya línea contiene el texto.
 *   --muestra=N              Da por hecho un paso N al listar fallas (una de cada N).
 *   --sin-real               No mide `test/texto-real.csv`.
 *   --dudosas=ruta.csv       Escribe las claves esperadas discutibles (ver `dudosa`).
 *
 * Partes: cada fila cae en «ajuste» (60 %) o «reserva» (40 %) según un hash fijo
 * de la CLAVE esperada, no de la fila: las variantes de una misma clave nunca
 * quedan repartidas. Las reglas del motor se afinan mirando solo «ajuste».
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Clasificador, fold, type EntradaDiccionario, type FilaCatalogo } from '../src/index.ts';

export interface FilaBanco {
  categoria: string;
  grupo: string;
  descripcion: string;
  /** Clave principal, `ninguna` (el texto no dice qué es) o vacío (sin referencia). */
  esperada: string;
  /** Todas las claves que se dan por buenas, la principal incluida. */
  validas: readonly string[];
}

export const NINGUNA = 'ninguna';

/** Una fila del CSV como caso del banco. */
export function filaBanco(r: Record<string, string>): FilaBanco {
  const validas = (r.clave_esperada ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return { categoria: r.categoria ?? '', grupo: r.grupo ?? '', descripcion: r.descripcion ?? '', esperada: validas[0] ?? '', validas };
}

/** ¿La primera respuesta es buena? Sin clave posible, lo bueno es callar o dudar. */
export function acierta(f: FilaBanco, top: readonly { code: string; score: number }[]): boolean {
  if (f.esperada === NINGUNA) return !top[0] || top[0].score < 50;
  return !!top[0] && f.validas.includes(top[0].code);
}

/** Lee un CSV con comillas dobles opcionales. */
export function leerCsv(texto: string, sep = ';'): Record<string, string>[] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let comillas = false;
  const s = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i] as string;
    if (comillas) {
      if (c === '"' && s[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"' && !campo) comillas = true;
    else if (c === sep) {
      fila.push(campo);
      campo = '';
    } else if (c === '\n') {
      fila.push(campo.replace(/\r$/, ''));
      filas.push(fila);
      fila = [];
      campo = '';
    } else campo += c;
  }
  if (campo || fila.length) filas.push([...fila, campo.replace(/\r$/, '')]);
  const enc = filas.shift() ?? [];
  return filas.filter((f) => f.length > 1).map((f) => Object.fromEntries(enc.map((h, i) => [h, f[i] ?? ''])));
}

/** FNV-1a de 32 bits: reparto fijo entre corridas y máquinas. */
export function parteDe(clave: string): 'ajuste' | 'reserva' {
  let h = 0x811c9dc5;
  for (const c of `ccp:${clave}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h % 10 < 6 ? 'ajuste' : 'reserva';
}

/** La parte de una fila: por su clave principal o, si no tiene, por su texto. */
export const parteDeFila = (f: FilaBanco) => parteDe(f.esperada === NINGUNA ? f.descripcion : f.esperada);

const plano = (s: string) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();

interface Medida extends FilaBanco {
  parte: 'ajuste' | 'reserva';
  top: { code: string; desc: string; score: number }[];
  identica: boolean;
}

interface Totales {
  n: number;
  t1: number;
  t3: number;
  fam: number;
  vacios: number;
}

function sumar(ms: readonly Medida[]): Totales {
  const t: Totales = { n: ms.length, t1: 0, t3: 0, fam: 0, vacios: 0 };
  for (const m of ms) {
    if (!m.top.length) t.vacios++;
    const bien = acierta(m, m.top);
    if (bien) t.t1++;
    if (bien || m.top.some((x) => m.validas.includes(x.code))) t.t3++;
    if (bien || m.top.some((x) => m.validas.some((v) => v.slice(0, 6) === x.code.slice(0, 6)))) t.fam++;
  }
  return t;
}

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—').padStart(6);

function renglon(nombre: string, ms: readonly Medida[]): string {
  const t = sumar(ms);
  return `${nombre.padEnd(34)} ${String(t.n).padStart(5)}  ${String(t.t1).padStart(5)} ${pct(t.t1, t.n)}  ${String(t.t3).padStart(5)} ${pct(t.t3, t.n)}  ${pct(t.fam, t.n)}  ${String(t.vacios).padStart(5)}`;
}

const agrupar = <T,>(xs: readonly T[], f: (x: T) => string): [string, T[]][] => {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const a = m.get(f(x));
    if (a) a.push(x);
    else m.set(f(x), [x]);
  }
  return [...m].sort((a, b) => a[0].localeCompare(b[0]));
};

function tabla(titulo: string, ms: readonly Medida[], detalle: boolean) {
  if (!ms.length) return;
  console.log(`\n${titulo}\n${''.padEnd(34)}     n   top1            top3           familia vacíos`);
  console.log(renglon('TOTAL', ms));
  console.log(renglon('  texto idéntico al catálogo', ms.filter((m) => m.identica)));
  for (const [g, xs] of agrupar(ms, (m) => m.grupo)) console.log(renglon(`  ${g}`, xs));
  for (const [c, xs] of agrupar(ms, (m) => m.categoria)) {
    if (!c) continue;
    console.log(renglon(`  ${c}`, xs));
    if (detalle) for (const [g, ys] of agrupar(xs, (m) => m.grupo)) console.log(renglon(`     ${g}`, ys));
  }
  const conRes = ms.filter((m) => m.top.length);
  const bandas = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const banda = (m: Medida) => Math.floor((m.top[0]?.score ?? 0) / 10);
  const celda = (xs: readonly Medida[]) => (xs.length ? `${Math.round((100 * xs.filter((m) => m.top[0] && m.validas.includes(m.top[0].code)).length) / xs.length)}%/${xs.length}` : '·').padStart(9);
  console.log(`Calibración (acierto top 1 real / casos por banda del % mostrado)\n${''.padEnd(16)}${bandas.map((b) => `${b}0-${b}9`.padStart(9)).join('')}`);
  for (const [c, xs] of [['TOTAL', conRes] as [string, Medida[]], ...agrupar(conRes, (m) => m.categoria).filter(([c]) => c)])
    console.log(c.padEnd(16) + bandas.map((b) => celda(xs.filter((m) => banda(m) === b))).join(''));
  const ece = conRes.reduce((a, m) => a + ((m.top[0]?.score ?? 0) / 100 - (m.top[0] && m.validas.includes(m.top[0].code) ? 1 : 0)), 0) / (conRes.length || 1);
  const alto = conRes.filter((m) => (m.top[0]?.score ?? 0) >= 80);
  const altoBien = alto.filter((m) => m.top[0] && m.validas.includes(m.top[0].code)).length;
  console.log(`Con 80 % o más: ${altoBien} de ${alto.length} bien (${pct(altoBien, alto.length).trim()})`);
  console.log(`Exceso medio de confianza: ${(100 * ece).toFixed(1)} puntos`);
}

/**
 * Clave esperada discutible: el motor da primero una clave cuya descripción
 * completa está en el texto y es más precisa que la esperada (p. ej. «MESAS DE
 * COMEDOR»: se espera «Mesas» y existe «Mesa de comedor»), o la descripción
 * esperada no comparte ninguna palabra con el texto.
 */
export function dudosa(m: { descripcion: string; esperada: string; top: readonly { code: string; desc: string }[] }, motor: Clasificador, descDe: (c: string) => string): string | null {
  const p = m.top[0];
  if (!p || p.code === m.esperada) return null;
  const palabras = (s: string) => new Set(motor.leer(s).tokens);
  const q = palabras(m.descripcion);
  const de = palabras(descDe(m.esperada));
  const dp = palabras(p.desc);
  if (plano(descDe(m.esperada)) === plano(p.desc)) return 'Dos claves del catálogo tienen la misma descripción';
  if (de.size && ![...de].some((t) => q.has(t))) return 'La descripción esperada no comparte palabras con el texto';
  if (dp.size > de.size && [...dp].every((t) => q.has(t)) && [...de].every((t) => dp.has(t))) return 'Existe una clave más precisa que la esperada';
  return null;
}

function principal() {
  const args = new Map(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string | undefined]));
  const rutas = (process.env.CCP_BANCO ?? '').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  if (!args.has('sin-real')) rutas.unshift(join(dirname(fileURLToPath(import.meta.url)), '../test/texto-real.csv'));
  const datos = process.env.CCP_DATOS ?? join(dirname(fileURLToPath(import.meta.url)), '../../../apps/web/public/data');
  const json = <T,>(f: string) => JSON.parse(readFileSync(join(datos, f), 'utf8')) as T;
  const filasCat = json<FilaCatalogo[]>('catalogo.json');
  const t0 = performance.now();
  const motor = new Clasificador(filasCat, json<EntradaDiccionario[]>('diccionario.json'));
  console.log(`Motor listo en ${Math.round(performance.now() - t0)} ms`);
  const textos = new Set(filasCat.map((f) => plano(f[1])));
  const desc = new Map(filasCat.map((f) => [f[0], f[1]]));
  const dudas: string[][] = [];

  for (const ruta of rutas) {
    const filas: FilaBanco[] = leerCsv(readFileSync(ruta, 'utf8')).map(filaBanco);
    const t1 = performance.now();
    const res = filas.map((f) => motor.classify(f.descripcion, 8).list);
    const ms = performance.now() - t1;
    console.log(`\n=== ${basename(ruta)}: ${filas.length} filas en ${Math.round(ms)} ms (${(ms / filas.length).toFixed(2)} ms por fila)`);
    const medidas: Medida[] = filas.map((f, i) => ({ ...f, parte: parteDeFila(f), top: (res[i] ?? []).slice(0, 3), identica: textos.has(plano(f.descripcion)) }));
    const ref = medidas.filter((m) => m.esperada);
    const parte = args.get('parte');
    const detalle = args.has('categorias');
    if (!parte) tabla('TODO', ref, detalle);
    for (const p of ['ajuste', 'reserva'] as const) if (parte ? parte === p : true) tabla(`PARTE: ${p}`, ref.filter((m) => m.parte === p), detalle);

    const sinRef = medidas.filter((m) => !m.esperada);
    if (sinRef.length && !parte) {
      console.log('\nSin clave esperada (vacíos / casos, % medio de la primera):');
      for (const [g, xs] of agrupar(sinRef, (m) => m.grupo)) {
        const con = xs.filter((m) => m.top.length);
        console.log(`  ${g.padEnd(20)} ${xs.length - con.length}/${xs.length}  ${con.length ? Math.round(con.reduce((a, m) => a + (m.top[0]?.score ?? 0), 0) / con.length) : '—'}`);
      }
    }
    const nf = Number(args.get('fallas') ?? 0);
    if (nf) {
      const paso = Number(args.get('muestra') ?? 1);
      const filtro = args.get('filtro') ?? '';
      const linea = (m: Medida) =>
        `  [${m.grupo}] ${m.descripcion}\n      espera ${m.esperada} ${desc.get(m.esperada)}\n      ${m.top.map((x) => `${x.code} ${x.desc} ${x.score}`).join(' | ') || 'VACÍO'}`;
      // Las fallas de «reserva» no se listan nunca: mirarlas invalidaría la medición.
      const fallas = ref.filter((m) => m.parte === 'ajuste' && !acierta(m, m.top));
      for (const [c, xs] of agrupar(fallas, (m) => m.categoria)) {
        console.log(`\nFallas de ajuste · ${c || 'todas'} (${xs.length})`);
        xs.map(linea).filter((l) => l.includes(filtro)).filter((_, i) => i % paso === 0).slice(0, nf).forEach((l) => console.log(l));
      }
    }
    for (const m of ref) {
      const motivo = args.has('dudosas') && !acierta(m, m.top) && m.esperada !== NINGUNA ? dudosa(m, motor, (c) => desc.get(c) ?? '') : null;
      const p = m.top[0];
      if (motivo && p) dudas.push([basename(ruta), m.categoria, m.grupo, m.descripcion, m.esperada, desc.get(m.esperada) ?? '', p.code, p.desc, motivo]);
    }
  }
  const salida = args.get('dudosas');
  if (salida) {
    const esc = (s: string) => (/[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
    const enc = ['archivo', 'categoria', 'grupo', 'descripcion', 'clave_esperada', 'desc_esperada', 'clave_motor', 'desc_motor', 'motivo'];
    writeFileSync(salida, `\uFEFF${[enc, ...dudas].map((r) => r.map(esc).join(';')).join('\r\n')}\r\n`);
    console.log(`\n${dudas.length} claves esperadas discutibles en ${salida}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
