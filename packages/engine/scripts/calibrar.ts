/**
 * Ajusta los coeficientes de src/classify/calibracion.ts.
 *
 *   CCP_BANCO="a.csv,b.csv" node packages/engine/scripts/calibrar.ts
 *
 * Usa solo la parte de ajuste (ver banco.ts) y omite las claves esperadas
 * discutibles, para no enseñarle que una clave más precisa es un error. El
 * texto real (test/texto-real.csv) siempre entra y pesa la mitad. Imprime los coeficientes para pegarlos a mano.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { senales, type Puntuada } from '../src/classify/calibracion.ts';
import { Clasificador, type EntradaDiccionario, type FilaCatalogo } from '../src/index.ts';
import { dudosa, filaBanco, leerCsv, NINGUNA, parteDeFila } from './banco.ts';

const datos = join(dirname(fileURLToPath(import.meta.url)), '../../../apps/web/public/data');
const json = <T,>(f: string) => JSON.parse(readFileSync(join(datos, f), 'utf8')) as T;
const catalogo = json<FilaCatalogo[]>('catalogo.json');
const desc = new Map(catalogo.map((f) => [f[0], f[1]]));
const motor = new Clasificador(catalogo, json<EntradaDiccionario[]>('diccionario.json'));

const X: number[][] = [];
const Y: number[] = [];
const W: number[] = [];
const cat: string[] = [];
const otras: { p: number; d: number; ok: number }[][] = [];
const real = join(dirname(fileURLToPath(import.meta.url)), '../test/texto-real.csv');
for (const ruta of [real, ...(process.env.CCP_BANCO ?? '').split(/[,;]/).filter(Boolean)])
  for (const r of leerCsv(readFileSync(ruta, 'utf8'))) {
    const f = filaBanco(r);
    // Lo que no tiene clave ya lo limitan los topes; el primer lote se escribió junto con el vocabulario y sale casi perfecto.
    if (!f.esperada || f.esperada === NINGUNA || parteDeFila(f) !== 'ajuste' || r.grupo === 'texto_real') continue;
    let lecturas: readonly Puntuada[] = [];
    const { list } = motor.classify(f.descripcion, 8, undefined, undefined, (l) => (lecturas = l));
    const a = list[0];
    const pa = lecturas[0];
    if (!a || !pa || pa.igual || pa.sinNombre || (pa.tope ?? 1) < 1) continue;
    if (ruta !== real && dudosa({ descripcion: f.descripcion, esperada: f.esperada, top: list }, motor, (c) => desc.get(c) ?? '')) continue;
    X.push(senales(pa, lecturas[1]));
    Y.push(f.validas.includes(a.code) ? 1 : 0);
    cat.push(ruta === real ? 'texto real' : (r.categoria ?? 'general'));
    otras.push(list.slice(1, 3).map((c, k) => ({ p: 0, d: pa.total - (lecturas[k + 1] as Puntuada).total, ok: f.validas.includes(c.code) ? 1 : 0 })));
  }
const porCat = new Map<string, number>();
for (const c of cat) porCat.set(c, (porCat.get(c) ?? 0) + 1);
// El texto real pesa la mitad: es lo que escribe la gente. El resto se reparte por igual entre categorías.
for (const c of cat) W.push(((c === 'texto real' ? 0.5 : 0.5 / (porCat.size - 1)) * X.length) / (porCat.get(c) as number));

// Descenso de gradiente con regularización L2 suave; las señales están entre 0 y 1.3.
const b = new Array<number>(X[0]?.length ?? 0).fill(0);
const sig = (z: number) => 1 / (1 + Math.exp(-z));
const pred = (x: readonly number[]) => sig(x.reduce((s, v, i) => s + v * (b[i] as number), 0));
const sw = W.reduce((s, w) => s + w, 0);
const vel = b.map(() => 0);
for (let paso = 0; paso < 6000; paso++) {
  const g = b.map((v, i) => (i ? 0.002 * v : 0));
  X.forEach((x, n) => {
    const e = ((pred(x) - (Y[n] as number)) * (W[n] as number)) / sw;
    x.forEach((v, i) => (g[i] = (g[i] as number) + e * v));
  });
  g.forEach((v, i) => {
    vel[i] = 0.9 * (vel[i] as number) + v;
    b[i] = (b[i] as number) - 0.3 * (vel[i] as number);
  });
}
console.log(`${X.length} casos, ${porCat.size} categorías`);
console.log('COEFICIENTES', JSON.stringify(b.map((v) => Number(v.toFixed(2)))));
let mejor = [Infinity, 0];
for (let t = 2; t <= 30; t++) {
  let e = 0;
  otras.forEach((cs, n) => {
    const p = pred(X[n] as number[]);
    for (const c of cs) e += (p * Math.exp(-Math.max(0, c.d) / t) - c.ok) ** 2;
  });
  if (e < (mejor[0] as number)) mejor = [e, t];
}
console.log('CAIDA', mejor[1]);
