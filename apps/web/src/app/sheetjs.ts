/**
 * SheetJS (la librería de Excel, ~160 kB con gzip) se descarga solo cuando se
 * lee o se genera un Excel: nunca va en el JS inicial de la página ni en el
 * worker. Este es el único lugar que la importa en tiempo de ejecución; los
 * demás módulos usan `import type` (lo vigila sheetjs.test.ts).
 *
 * Si la descarga falla (sin red, o se publicó otra versión mientras la página
 * estaba abierta) se lanza `ErrorCargaExcel` con un mensaje claro, y el
 * siguiente intento la vuelve a pedir.
 */
import type * as XLSXTipos from 'xlsx';

export type SheetJS = typeof XLSXTipos;

export const MENSAJE_CARGA_EXCEL =
  'No se pudo descargar el lector de Excel. Revisa tu conexión a internet e inténtalo de nuevo; si sigue fallando, recarga la página.';

/** La librería de Excel no se pudo descargar (no es un problema del archivo). */
export class ErrorCargaExcel extends Error {
  constructor(causa: unknown) {
    super(MENSAJE_CARGA_EXCEL, { cause: causa });
    this.name = 'ErrorCargaExcel';
  }
}

/**
 * Envuelve un import dinámico: comparte la descarga en curso, recuerda la
 * librería ya cargada y, si falla, lanza `ErrorCargaExcel` y olvida el intento
 * para que el siguiente vuelva a descargarla.
 */
export function crearCargador<T>(importar: () => Promise<T>): () => Promise<T> {
  let pendiente: Promise<T> | null = null;
  return () => {
    pendiente ??= importar().catch((e: unknown) => {
      pendiente = null;
      throw new ErrorCargaExcel(e);
    });
    return pendiente;
  };
}

/** SheetJS, descargada la primera vez que se pide. */
export const cargarSheetJS: () => Promise<SheetJS> = crearCargador(() => import('xlsx'));

/** Mensaje para la persona: el de la descarga si eso falló; si no, `otro`. */
export function mensajeExcel(e: unknown, otro: string): string {
  return e instanceof ErrorCargaExcel ? e.message : otro;
}
