/**
 * Salida de resultados: tabla para Excel (.xlsx con SheetJS) y TSV para pegar
 * en Excel. Misma información en ambos.
 */
import { mpInfo } from '@ccp/engine';
import type * as XLSXTipos from 'xlsx';
import { claveFinal, type FilaRevisada } from './revisar.ts';

export const NOMBRE_EXCEL = 'validacion-claves-carta-porte.xlsx';

/** Columnas opcionales que trae la lista original. */
export interface ColumnasPresentes {
  codigo: boolean;
  onu: boolean;
  embalaje: boolean;
}

type Valor = string | number;

interface Columna {
  titulo: string;
  /** Ancho en caracteres para Excel. */
  ancho: number;
  /** Porcentaje (0–100): número con formato % en Excel, "95%" en el TSV. */
  porcentaje?: boolean;
  valor(f: FilaRevisada): Valor | null;
}

const sugerida = (f: FilaRevisada, i: number) => f.resultado.top[i];

function columnas(presentes: ColumnasPresentes): Columna[] {
  const cols: (Columna | false)[] = [
    { titulo: 'Fila', ancho: 6, valor: (f) => f.articulo.fila },
    presentes.codigo && { titulo: 'Código', ancho: 14, valor: (f) => f.articulo.codigo },
    { titulo: 'Descripción', ancho: 48, valor: (f) => f.articulo.descripcion },
    { titulo: 'Clave actual', ancho: 12, valor: (f) => f.articulo.clave || f.articulo.claveTexto },
    {
      titulo: 'Compatibilidad actual',
      ancho: 13,
      porcentaje: true,
      valor: (f) => (f.articulo.clave && f.resultado.actual?.enCatalogo && !f.resultado.general ? (f.resultado.actual.candidato?.score ?? 0) : null),
    },
    { titulo: 'Clave corregida', ancho: 14, valor: (f) => claveFinal(f) },
    { titulo: 'Sugerida 1', ancho: 11, valor: (f) => sugerida(f, 0)?.code ?? '' },
    { titulo: 'Descripción sugerida 1', ancho: 34, valor: (f) => sugerida(f, 0)?.desc ?? '' },
    { titulo: '% 1', ancho: 7, porcentaje: true, valor: (f) => sugerida(f, 0)?.score ?? null },
    { titulo: 'Material peligroso 1', ancho: 16, valor: (f) => (sugerida(f, 0) ? mpInfo(sugerida(f, 0)?.mp ?? '0').etiqueta : '') },
    { titulo: 'Sugerida 2', ancho: 11, valor: (f) => sugerida(f, 1)?.code ?? '' },
    { titulo: 'Descripción sugerida 2', ancho: 30, valor: (f) => sugerida(f, 1)?.desc ?? '' },
    { titulo: '% 2', ancho: 7, porcentaje: true, valor: (f) => sugerida(f, 1)?.score ?? null },
    { titulo: 'Sugerida 3', ancho: 11, valor: (f) => sugerida(f, 2)?.code ?? '' },
    { titulo: 'Descripción sugerida 3', ancho: 30, valor: (f) => sugerida(f, 2)?.desc ?? '' },
    { titulo: '% 3', ancho: 7, porcentaje: true, valor: (f) => sugerida(f, 2)?.score ?? null },
    presentes.onu && { titulo: 'Clave ONU', ancho: 10, valor: (f) => f.articulo.onu },
    presentes.embalaje && { titulo: 'Embalaje', ancho: 10, valor: (f) => f.articulo.embalaje },
    { titulo: 'Estado', ancho: 24, valor: (f) => f.revision.etiqueta },
    { titulo: 'Observaciones', ancho: 90, valor: (f) => f.revision.observaciones.map((o) => o.texto).join(' | ') },
  ];
  return cols.filter((c): c is Columna => c !== false);
}

export interface TablaSalida {
  titulos: string[];
  anchos: number[];
  /** Índices de columnas de porcentaje. */
  porcentajes: number[];
  filas: (Valor | null)[][];
}

export function tablaSalida(filas: readonly FilaRevisada[], presentes: ColumnasPresentes): TablaSalida {
  const cols = columnas(presentes);
  return {
    titulos: cols.map((c) => c.titulo),
    anchos: cols.map((c) => c.ancho),
    porcentajes: cols.flatMap((c, i) => (c.porcentaje ? [i] : [])),
    filas: filas.map((f) => cols.map((c) => c.valor(f))),
  };
}

/** Texto separado por tabuladores para pegar en Excel. */
export function aTsv(t: TablaSalida): string {
  const pct = new Set(t.porcentajes);
  const limpio = (v: Valor | null, j: number) =>
    v === null || v === '' ? '' : pct.has(j) && typeof v === 'number' ? `${v}%` : String(v).replace(/[\t\r\n]+/g, ' ');
  return [t.titulos.join('\t'), ...t.filas.map((f) => f.map(limpio).join('\t'))].join('\r\n');
}

/** Libro de Excel (.xlsx) con una hoja "Validación", filtros y anchos de columna. */
export function crearExcel(XLSX: typeof XLSXTipos, t: TablaSalida): ArrayBuffer {
  const pct = new Set(t.porcentajes);
  const datos = t.filas.map((f) => f.map((v, j) => (v === null ? '' : pct.has(j) && typeof v === 'number' ? v / 100 : v)));
  const ws = XLSX.utils.aoa_to_sheet([t.titulos, ...datos]);
  // Porcentajes como número con formato 0% (se pueden ordenar y filtrar en Excel).
  for (let i = 0; i < datos.length; i++)
    for (const j of pct) {
      const celda = ws[XLSX.utils.encode_cell({ r: i + 1, c: j })] as XLSXTipos.CellObject | undefined;
      if (celda && celda.t === 'n') celda.z = '0%';
    }
  ws['!cols'] = t.anchos.map((wch) => ({ wch }));
  if (ws['!ref']) ws['!autofilter'] = { ref: ws['!ref'] };
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, ws, 'Validación');
  return XLSX.write(libro, { bookType: 'xlsx', type: 'array', compression: true }) as ArrayBuffer;
}
