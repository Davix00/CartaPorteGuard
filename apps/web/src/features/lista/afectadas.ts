/**
 * Qué filas de la lista cambian al confirmar (o deshacer) una descripción: la
 * misma descripción, otra que el motor lee igual y las parecidas. El criterio
 * es el del motor, sin copiarlo: se arma un `IndiceConfirmaciones` solo con las
 * descripciones que cambiaron y se le pregunta, fila por fila, si alguna la
 * alcanza (`exacta` o `parecidas`). Su índice invertido evita comparar todas
 * contra todas, así que confirmar no se traba con listas de miles de filas.
 */
import { IndiceConfirmaciones, llaveConfirmacion, type LectorDescripciones } from '@ccp/engine';
import type { ResultadoLote } from '../../worker/protocol.ts';
import type { FilaRevisada } from './revisar.ts';

type Lectura = ReturnType<LectorDescripciones['leer']>;

/** Lectura del motor guardada en el resultado de la fila (`leido` es la pieza principal unida con espacios). */
export const lecturaDe = (r: Pick<ResultadoLote, 'leido' | 'palabras'>): Lectura => ({
  tokens: r.palabras,
  head: r.leido ? r.leido.split(' ') : [],
});

const SIN_LECTURA: Lectura = { tokens: [], head: [] };
/** Aquí la clave no importa: solo se pregunta si la confirmación alcanza a la fila. */
const CUALQUIER_CLAVE = '00000000';
const existe = () => true;

/**
 * Filas cuya clasificación puede cambiar al confirmar las descripciones con
 * esas llaves (`llaveConfirmacion`). Incluye las filas con esas descripciones.
 */
export function filasAfectadas(filas: readonly FilaRevisada[], llaves: ReadonlySet<string>): FilaRevisada[] {
  if (!llaves.size) return [];
  const llavesFilas = filas.map((f) => llaveConfirmacion(f.articulo.descripcion));
  // La lectura de cada descripción, tal como la dio el motor al validar (no hay que volver a leerla).
  const lecturas = new Map<string, Lectura>();
  const confirmadas: string[] = [];
  filas.forEach((f, i) => {
    const llave = llavesFilas[i] as string;
    if (lecturas.has(llave)) return;
    lecturas.set(llave, lecturaDe(f.resultado));
    if (llaves.has(llave)) confirmadas.push(f.articulo.descripcion);
  });
  if (!confirmadas.length) return [];
  const indice = new IndiceConfirmaciones({ leer: (d) => lecturas.get(llaveConfirmacion(d)) ?? SIN_LECTURA });
  for (const d of confirmadas) indice.fijar(d, CUALQUIER_CLAVE);
  return filas.filter((f, i) => {
    const { tokens, head } = lecturas.get(llavesFilas[i] as string) ?? SIN_LECTURA;
    return indice.exacta(f.articulo.descripcion, tokens, existe).aplicada !== null || indice.parecidas(tokens, head, existe).length > 0;
  });
}
