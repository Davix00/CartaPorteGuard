/**
 * Mide productos con empaque y faltas de ortografía, con textos generados a
 * partir de `test/productos.txt` (semilla fija: siempre salen los mismos).
 *
 *   node packages/engine/scripts/empaques.ts [--n=12] [--semilla=1] [--detalle] [--fallas=N] [--motor=ruta]
 *
 * Tres medidas: el producto solo, con su empaque bien escrito, y con empaque y
 * una o dos faltas (letras que se confunden, h, tildes, palabras pegadas,
 * espacios dobles y letras dobles).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Clasificador, EntradaDiccionario, FilaCatalogo } from '../src/index.ts';

export interface Producto {
  categoria: string;
  nombre: string;
  claves: readonly string[];
  /** El catálogo no tiene clave propia: las que se aceptan son las más cercanas. */
  sinClave: boolean;
}

export interface Texto {
  producto: Producto;
  empaque: string;
  /** Bien escrito. */
  limpio: string;
  /** El mismo, con una o dos faltas. */
  conFaltas: string;
}

const EMPAQUES: Readonly<Record<string, string>> = {
  'Cemento, concreto y ladrillos': 'tarima|pipa|supersaco|caja|saco|huacal|atado|bulto',
  'Maderas y triplay': 'lote|paquete|tarima|huacal|rollo|atado|pieza',
  'Plásticos': 'saco|tote|tarima|paca|bulto|rollo|cubeta|caja',
  'Pinturas y solventes': 'galón|tarima|lata|bidón|cubeta|tambor|caja',
  'Artículos de limpieza': 'paquete|costal|tarima|bulto|cubeta|caja',
  'Refacciones automotrices': 'tarima|par|docena|bulto|caja|pieza|juego',
  'Baterías': 'tarima|par|caja|pieza|juego',
  'Frutas y verduras': 'saco|tarima|costal|canasta|tote|reja|caja|huacal|jabas',
  'Bebidas': 'garrafón|tarima|huacal|caja|tambor|caja master|barril|botella',
  'Muebles y colchones': 'par|tarima|juego|huacal|pieza|caja',
  'Enseres electrodomésticos': 'tarima|huacal|caja|juego|pieza',
  'Medicamentos y material médico': 'paquete|tarima|lote|estuche|caja|bolsa sellada',
  'Desperdicios y reciclables': 'tote|paca|contenedor|saco|bulto|atado|tambor',
  'Varilla y acero': 'tarima|lote|paca|atado|rollo|pieza',
  'Tarimas, cajas y envases': 'tarima|paquete|atado|rollo|ciento|juego|millar|pieza',
  'Papel y cartón': 'resma|paca|fardo|tarima|caja|rollo|bulto|atado',
  'Productos químicos': 'supersaco|bidón|saco|pipa|tote|tambor|cubeta|caja',
  'Combustibles y lubricantes': 'pipa|galón|cubeta|caja|bidón|tambor',
  'Llantas y rines': 'tarima|par|juego|pieza',
  'Alimentos y abarrotes': 'paquete|tarima|saco|costal|caja master|caja|bulto',
  'Carnes, pescados y lácteos': 'tarima|tote|charola|huacal|caja',
  'Ropa y calzado': 'paca|tula|paquete|atado|bulto|bolsa|caja',
  'Computadoras, celulares y televisores': 'paquete|tarima|pieza|caja|juego',
  'Fertilizantes y pesticidas': 'bidón|supersaco|saco|costal|tambor|bulto|caja',
};
const DESPUES = '|||||20 kg|500 ml|19 l|12 piezas|5 pulgadas|2 m|calibre 20|blanco|negro|rojo|azul|económico|reforzado|industrial|comercial|natural|premium|ligero|línea económica|uso industrial'.split('|');

/** Los productos del archivo de prueba. */
export function leerProductos(texto: string): Producto[] {
  return texto
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const [categoria = '', nombre = '', claves = ''] = l.split('|');
      return { categoria, nombre, claves: claves.replace('?', '').split(' '), sinClave: claves.startsWith('?') };
    });
}

