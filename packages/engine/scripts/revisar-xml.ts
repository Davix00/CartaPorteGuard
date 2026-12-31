/**
 * Revisor de lotes: pasa los XML de una carpeta privada por el mismo revisor que
 * la sección «XML» e imprime SOLO conteos.
 *
 *   CCP_XML_PRIVADOS="ruta/a/la/carpeta" npm run revisar:xml
 *
 * Entra a las subcarpetas e ignora los archivos que empiezan con «._» (los crea
 * macOS). Sin la variable, se omite.
 *
 * Privacidad: los títulos de los hallazgos y los errores de lectura pueden traer
 * nombres, placas o rutas, así que nunca se imprimen. Solo salen números, el
 * identificador fijo de cada regla y su código de la matriz de errores del SAT.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Clasificador,
  validarTextoXml,
  type DatosAutotransporte,
  type DatosPeligrosos,
  type EntradaDiccionario,
  type FilaCatalogo,
  type ResultadoTextoXml,
  type Severidad,
} from '../src/index.ts';

/** El mismo tope que la sección «XML». */
const MAX_BYTES = 15 * 1024 * 1024;

const SIN_REVISAR = ['XML mal formado', 'no es un CFDI', 'sin complemento Carta Porte', 'pesa más de 15 MB', 'no se pudo abrir', 'falló la revisión'] as const;
type MotivoSinRevisar = (typeof SIN_REVISAR)[number];

export interface ConteoRegla {
  regla: string;
  severidad: Severidad;
  codigoSat: string | null;
  veces: number;
}

export interface Conteos {
  archivos: number;
  sinErrores: number;
  conErrores: number;
  /** Archivos que no llegaron a revisarse, por motivo genérico. */
  sinRevisar: Map<MotivoSinRevisar, number>;
  carpetasSinAbrir: number;
  reglas: ConteoRegla[];
}

export type Revisar = (texto: string) => ResultadoTextoXml;

