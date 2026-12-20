/**
 * Genera los datos de la app a partir del Excel oficial de catálogos del SAT.
 *
 * Uso (desde la raíz del repo):
 *   npm run data -- [ruta/CatalogosCartaPorte31.xls] [carpeta de salida]
 *
 * Por omisión lee `sat/CatalogosCartaPorte31.xls` (o la variable CCP_SAT_XLS)
 * y escribe en `apps/web/public/data/`:
 *   catalogo.json      c_ClaveProdServCP vigente: [clave, descripción, similares, material peligroso]
 *   peligrosos.json    { mp: c_MaterialPeligroso, emb: c_TipoEmbalaje }
 *   diccionario.json   diccionario experto (fuente: src/data/diccionario.ts)
 *   autotransporte.json c_ConfigAutotransporte, c_SubTipoRem, c_TipoPermiso, c_FiguraTransporte, c_ParteTransporte
 *   mercancias.json    c_ClaveUnidadPeso, c_CveTransporte, c_RegimenAduanero, c_DocumentoAduanero, c_TipoMateria, …
 *   meta.json          versión (hash del contenido), versión SAT, conteos y tamaños
 *
 * catalogo.json, peligrosos.json y diccionario.json reproducen exactamente el
 * formato del generador original (Python + pandas).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import { DICCIONARIO } from '../src/data/diccionario.ts';
import { ONU_SUGERIDA } from '../src/data/onu.ts';
import type {
  ClaveDescripcion,
  ConfigAutotransporte,
  DatosAutotransporte,
  DatosMercancias,
  DatosMeta,
  DatosPeligrosos,
  FilaCatalogo,
  VersionHoja,
} from '../src/types.ts';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const XLS = resolve(process.argv[2] ?? process.env.CCP_SAT_XLS ?? join(RAIZ, 'sat', 'CatalogosCartaPorte31.xls'));
const SALIDA = resolve(process.argv[3] ?? join(RAIZ, 'apps', 'web', 'public', 'data'));

/** Igual que `str.strip()` de Python (el generador original), que no es idéntico a `String.prototype.trim`. */
const PY_WS = '[\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
const PY_STRIP = new RegExp(`^${PY_WS}+|${PY_WS}+$`, 'g');
const strip = (s: unknown): string => String(s ?? '').replace(PY_STRIP, '');

interface Hoja {
  nombre: string;
  version: VersionHoja;
  encabezados: string[];
  /** Filas de datos (sin las 5 de encabezado ni renglones vacíos). */
  filas: string[][];
  col(nombre: string | RegExp): number;
}

function fallar(mensaje: string): never {
  console.error(`\n✖ ${mensaje}\n`);
  process.exit(1);
}

if (!existsSync(XLS)) {
  fallar(
    `No encontré el Excel de catálogos del SAT en:\n  ${XLS}\n\n` +
      'Descárgalo del portal del SAT (Complemento Carta Porte 3.1 → catálogos) y córrelo así:\n' +
      '  npm run data -- ruta/CatalogosCartaPorte31.xls',
  );
}

console.log(`Leyendo ${XLS}…`);
const libro = XLSX.read(readFileSync(XLS), { type: 'buffer', dense: true });

function hoja(nombre: string): Hoja {
  const real = libro.SheetNames.find((n) => n.trim() === nombre);
  if (!real) fallar(`El Excel no trae la hoja ${nombre}.`);
  const filas = XLSX.utils.sheet_to_json<unknown[]>(libro.Sheets[real] as XLSX.WorkSheet, { header: 1, raw: false, defval: '' });
  const texto = filas.map((f) => f.map((c) => String(c ?? '')));
  const [version = '', revision = '', publicacion = ''] = (texto[2] ?? []).map(strip);
  const encabezados = (texto[4] ?? []).map(strip);
  // pandas (generador original) descarta los renglones totalmente vacíos.
  const datos = texto.slice(5).filter((f) => f.some((c) => c !== ''));
  return {
    nombre,
    version: { version, revision, publicacion },
    encabezados,
    filas: datos,
    col(n) {
      const i = encabezados.findIndex((h) => (typeof n === 'string' ? h === n : n.test(h)));
      if (i < 0) fallar(`La hoja ${nombre} no tiene la columna ${String(n)}. Encabezados: ${encabezados.join(' | ')}`);
      return i;
    },
  };
}

const celda = (fila: string[], i: number): string => fila[i] ?? '';
const finVigencia = (h: Hoja): number => h.col(/fin\s+de\s+vigencia|finvigencia/i);
const vigentes = (h: Hoja): string[][] => {
  const fin = finVigencia(h);
  return h.filas.filter((f) => strip(celda(f, 0)) !== '' && strip(celda(f, fin)) === '');
};

