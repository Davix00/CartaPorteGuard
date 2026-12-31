/**
 * Estado de «Lista completa» fuera de React: sobrevive al cambio de
 * pestaña (la validación sigue en segundo plano) y se prueba sin navegador.
 * Nada se guarda en disco: vive solo en la memoria de esta pestaña del navegador.
 */
import { llaveConfirmacion, type DatosPeligrosos } from '@ccp/engine';
import type { CambioConfirmacion, EntradaLote, OpcionesLote, ResultadoConfirmar, ResultadoLote } from '../../worker/protocol.ts';
import { filasAfectadas } from './afectadas.ts';
import { armarArticulos, detectarColumnas, SIN_COLUMNAS, tieneDatosHoja, type Campo, type MapaColumnas } from './columnas.ts';
import { contarEnFrase, ORDEN_ESTADOS, POR_CORREGIR, type Estado } from './estados.ts';
import type { ColumnasPresentes } from './exportar.ts';
import { hojaDeTexto, type Hoja } from './leer.ts';
import { esIdentica } from '../confirmaciones/presentacion.ts';
import { crearFila, elegirClave, indexarPeligrosos, sugerenciaSegura, type CatalogoPeligrosos, type FilaRevisada } from './revisar.ts';
import { contarEstados, type Filtro } from './vista.ts';

/** Lo que la pestaña usa del catálogo (`CatalogoApi` lo cumple). */
export interface ApiLista {
  classifyMany(
    items: EntradaLote[],
    opciones?: OpcionesLote & { onProgress?: (hechos: number, total: number) => void; signal?: AbortSignal },
  ): Promise<ResultadoLote[]>;
  peligrosos(): Promise<DatosPeligrosos>;
  /** Guarda confirmaciones en el navegador. Sin ella, «Usar» cambia la clave en la lista pero no la recuerda. */
  confirmar?(cambios: CambioConfirmacion[]): Promise<ResultadoConfirmar>;
}

