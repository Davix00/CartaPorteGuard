/**
 * Lista de ejemplo (datos genéricos inventados) para que el usuario vea el
 * formato esperado. Cubre todos los estados del semáforo.
 */
import type * as XLSXTipos from 'xlsx';
import type { Hoja } from './leer.ts';

export const NOMBRE_EJEMPLO = 'ejemplo-lista-carta-porte.xlsx';

export const ENCABEZADOS_EJEMPLO = ['Código', 'Descripción', 'Clave actual', 'Clave material peligroso', 'Embalaje'] as const;

export const FILAS_EJEMPLO: readonly (readonly [string, string, string, string, string])[] = [
  ['ART-0001', 'AMORTIGUADOR DELANTERO', '25172003', '', ''],
  ['ART-0002', 'FILTRO DE ACEITE', '40161505', '', ''],
  ['ART-0003', 'LLANTA 11R22.5', '25172509', '', ''],
  ['ART-0004', 'BOLSA DE AIRE PARA SUSPENSION', '', '', ''],
  ['ART-0005', 'CASCO DE SEGURIDAD', '46181799', '', ''],
  ['ART-0006', 'ESPEJO RETROVISOR', '25172600', '', ''],
  ['ART-0007', 'PINTURA EN AEROSOL NEGRO', '31211507', '1950', '4G'],
  ['ART-0008', 'KEROSENE', '15101502', '', ''],
  ['ART-0009', 'BATERIA 12V', '26111703', '', ''],
  ['ART-0010', 'AEROSOL LIMPIADOR DE CONTACTOS', '12161803', '', ''],
  ['ART-0011', 'GUANTES DE CARNAZA', '46181504', '', ''],
  ['ART-0012', 'SERVICIO DE INSTALACION', '', '', ''],
  ['ART-0013', 'FARO DELANTERO', '25172907', '', ''],
];

/** El ejemplo como hoja ya leída (botón "Probar con el ejemplo"). */
export function hojaEjemplo(): Hoja {
  return { nombre: 'Artículos', inicio: 1, filas: [[...ENCABEZADOS_EJEMPLO], ...FILAS_EJEMPLO.map((f) => [...f])] };
}

/** Archivo .xlsx del ejemplo. Las claves van como texto para conservar los ceros a la izquierda. */
export function crearEjemplo(XLSX: typeof XLSXTipos): ArrayBuffer {
  const ws = XLSX.utils.aoa_to_sheet([[...ENCABEZADOS_EJEMPLO], ...FILAS_EJEMPLO.map((f) => [...f])], { cellDates: false });
  ws['!cols'] = [{ wch: 11 }, { wch: 40 }, { wch: 13 }, { wch: 24 }, { wch: 10 }];
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, ws, 'Artículos');
  return XLSX.write(libro, { bookType: 'xlsx', type: 'array', compression: true }) as ArrayBuffer;
}