/* ---------- c_ClaveProdServCP ---------- */
const cp = hoja('c_ClaveProdServCP');
const iClave = cp.col('c_ClaveProdServ');
const iDesc = cp.col('Descripción');
const iSim = cp.col('Palabras similares');
const iMp = cp.col('Material Peligroso');
const iFin = cp.col('FechaFinVigencia');
const todasLasClaves = new Set(cp.filas.map((f) => celda(f, iClave)));
const mpPorClave = new Map(cp.filas.map((f) => [celda(f, iClave), celda(f, iMp)]));
const catalogo: FilaCatalogo[] = cp.filas
  .filter((f) => celda(f, iFin) === '')
  .map((f) => [celda(f, iClave), strip(celda(f, iDesc)), strip(celda(f, iSim)), celda(f, iMp).replaceAll(' ', '')]);
const vigentesCp = new Set(catalogo.map((f) => f[0]));

/* ---------- c_MaterialPeligroso y c_TipoEmbalaje (mismas columnas que el original) ---------- */
const columnas = (h: Hoja, cols: number[]): string[][] =>
  h.filas.filter((f) => strip(celda(f, 0)) !== '').map((f) => cols.map((c) => strip(celda(f, c))));
const peligrosos: DatosPeligrosos = {
  mp: columnas(hoja('c_MaterialPeligroso'), [0, 1, 2]) as DatosPeligrosos['mp'],
  emb: columnas(hoja('c_TipoEmbalaje'), [0, 1]) as DatosPeligrosos['emb'],
};

/* ---------- Diccionario experto: validar claves ---------- */
const invalidas: string[] = [];
const noVigentes: string[] = [];
const conMp: string[] = [];
for (const e of DICCIONARIO) {
  const sugeridas = [...(e.d ?? []), ...(e.r ?? []).map(([, c]) => c)];
  for (const c of [...sugeridas, ...(e.x ?? [])]) {
    if (!todasLasClaves.has(c)) invalidas.push(`${e.k[0]} → ${c}`);
    else if (!vigentesCp.has(c)) noVigentes.push(`${e.k[0]} → ${c}`);
  }
  for (const c of sugeridas) {
    const mp = mpPorClave.get(c);
    if (mp !== undefined && mp !== '0') conMp.push(`${e.k[0]} → ${c} (${mp})`);
  }
}
if (invalidas.length) fallar(`El diccionario tiene claves que no existen en c_ClaveProdServCP:\n  ${invalidas.join('\n  ')}`);
if (noVigentes.length) console.warn(`⚠ Claves del diccionario que ya no están vigentes:\n  ${noVigentes.join('\n  ')}`);
if (conMp.length) console.log(`ℹ Reglas del diccionario que sugieren claves con material peligroso ≠ 0: ${conMp.join(', ')}`);

/* ---------- Claves ONU sugeridas: deben existir en c_ClaveProdServCP y c_MaterialPeligroso ---------- */
const clavesOnu = new Set(peligrosos.mp.map(([c]) => c));
const onuInvalidas: string[] = [];
for (const [clave, onu] of ONU_SUGERIDA) {
  if (!vigentesCp.has(clave)) onuInvalidas.push(`${clave}: no es una clave vigente de c_ClaveProdServCP`);
  else if (mpPorClave.get(clave) === '0') onuInvalidas.push(`${clave}: c_ClaveProdServCP no la marca como material peligroso`);
  for (const c of onu) if (!clavesOnu.has(c)) onuInvalidas.push(`${clave} → ${c}: no existe en c_MaterialPeligroso`);
}
if (onuInvalidas.length) fallar(`Claves ONU sugeridas inválidas (src/data/onu.ts):\n  ${onuInvalidas.join('\n  ')}`);

/* ---------- Autotransporte ---------- */
const simple = (nombre: string): ClaveDescripcion[] => {
  const h = hoja(nombre);
  const d = h.col(/^descripci[oó]n|^remolque o semirremolque/i);
  return vigentes(h).map((f) => ({ clave: strip(celda(f, 0)), descripcion: strip(celda(f, d)) }));
};
const lista = (s: string): string[] =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const hConfig = hoja('c_ConfigAutotransporte');
const cEjes = hConfig.col(/ejes/i);
const cLlantas = hConfig.col(/llantas/i);
const cRemolque = hConfig.col(/^remolque$/i);
const cDescConfig = hConfig.col(/^descripci[oó]n$/i);
const configAutotransporte: ConfigAutotransporte[] = vigentes(hConfig).map((f) => {
  const ejes = strip(celda(f, cEjes));
  const llantas = strip(celda(f, cLlantas));
  const remolque = lista(celda(f, cRemolque)).join(',');
  if (remolque !== '0' && remolque !== '1' && remolque !== '0,1') fallar(`Valor de Remolque inesperado en c_ConfigAutotransporte: "${remolque}"`);
  return {
    clave: strip(celda(f, 0)),
    descripcion: strip(celda(f, cDescConfig)),
    ejes: /^\d+$/.test(ejes) ? Number(ejes) : null,
    llantas,
    llantasValores: (llantas.match(/\d+/g) ?? []).map(Number),
    remolque,
  };
});

