/**
 * Archivos en el navegador: leer lo que sube el usuario y descargar lo que se
 * genera. SheetJS se carga solo cuando hace falta (import dinámico).
 */
import type * as XLSXTipos from 'xlsx';
import { decodificar, hojaDeTexto, leerLibro, type Hoja } from './leer.ts';

const cargarXlsx = (): Promise<typeof XLSXTipos> => import('xlsx');

/** Lee un .xlsx/.xls (todas las hojas con datos) o un .csv/.txt/.tsv. */
export async function leerArchivo(archivo: File): Promise<Hoja[]> {
  const datos = new Uint8Array(await archivo.arrayBuffer());
  if (/\.xlsx?$/i.test(archivo.name)) {
    const XLSX = await cargarXlsx();
    // Deja pintar el estado "Leyendo…" antes del trabajo pesado.
    await new Promise((r) => setTimeout(r, 0));
    return leerLibro(XLSX, datos);
  }
  return [hojaDeTexto(decodificar(datos), 'archivo', archivo.name)];
}

/** Genera un archivo con SheetJS (cargado bajo demanda) y lo descarga. */
export async function descargarConXlsx(nombre: string, crear: (XLSX: typeof XLSXTipos) => ArrayBuffer): Promise<void> {
  const XLSX = await cargarXlsx();
  descargar(nombre, new Blob([crear(XLSX)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

/** Descarga un Blob con el nombre dado. */
export function descargar(nombre: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