/** Mulberry32: números al azar que siempre salen iguales con la misma semilla. */
function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONFUNDIDAS: readonly (readonly [RegExp, string])[] = [
  [/b/g, 'v'], [/v/g, 'b'], [/s(?=[eiéí])/g, 'c'], [/c(?=[eiéí])/g, 's'], [/z/g, 's'], [/s/g, 'z'], [/g(?!u[eiéí])/g, 'j'], [/j/g, 'g'], [/ll/g, 'y'],
];

/** Una falta común en el texto; si la que tocó no se puede hacer, lo deja igual. */
export function falta(texto: string, r: () => number): string {
  const elige = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)] as T;
  const cambia = (i: number, n: number, por: string) => texto.slice(0, i) + por + texto.slice(i + n);
  const tipo = elige(['letra', 'letra', 'letra', 'hache', 'tilde', 'pegada', 'doble', 'espacio']);
  if (tipo === 'letra') {
    const donde = CONFUNDIDAS.flatMap(([re, por]) => [...texto.matchAll(re)].map((m) => [m.index, m[0].length, por] as [number, number, string]));
    return donde.length ? cambia(...elige(donde)) : texto;
  }
  if (tipo === 'hache') {
    const donde = [...texto.matchAll(/(?<![a-záéíóúñ])h(?=[aeiouáéíóú])/g)].map((m) => [m.index, 1, ''] as [number, number, string]);
    const sin = [...texto.matchAll(/(?<![a-záéíóúñ])(?=[aeiouáéíóú][a-záéíóúñ]{2})/g)].map((m) => [m.index, 0, 'h'] as [number, number, string]);
    const todas = [...donde, ...sin];
    return todas.length ? cambia(...elige(todas)) : texto;
  }
  if (tipo === 'tilde') {
    const donde = [...texto.matchAll(/[aeiouáéíóú]/g)];
    const m = elige(donde);
    return cambia(m.index, 1, 'áéíóú'.includes(m[0]) ? ('aeiou'['áéíóú'.indexOf(m[0])] as string) : ('áéíóú'['aeiou'.indexOf(m[0])] as string));
  }
  if (tipo === 'doble') {
    const m = elige([...texto.matchAll(/[bcdfgjklmnprstvz](?![\d.])/g)]);
    return m ? cambia(m.index, 1, m[0] + m[0]) : texto;
  }
  const espacios = [...texto.matchAll(/(?<=[a-záéíóúñ]) (?=[a-záéíóúñ])/g)];
  return espacios.length ? cambia(elige(espacios).index, 1, tipo === 'pegada' ? '' : '  ') : texto;
}

/** `n` textos por producto con empaque. */
export function generar(productos: readonly Producto[], n: number, semilla: number): Texto[] {
  const r = azar(semilla);
  const out: Texto[] = [];
  for (const producto of productos) {
    const empaques = EMPAQUES[producto.categoria]?.split('|');
    if (!empaques) continue;
    for (let i = 0; i < n; i++) {
      const empaque = empaques[Math.floor(r() * empaques.length)] as string;
      const limpio = `${empaque} de ${producto.nombre} ${DESPUES[Math.floor(r() * DESPUES.length)] as string}`.trim();
      let conFaltas = limpio;
      for (let k = r() < 0.5 ? 1 : 2; k > 0; ) {
        const otro = falta(conFaltas, r);
        if (otro !== conFaltas) k--;
        conFaltas = otro;
      }
      out.push({ producto, empaque, limpio, conFaltas });
    }
  }
  return out;
}

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—').padStart(7);

