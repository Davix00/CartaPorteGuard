/** Filas que se vuelven a clasificar al confirmar: misma descripción, misma lectura o parecida (criterio del motor). */
import { llaveConfirmacion, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ServicioCatalogo } from '../../worker/servicio.ts';
import { filasAfectadas, lecturaDe } from './afectadas.ts';
import { crearFila, type FilaRevisada } from './revisar.ts';
import { OPCIONES_LOTE } from './sesion.ts';

/** Solo lo que usa `filasAfectadas`: la descripción y la lectura del motor. */
const fila = (descripcion: string, leido: string, palabras: string[]) => ({ articulo: { descripcion }, resultado: { leido, palabras } }) as unknown as FilaRevisada;
const descripciones = (filas: FilaRevisada[]) => filas.map((f) => f.articulo.descripcion);

describe('filasAfectadas', () => {
  const FILAS = [
    fila('AMORTIGUADOR DE CABINA', 'amortiguador', ['amortiguador', 'cabina']),
    fila('Amortiguador de cabina', 'amortiguador', ['amortiguador', 'cabina']),
    fila('AMORTIGUADOR DE CABINA REFORZADO', 'amortiguador', ['amortiguador', 'cabina', 'reforzado']),
    fila('AMORTIGUADOR DE SUSPENSION NEUMATICA', 'amortiguador', ['amortiguador', 'suspension', 'neumatica']),
    fila('SOPORTE DE AMORTIGUADOR DE CABINA', 'soporte', ['soporte', 'amortiguador', 'cabina']),
    fila('CABINA AMORTIGUADOR', 'cabina', ['amortiguador', 'cabina']),
    fila('PZA 3/4', '', []),
    fila('pza 3/4', '', []),
    fila('PZA 1/2', '', []),
  ];
  const llaves = (...ds: string[]) => new Set(ds.map(llaveConfirmacion));

  it('la misma descripción, la misma lectura (aunque cambie la pieza) y las parecidas de la misma pieza', () => {
    expect(descripciones(filasAfectadas(FILAS, llaves('AMORTIGUADOR DE CABINA')))).toEqual([
      'AMORTIGUADOR DE CABINA',
      'Amortiguador de cabina',
      'AMORTIGUADOR DE CABINA REFORZADO',
      'CABINA AMORTIGUADOR',
    ]);
  });

  it('sin palabras útiles solo cuenta la misma descripción', () => {
    expect(descripciones(filasAfectadas(FILAS, llaves('PZA 3/4')))).toEqual(['PZA 3/4', 'pza 3/4']);
  });

  it('sin confirmaciones, o si ninguna fila trae esa descripción, no hay nada que actualizar', () => {
    expect(filasAfectadas(FILAS, new Set())).toEqual([]);
    expect(filasAfectadas(FILAS, llaves('FILTRO DE ACEITE'))).toEqual([]);
  });

  it('la lectura sale del resultado del lote', () => {
    expect(lecturaDe({ leido: 'filtro aceite', palabras: ['filtro', 'aceite', 'motor'] })).toEqual({ tokens: ['filtro', 'aceite', 'motor'], head: ['filtro', 'aceite'] });
    expect(lecturaDe({ leido: '', palabras: [] })).toEqual({ tokens: [], head: [] });
  });

  it('con el catálogo real: al confirmar, ninguna fila fuera de las afectadas cambia de resultado', () => {
    const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
    const catalogo = leer<FilaCatalogo[]>('catalogo.json');
    const diccionario = leer<EntradaDiccionario[]>('diccionario.json');
    const publicos = JSON.parse(readFileSync(new URL('../../../../../packages/engine/test/casos-publicos.json', import.meta.url), 'utf8')) as { casos: { descripcion: string }[] };
    const lista = [
      ...publicos.casos.map((c) => c.descripcion),
      'AMORTIGUADOR DE CABINA',
      'AMORTIGUADOR DE CABINA REFORZADO',
      'AMORTIGUADOR DE CABINA 1234',
      'AMORTIGUADOR DE SUSPENSION NEUMATICA',
      'SENSOR DE PRESION DE ACEITE',
      'SENSOR DE PRESION DE ACEITE DE MOTOR',
      'SENSOR DE TEMPERATURA',
      'MANGUERA HIDRAULICA DE ALTA PRESION',
    ];
    const base = new ServicioCatalogo(catalogo, diccionario);
    const filas = lista.map((descripcion, id) =>
      crearFila({ id, fila: id + 2, codigo: '', descripcion, clave: '', claveTexto: '', onu: '', embalaje: '' }, base.clasificarArticulo({ descripcion }, OPCIONES_LOTE), null),
    );
    const antes = filas.map((f) => JSON.stringify(f.resultado));
    let cambiaron = 0;
    let afectadas = 0;
    // Confirma la segunda sugerida de cada descripción, una a la vez (y la borra antes de la siguiente).
    for (const f of filas) {
      const clave = f.resultado.top[1]?.code;
      if (!clave) continue;
      base.confirmar([{ descripcion: f.articulo.descripcion, clave }]);
      const elegidas = new Set(filasAfectadas(filas, new Set([llaveConfirmacion(f.articulo.descripcion)])));
      afectadas += elegidas.size;
      filas.forEach((x, i) => {
        if (JSON.stringify(base.clasificarArticulo({ descripcion: x.articulo.descripcion }, OPCIONES_LOTE)) === antes[i]) return;
        cambiaron++;
        expect(elegidas.has(x), `«${x.articulo.descripcion}» cambió al confirmar «${f.articulo.descripcion}»`).toBe(true);
      });
      base.confirmar([{ descripcion: f.articulo.descripcion, clave: null }]);
    }
    // Se probó algo más que la misma descripción.
    expect(cambiaron).toBeGreaterThan(filas.length);
    expect(afectadas).toBeGreaterThan(filas.length);
  }, 30_000);
});
