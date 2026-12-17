/**
 * Estado de la pestaña "Validar lista" fuera de React: sobrevive al cambio de
 * pestaña (la validación sigue en segundo plano) y se prueba sin navegador.
 * Nada se guarda en disco: vive solo en la memoria de esta pestaña del navegador.
 */
import type { DatosPeligrosos } from '@ccp/engine';
import type { EntradaLote, OpcionesLote, ResultadoLote } from '../../worker/protocol.ts';
import { armarArticulos, detectarColumnas, SIN_COLUMNAS, tieneDatosHoja, type Campo, type MapaColumnas } from './columnas.ts';
import { contarEnFrase, ORDEN_ESTADOS, POR_CORREGIR, type Estado } from './estados.ts';
import type { ColumnasPresentes } from './exportar.ts';
import { hojaDeTexto, type Hoja } from './leer.ts';
import { crearFila, elegirClave, indexarPeligrosos, sugerenciaSegura, type CatalogoPeligrosos, type FilaRevisada } from './revisar.ts';
import { contarEstados, type Filtro } from './vista.ts';

/** Lo que la pestaña usa del catálogo (`CatalogoApi` lo cumple). */
export interface ApiLista {
  classifyMany(
    items: EntradaLote[],
    opciones?: OpcionesLote & { onProgress?: (hechos: number, total: number) => void; signal?: AbortSignal },
  ): Promise<ResultadoLote[]>;
  peligrosos(): Promise<DatosPeligrosos>;
}

/** Opciones del original para "Validar lista": 80 candidatas, top 3 y la clave actual siempre evaluada. */
export const OPCIONES_LOTE: OpcionesLote = { limite: 80, top: 3, forzarClave: true };

export type Fase = 'inicio' | 'leyendo' | 'columnas' | 'validando' | 'resultados';

export interface Origen {
  tipo: 'archivo' | 'pegado' | 'ejemplo';
  nombre: string;
}

export interface EstadoSesion {
  fase: Fase;
  /** Texto del área "pegar desde Excel". */
  texto: string;
  origen: Origen | null;
  hojas: Hoja[];
  hoja: number;
  /** Fila de encabezados (índice en la hoja) o −1. */
  encabezado: number;
  columnas: MapaColumnas;
  /** La detección no deja dudas. */
  seguro: boolean;
  avance: { hechos: number; total: number } | null;
  filas: FilaRevisada[];
  presentes: ColumnasPresentes;
  error: string | null;
  aviso: string | null;
  /** Mensaje para lectores de pantalla (inicio y fin de la validación). */
  anuncio: string;
  filtro: Filtro;
  busqueda: string;
  pagina: number;
  /** Filas que el usuario cambió con este filtro: siguen visibles aunque ya no coincidan (no "saltan" bajo el cursor). */
  fijas: ReadonlySet<number>;
}

const INICIAL: EstadoSesion = {
  fase: 'inicio',
  texto: '',
  origen: null,
  hojas: [],
  hoja: 0,
  encabezado: -1,
  columnas: SIN_COLUMNAS,
  seguro: false,
  avance: null,
  filas: [],
  presentes: { codigo: false, onu: false, embalaje: false },
  error: null,
  aviso: null,
  anuncio: '',
  filtro: 'todas',
  busqueda: '',
  pagina: 0,
  fijas: new Set(),
};

const num = (n: number) => n.toLocaleString('es-MX');

/** Resumen hablado: total, cuántos corregir y conteo por estado. */
export function resumenParaLector(filas: readonly FilaRevisada[]): string {
  const conteo = contarEstados(filas);
  const corregir = [...POR_CORREGIR].reduce((n, e) => n + conteo[e], 0);
  const partes = ORDEN_ESTADOS.filter((e) => conteo[e] > 0).map((e) => contarEnFrase(e, conteo[e]));
  return `Validación terminada: ${num(filas.length)} artículos, ${num(corregir)} necesitan corrección. ${partes.join(', ')}.`;
}

const esCancelacion = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

export class SesionLista {
  #estado: EstadoSesion = INICIAL;
  #oyentes = new Set<() => void>();
  #control: AbortController | null = null;
  #peligrosos: CatalogoPeligrosos | null = null;

