/**
 * Lee un archivo de texto con los correos de aportes pegados, uno tras otro, y dice cuáles se repiten, qué
 * claves no existen y qué responde hoy el motor.
 *
 *   npm run aportes -- ruta/al/archivo.txt
 *
 * Solo lee e imprime: no guarda nada ni cambia el motor. Qué hacer con el resultado está en
 * apps/web/src/features/aportar/README.md. El archivo lo pone quien lo corre, fuera del repo.
 */
import { readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Clasificador, confianza, llaveConfirmacion, type EntradaDiccionario, type FilaCatalogo } from '../src/index.ts';

const ENCABEZADO = /^Aporte de clave: formato (.*)$/;
/** Las líneas que arma features/aportar/aporte.ts. */
const LINEAS = ['Descripción', 'Clave elegida', 'Clave que sugería', 'Motivo', 'Versión del motor', 'Versión de los catálogos'] as const;
type Linea = (typeof LINEAS)[number];

export interface Aporte {
  descripcion: string;
  clave: string;
  sugerida: string;
  motivo: string;
}
export interface Lectura {
  aportes: Aporte[];
  /** Renglón donde empieza cada bloque que no se pudo leer, y por qué. */
  incompletos: { renglon: number; porque: string }[];
}

/** Lo que va a la terminal, sin caracteres de control ni invisibles. */
const limpiar = (s: string) => s.replace(/\p{Cf}/gu, '').replace(/[\p{Cc}\p{Z}]+/gu, ' ').trim();

/** Tolera lo que agrega un programa de correo: citas («> »), sangrías, renglones partidos y texto alrededor. */
export function leerAportes(texto: string): Lectura {
  const r: Lectura = { aportes: [], incompletos: [] };
  let bloque: { renglon: number; formato: string; datos: Map<Linea, string>; ultima: Linea | null } | null = null;
  const cerrar = () => {
    if (!bloque) return;
    const { renglon, formato, datos } = bloque;
    const [descripcion = '', clave = '', sugerida = '', motivo = ''] = LINEAS.map((l) => limpiar(datos.get(l) ?? ''));
    const porque =
      formato !== '1' ? `formato «${limpiar(formato)}» desconocido` : !descripcion ? 'sin descripción' : !clave ? 'sin clave' : !/^[0-9]{8}$/.test(clave) ? 'la clave no tiene 8 dígitos' : null;
    if (porque) r.incompletos.push({ renglon, porque });
    else r.aportes.push({ descripcion, clave, sugerida, motivo });
    bloque = null;
  };
  texto
    .replace(/^\uFEFF/, '')
    .split(/\r\n?|\n/)
    .forEach((cruda, i) => {
      const linea = cruda.replace(/^[\s>]+/, '').trimEnd();
      const inicio = ENCABEZADO.exec(linea);
      if (inicio) {
        cerrar();
        bloque = { renglon: i + 1, formato: (inicio[1] ?? '').trim(), datos: new Map(), ultima: null };
        return;
      }
      if (!bloque) return;
      const nombre = LINEAS.find((l) => linea.startsWith(`${l}:`));
      if (nombre && !bloque.datos.has(nombre)) {
        bloque.datos.set(nombre, linea.slice(nombre.length + 1).trim());
        bloque.ultima = nombre;
      } else if (linea && bloque.ultima === 'Descripción') {
        // El correo partió la descripción en varios renglones.
        bloque.datos.set('Descripción', `${bloque.datos.get('Descripción')} ${linea}`);
      }
    });
  cerrar();
  return r;
}

export interface Grupo {
  descripcion: string;
  veces: number;
  /** Claves que eligieron, de la más repetida a la menos. `desc` es `null` si no está en el catálogo. */
  claves: { clave: string; veces: number; desc: string | null }[];
  motivos: string[];
  hoy: { clave: string; desc: string; compat: number; estado: 'clara' | 'dudosa' | 'aproximada' } | 'muy general' | 'no reconocido';
}