async function main() {
  const op = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  const raiz = fileURLToPath(new URL('../../../', import.meta.url));
  const otra = resolve(op('motor') ?? raiz);
  const { Clasificador: Motor } = (await import(pathToFileURL(join(otra, 'packages/engine/src/index.ts')).href)) as { Clasificador: typeof Clasificador };
  const json = <T,>(f: string) => JSON.parse(readFileSync(join(otra, 'apps/web/public/data', f), 'utf8')) as T;
  const motor = new Motor(json<FilaCatalogo[]>('catalogo.json'), json<EntradaDiccionario[]>('diccionario.json'));
  const productos = leerProductos(readFileSync(join(raiz, 'packages/engine/test/productos.txt'), 'utf8'));
  const textos = generar(productos, Number(op('n') ?? 12), Number(op('semilla') ?? 1));

  const primera = (t: string) => motor.classify(t, 3).list[0];
  const solos = new Map(productos.map((p) => [p, primera(p.nombre)]));
  const cuenta = () => ({ n: 0, bien: 0, alto: 0, altoBien: 0, igual: 0 });
  type Cuenta = ReturnType<typeof cuenta>;
  const tablas = new Map<string, Map<string, Cuenta>>();
  const suma = (tabla: string, fila: string, p: Producto, c: { code: string; score: number } | undefined) => {
    const t = tablas.get(tabla) ?? tablas.set(tabla, new Map()).get(tabla) as Map<string, Cuenta>;
    const x = t.get(fila) ?? t.set(fila, cuenta()).get(fila) as Cuenta;
    const bien = !!c && p.claves.includes(c.code);
    x.n++;
    if (bien) x.bien++;
    if (c && c.score >= 80) {
      x.alto++;
      if (bien) x.altoBien++;
    }
    if (c?.code === solos.get(p)?.code) x.igual++;
    return bien;
  };
  const fallas: string[] = [];
  const falla = (modo: string, t: string, p: Producto) => {
    const r = motor.classify(t, 1);
    const c = r.list[0];
    fallas.push(`${modo} ${t}  «${r.head.join(' ')}» ${r.fixes.map((f) => f.join('→')).join(' ')} => ${c ? `${c.code} ${c.desc.slice(0, 40)} ${c.score}` : 'nada'}  [${p.nombre}]`);
  };
  for (const p of productos) if (!suma('total', '1 solo', p, solos.get(p))) falla('S', p.nombre, p);
  let masSeguros = 0;
  for (const t of textos) {
    const limpio = primera(t.limpio);
    const conFaltas = primera(t.conFaltas);
    if (!suma('total', '2 empaque', t.producto, limpio)) falla('E', t.limpio, t.producto);
    if (!suma('total', '3 empaque y faltas', t.producto, conFaltas)) falla('F', t.conFaltas, t.producto);
    if ((conFaltas?.score ?? 0) > (limpio?.score ?? 0)) {
      masSeguros++;
      if (op('seguros')) console.log(`${t.conFaltas} ${conFaltas?.code} ${conFaltas?.score} > ${limpio?.code} ${limpio?.score}`);
    }
    suma('empaque bien escrito', t.empaque, t.producto, limpio);
    suma('empaque con faltas', t.empaque, t.producto, conFaltas);
    suma('categoría bien escrito', t.producto.categoria, t.producto, limpio);
    suma('categoría con faltas', t.producto.categoria, t.producto, conFaltas);
  }
  for (const [nombre, t] of tablas) {
    if (nombre !== 'total' && !process.argv.includes('--detalle')) continue;
    console.log(`\n${nombre.padEnd(40)}     n  acierta  misma  >=80   de ellas bien`);
    for (const [k, x] of [...t].sort()) console.log(`${k.padEnd(40)} ${String(x.n).padStart(5)} ${pct(x.bien, x.n)} ${pct(x.igual, x.n)} ${pct(x.alto, x.n)} ${pct(x.altoBien, x.alto)}`);
  }
  console.log(`\nCon faltas y más seguros que bien escritos: ${masSeguros} de ${textos.length}`);
  const max = Number(op('fallas') ?? 0);
  const paso = Math.max(1, Math.floor(fallas.length / Math.max(1, max)));
  if (max) for (const f of fallas.filter((x, i) => !x.startsWith('S') && i % paso === 0)) console.log(f);
  if (op('solos')) for (const f of fallas.filter((x) => x.startsWith('S'))) console.log(f);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