  obtener = (): EstadoSesion => this.#estado;

  suscribir = (fn: () => void): (() => void) => {
    this.#oyentes.add(fn);
    return () => this.#oyentes.delete(fn);
  };

  #fijar(cambio: Partial<EstadoSesion>) {
    this.#estado = { ...this.#estado, ...cambio };
    for (const fn of this.#oyentes) fn();
  }

  /* ---------- Entrada ---------- */

  fijarTexto(texto: string) {
    this.#fijar({ texto });
  }

  leyendo(nombre: string) {
    this.#fijar({ fase: 'leyendo', origen: { tipo: 'archivo', nombre }, error: null, aviso: null });
  }

  errorLectura(mensaje: string) {
    this.#fijar({ fase: 'inicio', error: mensaje });
  }

  /** Carga hojas leídas y detecta las columnas de la primera con datos. */
  cargarHojas(hojas: Hoja[], origen: Origen) {
    const conDatos = hojas.filter(tieneDatosHoja);
    if (!conDatos.length) {
      this.#fijar({ fase: 'inicio', error: `No encontramos datos en ${origen.tipo === 'pegado' ? 'el texto pegado' : `«${origen.nombre}»`}.` });
      return;
    }
    this.#fijar({ ...this.#detectar(conDatos, 0), fase: 'columnas', origen, hojas: conDatos, error: null, aviso: null, filas: [] });
  }

  cargarTexto(texto: string) {
    this.#fijar({ texto });
    this.cargarHojas([hojaDeTexto(texto, 'pegado')], { tipo: 'pegado', nombre: 'Texto pegado' });
  }