/** Junta los que son la misma descripción (sin contar mayúsculas, acentos ni espacios) y le pregunta al motor. */
export function agrupar(aportes: readonly Aporte[], motor: Clasificador): Grupo[] {
  const grupos = new Map<string, Aporte[]>();
  for (const a of aportes) {
    const llave = llaveConfirmacion(a.descripcion) || a.descripcion;
    grupos.set(llave, [...(grupos.get(llave) ?? []), a]);
  }
  return [...grupos.values()].map((g): Grupo => {
    const descripcion = g[0]!.descripcion;
    const veces = new Map<string, number>();
    for (const a of g) veces.set(a.clave, (veces.get(a.clave) ?? 0) + 1);
    const r = motor.classify(descripcion);
    const primera = r.list[0];
    return {
      descripcion,
      veces: g.length,
      claves: [...veces].sort((a, b) => b[1] - a[1]).map(([clave, n]) => ({ clave, veces: n, desc: motor.lookup(clave)?.desc ?? null })),
      motivos: [...new Set(g.map((a) => a.motivo).filter(Boolean))],
      hoy: r.general
        ? r.general.nivel === 'nada'
          ? 'no reconocido'
          : 'muy general'
        : !primera
          ? 'no reconocido'
          : { clave: primera.code, desc: primera.desc, compat: primera.score, estado: r.aproximada ? 'aproximada' : confianza(primera.score).nivel === 'Baja' ? 'dudosa' : 'clara' },
    };
  });
}

const SECCIONES = ['Claves que no existen en el catálogo', 'La misma descripción con claves distintas', 'Por revisar', 'El motor ya da esa clave'] as const;

function seccionDe(g: Grupo): (typeof SECCIONES)[number] {
  if (g.claves.some((c) => c.desc === null)) return SECCIONES[0];
  if (g.claves.length > 1) return SECCIONES[1];
  return typeof g.hoy === 'object' && g.hoy.estado === 'clara' && g.hoy.clave === g.claves[0]?.clave ? SECCIONES[3] : SECCIONES[2];
}

const veces = (n: number) => (n === 1 ? '1 vez' : `${n} veces`);

/** Texto que se imprime. */
export function informe({ aportes, incompletos }: Lectura, grupos: readonly Grupo[]): string {
  const repetidos = grupos.filter((g) => g.veces > 1).length;
  const lineas = [`${aportes.length} aportes, ${grupos.length} descripciones distintas (${repetidos} se repiten), ${incompletos.length} bloques que no se pudieron leer`];
  for (const i of incompletos) lineas.push(`  renglón ${i.renglon}: ${i.porque}`);
  for (const s of SECCIONES) {
    const suyos = grupos.filter((g) => seccionDe(g) === s).sort((a, b) => b.veces - a.veces);
    if (!suyos.length) continue;
    lineas.push('', `${s} (${suyos.length})`);
    for (const g of suyos) {
      lineas.push('', `  «${g.descripcion}» · ${veces(g.veces)}${g.motivos.length ? ` · ${g.motivos.join(', ')}` : ''}`);
      for (const c of g.claves) lineas.push(`    eligieron  ${c.clave}  ${c.desc ?? 'NO EXISTE'}${g.claves.length > 1 ? ` · ${veces(c.veces)}` : ''}`);
      lineas.push(`    hoy        ${typeof g.hoy === 'string' ? g.hoy : `${g.hoy.clave}  ${g.hoy.desc} · ${g.hoy.compat} %${g.hoy.estado === 'clara' ? '' : ` · ${g.hoy.estado}`}`}`);
    }
  }
  return lineas.join('\n');
}

/** Motor con el catálogo y el diccionario de la app, sin confirmaciones de nadie. */
export function crearMotor(): Clasificador {
  const json = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../../../apps/web/public/data/${f}`, import.meta.url), 'utf8')) as T;
  return new Clasificador(json<FilaCatalogo[]>('catalogo.json'), json<EntradaDiccionario[]>('diccionario.json'));
}

function principal() {
  const ruta = process.argv[2];
  if (!ruta) {
    console.error('Falta el archivo: npm run aportes -- ruta/al/archivo.txt');
    process.exitCode = 1;
    return;
  }
  // `npm run` cambia a la raíz del repo: una ruta relativa es desde donde se escribió el comando.
  const completa = resolve(process.env['INIT_CWD'] ?? '.', ruta);
  let texto: string;
  try {
    texto = readFileSync(completa, 'utf8');
  } catch {
    console.error('Ese archivo no existe o no se puede abrir.');
    process.exitCode = 1;
    return;
  }
  const desdeRepo = relative(fileURLToPath(new URL('../../../', import.meta.url)), completa);
  if (!desdeRepo.startsWith('..') && !isAbsolute(desdeRepo)) console.error('Aviso: el archivo está dentro del repo, que es público. Muévelo a otra carpeta.\n');
  const lectura = leerAportes(texto);
  if (!lectura.aportes.length && !lectura.incompletos.length) {
    console.error('No hay ningún aporte en ese archivo. Cada uno empieza con «Aporte de clave: formato 1».');
    process.exitCode = 1;
    return;
  }
  console.log(informe(lectura, lectura.aportes.length ? agrupar(lectura.aportes, crearMotor()) : []));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal();
