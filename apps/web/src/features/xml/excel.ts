/** Descarga del reporte de la sección «XML» en Excel (SheetJS, cargado solo al usarlo; ver app/sheetjs.ts). */
import { cargarSheetJS } from '../../app/sheetjs.ts';
import { COLUMNAS_ARCHIVOS, COLUMNAS_HALLAZGOS, filasArchivos, filasHallazgos, type ReporteArchivo } from './reporte.ts';

export const NOMBRE_EXCEL = 'validacion-xml-carta-porte.xlsx';

const ANCHOS_HALLAZGOS = [28, 20, 12, 11, 10, 11, 36, 30, 40, 50, 60, 70];
const ANCHOS_ARCHIVOS = [28, 40, 9, 12, 11, 14, 14, 32, 40, 40, 40, 40, 60];

/** Arma el libro (hojas "Archivos" y "Hallazgos") y lo descarga. */
export async function descargarExcel(archivos: readonly ReporteArchivo[], nombre = NOMBRE_EXCEL): Promise<void> {
  const XLSX = await cargarSheetJS();
  const libro = XLSX.utils.book_new();
  const hojaArchivos = XLSX.utils.aoa_to_sheet([[...COLUMNAS_ARCHIVOS], ...filasArchivos(archivos)]);
  hojaArchivos['!cols'] = ANCHOS_ARCHIVOS.map((wch) => ({ wch }));
  const hojaHallazgos = XLSX.utils.aoa_to_sheet([[...COLUMNAS_HALLAZGOS], ...filasHallazgos(archivos)]);
  hojaHallazgos['!cols'] = ANCHOS_HALLAZGOS.map((wch) => ({ wch }));
  hojaHallazgos['!autofilter'] = { ref: hojaHallazgos['!ref'] ?? 'A1' };
  XLSX.utils.book_append_sheet(libro, hojaArchivos, 'Archivos');
  XLSX.utils.book_append_sheet(libro, hojaHallazgos, 'Hallazgos');
  XLSX.writeFile(libro, nombre, { compression: true });
}
