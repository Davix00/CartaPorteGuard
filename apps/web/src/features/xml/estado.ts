/**
 * Estado de la sección «XML» fuera de React: así los resultados siguen ahí al
 * cambiar de pestaña (el shell desmonta la pestaña inactiva) y una validación
 * en curso termina aunque el usuario se vaya a otra sección.
 */
import {
  clavesDelDocumento,
  entradasClasificacion,
  leerCartaPorte,
  LIMITE_CANDIDATAS_XML,
  validarCartaPorte,
  type DatosAutotransporte,
  type DatosPeligrosos,
  type ValidacionXml,
} from '@ccp/engine';
import { useSyncExternalStore } from 'react';
import { useCatalogo, type CatalogoApi } from '../../worker/index.ts';
import { lineaResumen, type ReporteArchivo } from './reporte.ts';

export type ArchivoXml =
  | { id: string; nombre: string; estado: 'validando' }
  | { id: string; nombre: string; estado: 'fallo'; error: string; detalle?: string }
  | { id: string; nombre: string; estado: 'listo'; validacion: ValidacionXml };

export type Descripciones = NonNullable<ReporteArchivo['descripciones']>;

interface Estado {
  archivos: ArchivoXml[];
  /** Último aviso para lectores de pantalla (aria-live). */
  anuncio: string;
  /** Descripciones de c_ConfigAutotransporte y c_SubTipoRem (cuando ya se cargaron). */
  descripciones: Descripciones | null;
}

/** Tamaño máximo de un XML (los CFDI rara vez pasan de 1 MB). */
export const MAX_BYTES = 15 * 1024 * 1024;

let estado: Estado = { archivos: [], anuncio: '', descripciones: null };
const oyentes = new Set<() => void>();
const firmas = new Map<string, string>(); // id → firma del contenido (para no repetir archivos)
let siguiente = 1;

function fijar(cambio: (e: Estado) => Estado) {
  estado = cambio(estado);
  for (const fn of oyentes) fn();
}
const suscribir = (fn: () => void) => {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
};
const obtener = () => estado;

function actualizar(id: string, nuevo: ArchivoXml, anuncio: string) {
  if (!estado.archivos.some((a) => a.id === id)) return; // lo quitaron mientras se validaba
  fijar((e) => ({ ...e, archivos: e.archivos.map((a) => (a.id === id ? nuevo : a)), anuncio }));
}

/* ---------- Catálogos que no cambian (se piden una vez) ---------- */

interface Base {
  peligrosos: DatosPeligrosos;
  autotransporte: DatosAutotransporte;
}
let base: Promise<Base> | null = null;

function cargarBase(api: CatalogoApi): Promise<Base> {
  base ??= Promise.all([api.peligrosos(), api.autotransporte()]).then(([peligrosos, autotransporte]) => {
    fijar((e) => ({
      ...e,
      descripciones: {
        config: Object.fromEntries(autotransporte.configAutotransporte.map((c) => [c.clave, c.descripcion])),
        subTipoRem: Object.fromEntries(autotransporte.subTipoRem.map((c) => [c.clave, c.descripcion])),
      },
    }));
    return { peligrosos, autotransporte };
  });
  base.catch(() => {
    base = null; // permite reintentar
  });
  return base;
}

/* ---------- Validación ---------- */

/** Firma corta del contenido (djb2) para detectar el mismo XML dos veces. */
function firma(texto: string): string {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return `${texto.length}:${h >>> 0}`;
}