/** Revisor con los catálogos de la app. */
export function crearRevisor(): Revisar {
  const json = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../../../apps/web/public/data/${f}`, import.meta.url), 'utf8')) as T;
  const motor = new Clasificador(json<FilaCatalogo[]>('catalogo.json'), json<EntradaDiccionario[]>('diccionario.json'));
  const catalogos = { peligrosos: json<DatosPeligrosos>('peligrosos.json'), autotransporte: json<DatosAutotransporte>('autotransporte.json') };
  return (texto) => validarTextoXml(texto, motor, catalogos, { usarDom: false });
}

/** Rutas de los .xml de la carpeta y sus subcarpetas. No sigue accesos directos, para no salirse ni dar vueltas. */
function buscarXml(raiz: string): { rutas: string[]; carpetasSinAbrir: number } {
  const rutas: string[] = [];
  let carpetasSinAbrir = 0;
  const pendientes = [raiz];
  for (let carpeta = pendientes.pop(); carpeta !== undefined; carpeta = pendientes.pop()) {
    let entradas;
    try {
      entradas = readdirSync(carpeta, { withFileTypes: true });
    } catch {
      carpetasSinAbrir++;
      continue;
    }
    for (const e of entradas) {
      if (e.isDirectory()) pendientes.push(join(carpeta, e.name));
      else if (e.isFile() && !e.name.startsWith('._') && /\.xml$/i.test(e.name)) rutas.push(join(carpeta, e.name));
    }
  }
  return { rutas, carpetasSinAbrir };
}

/** El motivo se deduce de los textos fijos del lector; lo demás es un XML mal formado y su mensaje no se copia. */
function motivoDe(error: string): MotivoSinRevisar {
  if (error === 'Este XML no es un CFDI.') return 'no es un CFDI';
  if (error === 'Este CFDI no trae complemento Carta Porte.') return 'sin complemento Carta Porte';
  return 'XML mal formado';
}

/** Revisa todos los XML de la carpeta. Lo que devuelve ya no tiene ningún dato de los archivos. */
export function revisarCarpeta(carpeta: string, revisar: Revisar): Conteos {
  const { rutas, carpetasSinAbrir } = buscarXml(carpeta);
  const sinRevisar = new Map<MotivoSinRevisar, number>();
  const omitir = (m: MotivoSinRevisar) => sinRevisar.set(m, (sinRevisar.get(m) ?? 0) + 1);
  const reglas = new Map<string, ConteoRegla>();
  let sinErrores = 0;
  let conErrores = 0;

  for (const ruta of rutas) {
    let texto: string;
    try {
      if (statSync(ruta).size > MAX_BYTES) {
        omitir('pesa más de 15 MB');
        continue;
      }
      texto = new TextDecoder().decode(readFileSync(ruta)); // como File.text(): UTF-8 y sin BOM
    } catch {
      omitir('no se pudo abrir');
      continue;
    }
    let r: ResultadoTextoXml;
    try {
      r = revisar(texto);
    } catch {
      omitir('falló la revisión');
      continue;
    }
    if (!r.ok) {
      omitir(motivoDe(r.error));
      continue;
    }
    if (r.validacion.resumen.errores) conErrores++;
    else sinErrores++;
    for (const { regla, severidad, codigoSat = null } of r.validacion.hallazgos) {
      const llave = `${regla}|${severidad}|${codigoSat}`;
      const c = reglas.get(llave) ?? { regla, severidad, codigoSat, veces: 0 };
      c.veces++;
      reglas.set(llave, c);
    }
  }
  const orden: Record<Severidad, number> = { error: 0, advertencia: 1, info: 2 };
  return {
    archivos: rutas.length,
    sinErrores,
    conErrores,
    sinRevisar,
    carpetasSinAbrir,
    reglas: [...reglas.values()].sort((a, b) => orden[a.severidad] - orden[b.severidad] || b.veces - a.veces || a.regla.localeCompare(b.regla)),
  };
}

/** Texto que se imprime. */
export function informe(c: Conteos): string {
  const n = (x: number) => String(x).padStart(7);
  const lineas = [`${n(c.archivos)}  archivos XML`, `${n(c.sinErrores)}  sin errores`, `${n(c.conErrores)}  con errores`];
  for (const m of SIN_REVISAR) if (c.sinRevisar.has(m)) lineas.push(`${n(c.sinRevisar.get(m) ?? 0)}  sin revisar: ${m}`);
  if (c.carpetasSinAbrir) lineas.push(`${n(c.carpetasSinAbrir)}  carpetas que no se pudieron abrir`);
  lineas.push('', 'Veces que sale cada regla:');
  const nombre: Record<Severidad, string> = { error: 'error', advertencia: 'advertencia', info: 'nota' };
  for (const r of c.reglas) lineas.push(`${n(r.veces)}  ${nombre[r.severidad].padEnd(11)}  ${(r.codigoSat ?? '').padEnd(5)}  ${r.regla}`);
  if (!c.reglas.length) lineas.push(`${n(0)}  ninguna`);
  return lineas.join('\n');
}

function esCarpeta(ruta: string): boolean {
  try {
    return statSync(ruta).isDirectory();
  } catch {
    return false;
  }
}

function principal() {
  const carpeta = process.env.CCP_XML_PRIVADOS?.trim();
  if (!carpeta) {
    console.log('Se omite: define CCP_XML_PRIVADOS con la carpeta de los XML.');
    return;
  }
  if (!esCarpeta(carpeta)) {
    console.error('La carpeta de CCP_XML_PRIVADOS no existe o no se puede abrir.');
    process.exitCode = 1;
    return;
  }
  try {
    console.log(informe(revisarCarpeta(carpeta, crearRevisor())));
  } catch {
    // Sin el mensaje original: podría traer una ruta.
    console.error('No se pudo terminar la revisión.');
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
