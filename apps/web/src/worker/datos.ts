/**
 * Descarga de los JSON de datos con avance y caché persistente.
 *
 * Las URL llevan `?v=<versión de los datos>`: cuando los datos cambian, cambia
 * la URL. Además se guardan en Cache Storage (`ccp-datos`), así la segunda
 * visita no descarga nada aunque el servidor no mande encabezados de caché.
 * Si Cache Storage no existe (http sin TLS fuera de localhost) se usa fetch normal.
 */

const NOMBRE_CACHE = 'ccp-datos';

export interface DescargaOpciones {
  /** URL absoluta de la carpeta de datos, terminada en "/". */
  base: string;
  version: string;
  /** Avance en bytes recibidos de este archivo. */
  alRecibir?: (bytes: number) => void;
}

export interface Descarga<T> {
  datos: T;
  desdeCache: boolean;
}

function urlDe(archivo: string, { base, version }: DescargaOpciones): string {
  const u = new URL(archivo, base);
  u.searchParams.set('v', version);
  return u.href;
}

async function abrirCache(): Promise<Cache | null> {
  try {
    return typeof caches === 'undefined' ? null : await caches.open(NOMBRE_CACHE);
  } catch {
    return null;
  }
}

/** Lee el cuerpo por partes para informar el avance. */
async function leerConAvance(res: Response, alRecibir?: (bytes: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const lector = res.body.getReader();
  const partes: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    partes.push(value);
    n += value.length;
    alRecibir?.(n);
  }
  const todo = new Uint8Array(n);
  let o = 0;
  for (const p of partes) {
    todo.set(p, o);
    o += p.length;
  }
  return todo;
}

/** Descarga (o toma de la caché) un JSON de la carpeta de datos. */
export async function descargarJson<T>(archivo: string, opciones: DescargaOpciones): Promise<Descarga<T>> {
  const url = urlDe(archivo, opciones);
  const cache = await abrirCache();
  const guardado = await cache?.match(url).catch(() => undefined);
  if (guardado) {
    const bytes = new Uint8Array(await guardado.arrayBuffer());
    opciones.alRecibir?.(bytes.length);
    return { datos: JSON.parse(new TextDecoder().decode(bytes)) as T, desdeCache: true };
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo descargar ${archivo} (HTTP ${res.status}).`);
  const bytes = await leerConAvance(res, opciones.alRecibir);
  const datos = JSON.parse(new TextDecoder().decode(bytes)) as T;
  if (cache) {
    try {
      await cache.put(url, new Response(bytes, { headers: { 'Content-Type': 'application/json' } }));
    } catch {
      // sin espacio o modo privado: no pasa nada, la próxima vez se descarga
    }
  }
  return { datos, desdeCache: false };
}

/** Borra de la caché las versiones anteriores de los datos. */
export async function limpiarVersionesViejas(version: string): Promise<void> {
  const cache = await abrirCache();
  if (!cache) return;
  try {
    for (const req of await cache.keys()) {
      if (new URL(req.url).searchParams.get('v') !== version) await cache.delete(req);
    }
  } catch {
    // no es crítico
  }
}