/** Opciones del original para «Lista completa»: 80 candidatas, top 3 y la clave actual siempre evaluada. */
export const OPCIONES_LOTE: OpcionesLote = { limite: 80, top: 3, forzarClave: true, conCabeza: true };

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
  /** Versión de las confirmaciones con la que se validó (para ofrecer volver a validar si cambian). */
  versionConfirmaciones: number | null;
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
  versionConfirmaciones: null,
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
  #api: ApiLista | null = null;
  /** Lo confirmado antes de que «Usar» lo cambiara, por descripción: para deshacer. */
  #anteriores = new Map<string, CambioConfirmacion>();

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

  /**
   * Valida la lista. `versionConfirmaciones` es la versión de las confirmaciones
   * al empezar; con `conservar` (volver a validar) se mantienen las claves que
   * el usuario ya cambió, el filtro y la búsqueda.
   */
  async validar(api: ApiLista, { versionConfirmaciones = null, conservar = false }: { versionConfirmaciones?: number | null; conservar?: boolean } = {}): Promise<void> {
    const { columnas } = this.#estado;
    if (columnas.descripcion < 0) return;
    const { articulos } = this.armar();
    if (!articulos.length) return;
    this.#control?.abort();
    const control = new AbortController();
    this.#control = control;
    this.#api = api;
    const vigente = () => this.#control === control;
    const previas = conservar ? new Map(this.#estado.filas.filter((f) => f.elegida).map((f) => [f.articulo.id, f])) : new Map<number, FilaRevisada>();
    const vista = conservar ? { filtro: this.#estado.filtro, busqueda: this.#estado.busqueda, pagina: this.#estado.pagina } : { filtro: 'todas' as const, busqueda: '', pagina: 0 };
    if (!conservar) this.#anteriores.clear();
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
      const filas = articulos.map((a, i) => {
        const f = crearFila(a, resultados[i] as ResultadoLote, this.#peligrosos);
        const previa = previas.get(a.id);
        return previa?.elegida ? elegirClave(f, previa.elegida, this.#peligrosos, previa.confirmadaAqui) : f;
      });
      this.#fijar({
        fase: 'resultados',
        filas,
        presentes: { codigo: columnas.codigo >= 0, onu: columnas.onu >= 0, embalaje: columnas.embalaje >= 0 },
        avance: null,
        anuncio: resumenParaLector(filas),
        ...vista,
        fijas: new Set(),
        versionConfirmaciones,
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

  #actualizarFilas(fn: (f: FilaRevisada) => FilaRevisada, fijar = true): number {
    const fijas = new Set(this.#estado.fijas);
    let cambios = 0;
    const filas = this.#estado.filas.map((f) => {
      const n = fn(f);
      if (n !== f) {
        cambios++;
        if (fijar) fijas.add(f.articulo.id);
      }
      return n;
    });
    if (cambios) this.#fijar({ filas, fijas });
    return cambios;
  }

  /* ---------- Confirmaciones ---------- */

  get #confirma(): boolean {
    return !!this.#api?.confirmar;
  }

  /** Recuerda lo que había antes de confirmar (solo la primera vez por descripción). */
  #guardarAnterior(descripcion: string, clave: string | null) {
    const llave = llaveConfirmacion(descripcion);
    if (!this.#anteriores.has(llave)) this.#anteriores.set(llave, { descripcion, clave });
  }

  /**
   * Guarda las claves elegidas como confirmaciones (descripción → clave) y, al
   * deshacer, regresa las que había. Después actualiza las filas con esas
   * descripciones y las parecidas (ver `#refrescar`). Si falla, las filas quedan
   * cambiadas pero sin la marca de confirmadas. Devuelve cuántas se guardaron.
   */
  async #confirmar(filas: readonly FilaRevisada[]): Promise<number> {
    const api = this.#api;
    if (!api?.confirmar || !filas.length) return 0;
    const cambios: CambioConfirmacion[] = [];
    const vistas = new Set<string>();
    for (const f of [...filas].reverse()) {
      const llave = llaveConfirmacion(f.articulo.descripcion);
      if (vistas.has(llave)) continue;
      vistas.add(llave);
      if (f.elegida) cambios.push({ descripcion: f.articulo.descripcion, clave: f.elegida });
      else {
        // Deshacer: regresa lo de antes, salvo que otra fila con la misma descripción siga cambiada.
        const anterior = this.#anteriores.get(llave);
        const otra = this.#estado.filas.some((x) => x.elegida && x.confirmadaAqui && llaveConfirmacion(x.articulo.descripcion) === llave);
        if (anterior && !otra) {
          cambios.push(anterior);
          this.#anteriores.delete(llave);
        }
      }
    }
    if (!cambios.length) return 0;
    try {
      const r = await api.confirmar(cambios.reverse());
      // La validación ya refleja este cambio: solo otro cambio en medio pide volver a validar.
      if (this.#estado.versionConfirmaciones === r.versionAntes) this.#fijar({ versionConfirmaciones: r.version });
      r.anteriores.forEach((clave, i) => {
        const c = cambios[i];
        if (c?.clave) this.#guardarAnterior(c.descripcion, clave);
      });
      const rechazadas = new Set(r.rechazados.map((x) => llaveConfirmacion(cambios[x.indice]?.descripcion ?? '')));
      if (rechazadas.size) this.#actualizarFilas((f) => (f.confirmadaAqui && rechazadas.has(llaveConfirmacion(f.articulo.descripcion)) ? elegirClave(f, f.elegida, this.#peligrosos, false) : f), false);
      const aplicadas = new Set(cambios.map((c) => llaveConfirmacion(c.descripcion)).filter((l) => !rechazadas.has(l)));
      try {
        await this.#refrescar(api, aplicadas);
      } catch {
        // Las demás filas no se pudieron actualizar: que la pantalla pida volver a validar.
        if (this.#estado.versionConfirmaciones === r.version) this.#fijar({ versionConfirmaciones: r.versionAntes });
      }
      return cambios.length - r.rechazados.length;
    } catch (e) {
      const ids = new Set(filas.map((f) => f.articulo.id));
      this.#actualizarFilas((f) => (ids.has(f.articulo.id) && f.confirmadaAqui ? elegirClave(f, f.elegida, this.#peligrosos, false) : f), false);
      throw e;
    }
  }

  /**
   * Vuelve a clasificar (como al validar) las filas con esas descripciones y las
   * que el motor considera parecidas (`filasAfectadas`), para que reflejen la
   * confirmación en el momento sin volver a validar toda la lista. Las filas
   * iguales quedan «Confirmada por ti» si ya traen esa clave, o piden cambiarla
   * si traen otra; en las parecidas la clave sube (o va primero si se leen
   * igual) y se explica como parecida, nunca como «Confirmada por ti». A cada fila se
   * le respeta la clave que eligió (y queda marcada como confirmada solo si es
   * la confirmada para su misma descripción). Si mientras tanto se validó otra
   * lista, el resultado se descarta.
   */
  async #refrescar(api: ApiLista, llaves: ReadonlySet<string>): Promise<void> {
    const filas = filasAfectadas(this.#estado.filas, llaves);
    if (!filas.length) return;
    const resultados = await api.classifyMany(
      filas.map((f) => ({ descripcion: f.articulo.descripcion, clave: f.articulo.clave })),
      OPCIONES_LOTE,
    );
    const nuevos = new Map(filas.map((f, i) => [f.articulo, resultados[i]]));
    this.#actualizarFilas((f) => {
      const r = nuevos.get(f.articulo);
      if (!r) return f;
      const base = crearFila(f.articulo, r, this.#peligrosos);
      if (!f.elegida) return base;
      const confirmada = esIdentica(r.confirmada) && r.confirmada.clave === f.elegida;
      return elegirClave(base, f.elegida, this.#peligrosos, confirmada);
    });
  }

  /**
   * Usa una clave sugerida en la fila `id` (o regresa a la actual con `null`).
   * La clave usada queda confirmada para esa descripción (si la API lo permite).
   */
  elegir(id: number, clave: string | null): Promise<number> {
    const i = this.#estado.filas.findIndex((f) => f.articulo.id === id);
    const f = this.#estado.filas[i];
    if (!f) return Promise.resolve(0);
    const n = elegirClave(f, clave, this.#peligrosos, this.#confirma);
    if (n === f) return Promise.resolve(0);
    const filas = this.#estado.filas.slice();
    filas[i] = n;
    this.#fijar({ filas, fijas: new Set(this.#estado.fijas).add(id) });
    return this.#confirmar([n]);
  }

  /** Usa la primera sugerida en todas las filas que la piden con ≥ 70 % (o confirmada por ti). Devuelve cuántas cambió; `guardadas` resuelve cuántas confirmó. */
  usarSugeridas(): number {
    const cambiadas: FilaRevisada[] = [];
    const n = this.#actualizarFilas((f) => {
      if (!sugerenciaSegura(f)) return f;
      const c = elegirClave(f, f.resultado.top[0]?.code ?? null, this.#peligrosos, this.#confirma);
      if (c !== f) cambiadas.push(c);
      return c;
    });
    this.guardadas = this.#confirmar(cambiadas);
    return n;
  }

  /** Quita todas las claves elegidas (y regresa las confirmaciones de antes). Devuelve cuántas regresó. */
  deshacerCambios(): number {
    const regresadas: FilaRevisada[] = [];
    const n = this.#actualizarFilas((f) => {
      if (!f.elegida) return f;
      const c = elegirClave(f, null, this.#peligrosos);
      regresadas.push(c);
      return c;
    });
    this.guardadas = this.#confirmar(regresadas);
    return n;
  }

  /** Resultado de guardar las confirmaciones de la última acción en bloque. */
  guardadas: Promise<number> = Promise.resolve(0);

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
    this.#anteriores.clear();
    this.#fijar({ ...INICIAL });
  }
}

/** Cuenta de filas con una clave elegida por el usuario. */
export const contarElegidas = (filas: readonly FilaRevisada[]): number => filas.reduce((n, f) => n + (f.elegida ? 1 : 0), 0);

/** Estados con al menos una fila (para mostrar solo los filtros útiles). */
export const estadosPresentes = (conteo: Record<Estado, number>): Estado[] => (Object.keys(conteo) as Estado[]).filter((e) => conteo[e] > 0);