const hPermiso = hoja('c_TipoPermiso');
const cDescPermiso = hPermiso.col(/^descripci[oó]n$/i);
const cTransp = hPermiso.col(/clave transporte/i);
const autotransporte: DatosAutotransporte = {
  configAutotransporte,
  subTipoRem: simple('c_SubTipoRem'),
  tipoPermiso: vigentes(hPermiso).map((f) => ({
    clave: strip(celda(f, 0)),
    descripcion: strip(celda(f, cDescPermiso)),
    transporte: lista(celda(f, cTransp)),
  })),
  figuraTransporte: simple('c_FiguraTransporte'),
  parteTransporte: simple('c_ParteTransporte'),
};

/* ---------- Mercancías (catálogos complementarios) ---------- */
const hUnidad = hoja('c_ClaveUnidadPeso');
const cNombre = hUnidad.col(/^nombre$/i);
const cBandera = hUnidad.col(/^bandera$/i);
const hRegimen = hoja('c_RegimenAduanero');
const cDescReg = hRegimen.col(/^descripci[oó]n$/i);
const cImpoExpo = hRegimen.col(/impoexpo/i);
const mercancias: DatosMercancias = {
  claveUnidadPeso: vigentes(hUnidad).map((f) => ({ clave: strip(celda(f, 0)), nombre: strip(celda(f, cNombre)), bandera: strip(celda(f, cBandera)) })),
  cveTransporte: simple('c_CveTransporte'),
  regimenAduanero: vigentes(hRegimen).map((f) => ({
    clave: strip(celda(f, 0)),
    descripcion: strip(celda(f, cDescReg)),
    impoExpo: strip(celda(f, cImpoExpo)),
  })),
  documentoAduanero: simple('c_DocumentoAduanero'),
  tipoMateria: simple('c_TipoMateria'),
  sectorCofepris: simple('c_SectorCOFEPRIS'),
  formaFarmaceutica: simple('c_FormaFarmaceutica'),
  condicionesEspeciales: simple('c_CondicionesEspeciales'),
};

/* ---------- Escribir ---------- */
mkdirSync(SALIDA, { recursive: true });
const archivos: Record<string, string> = {
  'catalogo.json': JSON.stringify(catalogo),
  'peligrosos.json': JSON.stringify(peligrosos),
  'diccionario.json': JSON.stringify(DICCIONARIO),
  'autotransporte.json': JSON.stringify(autotransporte),
  'mercancias.json': JSON.stringify(mercancias),
};
const hash = createHash('sha256');
const bytes: Record<string, number> = {};
for (const [nombre, contenido] of Object.entries(archivos)) {
  hash.update(nombre).update('\0').update(contenido).update('\0');
  bytes[nombre] = Buffer.byteLength(contenido, 'utf8');
  writeFileSync(join(SALIDA, nombre), contenido, 'utf8');
}
const meta: DatosMeta = {
  version: hash.digest('hex').slice(0, 10),
  fuente: basename(XLS),
  catalogo: cp.version,
  conteos: {
    claves: catalogo.length,
    reglasDiccionario: DICCIONARIO.length,
    materialesPeligrosos: peligrosos.mp.length,
    embalajes: peligrosos.emb.length,
    configuraciones: configAutotransporte.length,
  },
  bytes,
};
writeFileSync(join(SALIDA, 'meta.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');

const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
console.log(`\n✔ Datos generados en ${SALIDA} (versión ${meta.version})`);
console.log(`  c_ClaveProdServCP v${cp.version.version} rev. ${cp.version.revision} (${cp.version.publicacion})`);
for (const [nombre, n] of Object.entries(bytes)) console.log(`  ${nombre.padEnd(20)} ${kb(n).padStart(8)}`);
console.log(
  `  ${catalogo.length} claves vigentes · ${DICCIONARIO.length} reglas · ${peligrosos.mp.length} materiales peligrosos · ` +
    `${peligrosos.emb.length} embalajes · ${configAutotransporte.length} configuraciones vehiculares`,
);