async function validarUno(api: CatalogoApi, id: string, nombre: string, texto: string) {
  const lectura = leerCartaPorte(texto);
  if (!lectura.ok) {
    actualizar(id, { id, nombre, estado: 'fallo', error: lectura.error, ...(lectura.detalle ? { detalle: lectura.detalle } : {}) }, `${nombre}: ${lectura.error}`);
    return;
  }
  const doc = lectura.documento;
  try {
    const [b, claves, clasificaciones] = await Promise.all([
      cargarBase(api),
      api.lookupMany(clavesDelDocumento(doc)),
      doc.mercancias.length
        ? api.classifyMany(entradasClasificacion(doc), { limite: LIMITE_CANDIDATAS_XML, top: 3, forzarClave: false, conCabeza: true })
        : Promise.resolve([]),
    ]);
    const validacion = validarCartaPorte(doc, { claves, peligrosos: b.peligrosos, autotransporte: b.autotransporte }, clasificaciones);
    actualizar(id, { id, nombre, estado: 'listo', validacion }, `${nombre}: ${lineaResumen(validacion)}.`);
  } catch (e) {
    const error = 'No se pudo consultar el catálogo del SAT para validar este XML.';
    actualizar(id, { id, nombre, estado: 'fallo', error, detalle: e instanceof Error ? e.message : String(e) }, `${nombre}: ${error}`);
  }
}

/** Agrega XML (ya como texto) y los valida. Devuelve cuántos se omitieron por repetidos. */
export function agregarTextos(api: CatalogoApi, entradas: readonly { nombre: string; texto: string }[]): number {
  const existentes = new Set(estado.archivos.map((a) => `${a.nombre}|${firmas.get(a.id) ?? ''}`));
  const nuevos: { archivo: ArchivoXml; texto: string }[] = [];
  let repetidos = 0;
  for (const { nombre, texto } of entradas) {
    const f = firma(texto);
    if (existentes.has(`${nombre}|${f}`)) {
      repetidos++;
      continue;
    }
    existentes.add(`${nombre}|${f}`);
    const id = `xml-${siguiente++}`;
    firmas.set(id, f);
    nuevos.push({ archivo: { id, nombre, estado: 'validando' }, texto });
  }
  if (nuevos.length) {
    // Lo más reciente arriba; dentro de un mismo lote se respeta el orden.
    fijar((e) => ({ ...e, archivos: [...nuevos.map((n) => n.archivo), ...e.archivos], anuncio: nuevos.length === 1 ? `Validando ${nuevos[0]?.archivo.nombre ?? ''}…` : `Validando ${nuevos.length} archivos…` }));
    for (const n of nuevos) void validarUno(api, n.archivo.id, n.archivo.nombre, n.texto);
  }
  return repetidos;
}

/** Lee archivos .xml del disco y los valida. */
export async function agregarArchivos(api: CatalogoApi, files: readonly File[]): Promise<number> {
  const entradas: { nombre: string; texto: string }[] = [];
  const grandes: string[] = [];
  for (const f of files) {
    if (f.size > MAX_BYTES) grandes.push(f.name);
    else entradas.push({ nombre: f.name, texto: await f.text() });
  }
  for (const nombre of grandes) {
    const id = `xml-${siguiente++}`;
    const error = 'El archivo pesa más de 15 MB; no parece un XML de CFDI.';
    fijar((e) => ({ ...e, archivos: [{ id, nombre, estado: 'fallo', error }, ...e.archivos], anuncio: `${nombre}: ${error}` }));
  }
  return agregarTextos(api, entradas);
}

export function quitar(id: string) {
  firmas.delete(id);
  fijar((e) => ({ ...e, archivos: e.archivos.filter((a) => a.id !== id), anuncio: 'Archivo quitado.' }));
}

export function limpiar() {
  firmas.clear();
  fijar((e) => ({ ...e, archivos: [], anuncio: 'Se quitaron todos los archivos.' }));
}

/** Estado y acciones de la pestaña. */
export function useValidacionXml() {
  const { api, listo } = useCatalogo();
  const e = useSyncExternalStore(suscribir, obtener);
  return {
    ...e,
    catalogoListo: listo,
    agregarTextos: (entradas: readonly { nombre: string; texto: string }[]) => agregarTextos(api, entradas),
    agregarArchivos: (files: readonly File[]) => agregarArchivos(api, files),
    quitar,
    limpiar,
  };
}
