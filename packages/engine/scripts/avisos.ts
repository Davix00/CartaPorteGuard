/**
 * Banco de los avisos de clave del XML: ¿avisa cuando debe y se calla cuando no?
 *
 *   npm run banco:avisos -- [opciones]
 *
 * Mide `test/avisos.csv`: ejemplos inventados, con la clave que traería el XML y
 * lo que el revisor debería decir. Cada renglón pasa por el revisor completo,
 * como una mercancía de un XML.
 *
 * Columnas: `descripcion`, `clave_actual`, `esperado`, `ramo` y `caso`. `esperado`:
 *   equivocada   debe salir «Posible clave equivocada»
 *   especifica   la clave vale, pero hay una más específica (nota)
 *   general      el texto no alcanza para saber qué es (nota)
 *   nada         no hay nada que decir de la clave
 * Admite varias separadas por coma si más de una es razonable.
 *
 * Partes: un tercio de los CASOS (no de los renglones: las variantes de un caso
 * nunca se reparten) queda en «reserva» según un hash fijo. Las reglas se afinan
 * mirando solo «ajuste»; de «reserva» solo se imprimen conteos.
 *
 * Opciones:
 *   --fallas                 Lista las fallas, SOLO de la parte de ajuste.
 *   --motor=ruta/index.ts    Mide otra copia del motor (para comparar antes y después).
 *   --datos=ruta             Carpeta de JSON de esa copia.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type * as MotorActual from '../src/index.ts';
import type { DatosAutotransporte, DatosPeligrosos, EntradaDiccionario, FilaCatalogo } from '../src/index.ts';
import { leerCsv } from './banco.ts';

export type Aviso = 'equivocada' | 'especifica' | 'general' | 'nada';

export interface FilaAviso {
  descripcion: string;
  clave: string;
  /** Respuestas que se dan por buenas; la primera es la principal. */
  esperado: Aviso[];
  ramo: string;
  caso: string;
}

const REGLA: Readonly<Record<string, Aviso>> = {
  'mala-clasificacion': 'equivocada',
  'clave-mas-especifica': 'especifica',
  'descripcion-general': 'general',
};

export function filasAvisos(csv: string): FilaAviso[] {
  return leerCsv(csv).map((r) => ({ descripcion: r.descripcion ?? '', clave: r.clave_actual ?? '', esperado: (r.esperado ?? '').split(',') as Aviso[], ramo: r.ramo ?? '', caso: r.caso ?? '' }));
}

/** Un tercio de los casos, siempre los mismos, en «reserva» (FNV-1a de 32 bits). */
export function parteDeCaso(caso: string): 'ajuste' | 'reserva' {
  let h = 0x811c9dc5;
  for (const c of `avisos:${caso}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h % 3 ? 'ajuste' : 'reserva';
}

type Motor = typeof MotorActual;

const atributo = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** Qué dice el revisor de una sola mercancía. */
export function crearAvisador(m: Motor, datos: string): (descripcion: string, clave: string) => Aviso {
  const json = <T,>(f: string) => JSON.parse(readFileSync(resolve(datos, f), 'utf8')) as T;
  const motor = new m.Clasificador(json<FilaCatalogo[]>('catalogo.json'), json<EntradaDiccionario[]>('diccionario.json'));
  const catalogos = { peligrosos: json<DatosPeligrosos>('peligrosos.json'), autotransporte: json<DatosAutotransporte>('autotransporte.json') };
  return (descripcion, clave) => {
    if (!motor.lookup(clave)) throw new Error(`${clave} no está en el catálogo`);
    const xml =
      '<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" xmlns:cartaporte31="http://www.sat.gob.mx/CartaPorte31" Version="4.0"><cfdi:Complemento><cartaporte31:CartaPorte Version="3.1"><cartaporte31:Mercancias NumTotalMercancias="1">' +
      `<cartaporte31:Mercancia BienesTransp="${clave}" Descripcion="${atributo(descripcion)}" Cantidad="1" ClaveUnidad="H87" PesoEnKg="10"/>` +
      '</cartaporte31:Mercancias></cartaporte31:CartaPorte></cfdi:Complemento></cfdi:Comprobante>';
    const r = m.validarTextoXml(xml, motor, catalogos, { usarDom: false });
    if (!r.ok) throw new Error(r.error);
    return r.validacion.hallazgos.map((h) => REGLA[h.regla]).find((x) => x) ?? 'nada';
  };
}

interface Medida extends FilaAviso {
  parte: 'ajuste' | 'reserva';
  dio: Aviso;
}

const bien = (m: Medida) => m.esperado.includes(m.dio);
const es = (a: Aviso) => (m: Medida) => m.esperado[0] === a;

function tabla(titulo: string, ms: readonly Medida[]) {
  if (!ms.length) return;
  const de = (xs: readonly Medida[], f: (m: Medida) => boolean) => `${String(xs.filter(f).length).padStart(4)} de ${String(xs.length).padEnd(4)}`;
  const claros = ms.filter(es('equivocada'));
  const resto = ms.filter((m) => !es('equivocada')(m));
  console.log(`\n${titulo} (${ms.length})`);
  console.log(`  Bien en total                          ${de(ms, bien)}`);
  console.log(`  Errores claros avisados (aciertos)     ${de(claros, bien)}`);
  console.log(`  Avisos perdidos                        ${de(claros, (m) => !bien(m))}`);
  console.log(`  Falsas alarmas («clave equivocada»)    ${de(resto, (m) => m.dio === 'equivocada')}`);
  console.log(`  «Hay una más específica» bien puesto   ${de(ms.filter(es('especifica')), bien)}`);
  console.log(`  «Descripción muy general» bien puesto  ${de(ms.filter(es('general')), bien)}`);
  console.log(`  «Muy general» puesto de más            ${de(ms.filter((m) => !m.esperado.includes('general')), (m) => m.dio === 'general')}`);
}

async function principal() {
  const args = new Map(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string | undefined]));
  const ruta = args.get('motor');
  const m = (await import(ruta ? pathToFileURL(resolve(ruta)).href : '../src/index.ts')) as Motor;
  const avisa = crearAvisador(m, args.get('datos') ?? fileURLToPath(new URL('../../../apps/web/public/data/', import.meta.url)));
  const filas = filasAvisos(readFileSync(new URL('../test/avisos.csv', import.meta.url), 'utf8'));
  const medidas = filas.map((f): Medida => ({ ...f, parte: parteDeCaso(f.caso), dio: avisa(f.descripcion, f.clave) }));
  tabla('TODO', medidas);
  for (const p of ['ajuste', 'reserva'] as const) tabla(`PARTE: ${p}`, medidas.filter((x) => x.parte === p));
  for (const r of ['camion', 'carga']) tabla(`RAMO: ${r}`, medidas.filter((x) => x.ramo === r));
  // Las fallas de «reserva» no se listan nunca: mirarlas invalidaría la medición.
  if (args.has('fallas')) for (const x of medidas) if (x.parte === 'ajuste' && !bien(x)) console.log(`  ${x.dio.padEnd(10)} (espera ${x.esperado.join(' o ')})  ${x.descripcion} [${x.clave}]`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await principal();