  #detectar(hojas: Hoja[], i: number): Pick<EstadoSesion, 'hoja' | 'encabezado' | 'columnas' | 'seguro'> {
    const d = detectarColumnas(hojas[i]?.filas ?? []);
    return { hoja: i, encabezado: d.encabezado, columnas: d.columnas, seguro: d.seguro };
  }

  /* ---------- Columnas ---------- */

  elegirHoja(i: number) {
    if (i === this.#estado.hoja || !this.#estado.hojas[i]) return;
    this.#fijar({ ...this.#detectar(this.#estado.hojas, i), aviso: null });
  }

  /** Marca si la lista trae encabezados (en la primera fila con datos). */
  fijarEncabezados(conEncabezados: boolean) {
    const filas = this.#estado.hojas[this.#estado.hoja]?.filas ?? [];
    this.#fijar({ encabezado: conEncabezados ? Math.max(0, filas.findIndex((f) => f.some(Boolean))) : -1 });
  }

  /** Asigna una columna a un campo; si otro campo la usaba, lo deja sin columna. */
  fijarColumna(campo: Campo, j: number) {
    const columnas: MapaColumnas = { ...this.#estado.columnas };
    if (j >= 0) for (const c of Object.keys(columnas) as Campo[]) if (c !== campo && columnas[c] === j) columnas[c] = -1;
    columnas[campo] = j;
    this.#fijar({ columnas });
  }

  /** Artículos que se validarían con la configuración actual. */
  armar() {
    const { hojas, hoja, encabezado, columnas } = this.#estado;
    const h = hojas[hoja];
    return armarArticulos(h?.filas ?? [], encabezado, columnas, h?.inicio ?? 1);
  }

  /* ---------- Validación ---------- */

  async validar(api: ApiLista): Promise<void> {
    const { columnas } = this.#estado;
    if (columnas.descripcion < 0) return;
    const { articulos } = this.armar();
    if (!articulos.length) return;
    this.#control?.abort();
    const control = new AbortController();
    this.#control = control;
    const vigente = () => this.#control === control;
    this.#fijar({ fase: 'validando', avance: { hechos: 0, total: articulos.length }, error: null, aviso: null, anuncio: `Validando ${num(articulos.length)} artículos…` });
    const necesitaMp = columnas.onu >= 0 || columnas.embalaje >= 0;
    try {
      const [resultados, datosMp] = await Promise.all([
        api.classifyMany(
          articulos.map((a) => ({ descripcion: a.descripcion, clave: a.clave })),
          { ...OPCIONES_LOTE, signal: control.signal, onProgress: (hechos, total) => vigente() && this.#fijar({ avance: { hechos, total } }) },
        ),
        necesitaMp ? api.peligrosos() : Promise.resolve(null),
      ]);
      if (!vigente()) return;
      this.#peligrosos = datosMp ? indexarPeligrosos(datosMp) : null;
      const filas = articulos.map((a, i) => crearFila(a, resultados[i] as ResultadoLote, this.#peligrosos));
      this.#fijar({
        fase: 'resultados',
        filas,
        presentes: { codigo: columnas.codigo >= 0, onu: columnas.onu >= 0, embalaje: columnas.embalaje >= 0 },
        avance: null,
        anuncio: resumenParaLector(filas),
        filtro: 'todas',
        busqueda: '',
        pagina: 0,
        fijas: new Set(),
      });
    } catch (e) {
      if (!vigente()) return;
      if (esCancelacion(e)) {
        const aviso = 'Cancelaste la validación. Puedes ajustar las columnas y volver a empezar.';
        this.#fijar({ fase: 'columnas', avance: null, aviso, anuncio: aviso });
      }
      else {
        const error = `No se pudo validar la lista: ${e instanceof Error ? e.message : String(e)}`;
        this.#fijar({ fase: 'columnas', avance: null, error, anuncio: error });
      }
    } finally {
      if (vigente()) this.#control = null;
    }
  }

  cancelar() {
    this.#control?.abort();
  }

  /* ---------- Resultados ---------- */

  #actualizarFilas(fn: (f: FilaRevisada) => FilaRevisada): number {
    const fijas = new Set(this.#estado.fijas);
    let cambios = 0;
    const filas = this.#estado.filas.map((f) => {
      const n = fn(f);
      if (n !== f) {
        cambios++;
        fijas.add(f.articulo.id);
      }
      return n;
    });
    if (cambios) this.#fijar({ filas, fijas });
    return cambios;
  }

  /** Usa una clave sugerida en la fila `id` (o regresa a la actual con `null`). */
  elegir(id: number, clave: string | null) {
    const i = this.#estado.filas.findIndex((f) => f.articulo.id === id);
    const f = this.#estado.filas[i];
    if (!f) return;
    const n = elegirClave(f, clave, this.#peligrosos);
    if (n === f) return;
    const filas = this.#estado.filas.slice();
    filas[i] = n;
    this.#fijar({ filas, fijas: new Set(this.#estado.fijas).add(id) });
  }

  /** Usa la primera sugerida en todas las filas que la piden con ≥ 70 % de compatibilidad. Devuelve cuántas cambió. */
  usarSugeridas(): number {
    return this.#actualizarFilas((f) => (sugerenciaSegura(f) ? elegirClave(f, f.resultado.top[0]?.code ?? null, this.#peligrosos) : f));
  }

  /** Quita todas las claves elegidas. Devuelve cuántas regresó. */
  deshacerCambios(): number {
    return this.#actualizarFilas((f) => (f.elegida ? elegirClave(f, null, this.#peligrosos) : f));
  }

  fijarFiltro(filtro: Filtro) {
    this.#fijar({ filtro, pagina: 0, fijas: new Set() });
  }

  fijarBusqueda(busqueda: string) {
    this.#fijar({ busqueda, pagina: 0, fijas: new Set() });
  }

  fijarPagina(pagina: number) {
    this.#fijar({ pagina });
  }

  /* ---------- Navegación ---------- */

  volverAColumnas() {
    this.#control?.abort();
    this.#control = null;
    this.#fijar({ fase: this.#estado.hojas.length ? 'columnas' : 'inicio', avance: null, error: null, aviso: null, anuncio: '' });
  }

  reiniciar() {
    this.#control?.abort();
    this.#control = null;
    this.#peligrosos = null;
    this.#fijar({ ...INICIAL });
  }
}

/** Cuenta de filas con una clave elegida por el usuario. */
export const contarElegidas = (filas: readonly FilaRevisada[]): number => filas.reduce((n, f) => n + (f.elegida ? 1 : 0), 0);

/** Estados con al menos una fila (para mostrar solo los filtros útiles). */
export const estadosPresentes = (conteo: Record<Estado, number>): Estado[] => (Object.keys(conteo) as Estado[]).filter((e) => conteo[e] > 0);
