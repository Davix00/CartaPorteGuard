/**
 * Lógica del worker sin dependencias del navegador: se prueba en Node con los
 * JSON reales (servicio.test.ts).
 */
import {
  Clasificador,
  fold,
  IndiceConfirmaciones,
  llaveConfirmacion,
  type Clave,
  type ConfirmacionGuardada,
  type DatosPeligrosos,
  type EntradaDiccionario,
  type FilaCatalogo,
  type Resultado,
} from '@ccp/engine';
import { aCsv, aJson, leerConfirmaciones, nombreExportacion, type FilaInvalida } from '../features/confirmaciones/formato.ts';
import type {
  ArchivoExportado,
  CambioConfirmacion,
  EntradaLote,
  EstadoConfirmaciones,
  MaterialPeligroso,
  ModoImportacion,
  OpcionesClasificar,
  OpcionesLote,
  PaginaConfirmaciones,
  PrevioImportacion,
  ResultadoConfirmar,
  ResultadoLote,
  ResumenImportacion,
} from './protocol.ts';

/** Cada cuántos artículos el lote informa avance y cede el control (para poder cancelar). */
export const TAMANO_BLOQUE = 250;

export class Cancelado extends Error {
  constructor() {
    super('Operación cancelada');
    this.name = 'Cancelado';
  }
}

/** Cambios que el worker debe llevar al almacenamiento del navegador. */
export interface Persistir {
  /** Reemplazar todo lo guardado por esta lista. */
  reemplazar?: ConfirmacionGuardada[];
  guardar: ConfirmacionGuardada[];
  /** Llaves a borrar. */
  borrar: string[];
}

interface ImportacionPendiente {
  ficha: number;
  nombre: string;
  validas: { descripcion: string; clave: string; fecha?: number }[];
  repetidas: number;
  invalidas: FilaInvalida[];
}

export class ServicioCatalogo {
  readonly motor: Clasificador;
  /** Confirmaciones de la persona (descripción → clave), indexadas para el motor. */
  readonly confirmaciones: IndiceConfirmaciones;
  #peligrosos: DatosPeligrosos | null = null;
  #mpPlegado: [MaterialPeligroso, string][] = [];
  #version = 0;
  #recientes: ConfirmacionGuardada[] | null = null;
  #pendiente: ImportacionPendiente | null = null;
  #ficha = 0;

  constructor(catalogo: readonly FilaCatalogo[], diccionario: readonly EntradaDiccionario[]) {
    this.motor = new Clasificador(catalogo, diccionario);
    this.confirmaciones = new IndiceConfirmaciones(this.motor);
  }

  /** El índice solo se pasa al motor si hay confirmaciones (sin ellas, el resultado es el de siempre). */
  #indice(): IndiceConfirmaciones | undefined {
    return this.confirmaciones.size ? this.confirmaciones : undefined;
  }

  classify(descripcion: string, { limite = 8, forzar, uso }: OpcionesClasificar = {}): Resultado {
    return this.motor.classify(descripcion, limite, forzar, this.#indice(), undefined, uso);
  }

  /** Clasifica un artículo de un lote (misma lógica que «Lista completa» y «XML»). */
  clasificarArticulo(item: EntradaLote, { limite = 8, top = 3, forzarClave = true, conCabeza = false }: OpcionesLote = {}): ResultadoLote {
    const clave = item.clave?.trim() || '';
    const r = this.motor.classify(item.descripcion, limite, clave && forzarClave ? clave : undefined, this.#indice());
    const posicion = clave ? r.list.findIndex((x) => x.code === clave) : -1;
    const salida: ResultadoLote = {
      leido: r.head.join(' '),
      palabras: r.tokens,
      diccionario: r.dict,
      correcciones: r.fixes,
      top: r.general?.nivel === 'nada' ? [] : r.list.slice(0, top),
      actual: clave ? { clave, enCatalogo: this.motor.lookup(clave), candidato: r.list[posicion] ?? null, posicion } : null,
    };
    if (conCabeza) salida.cabeza = this.motor.headOf(item.descripcion);
    if (r.confirmada) salida.confirmada = r.confirmada;
    if (r.confirmadaIgnorada) salida.confirmadaIgnorada = r.confirmadaIgnorada;
    if (r.producto) salida.producto = r.producto;
    if (r.aproximada) salida.aproximada = r.aproximada;
    if (r.general) salida.general = r.general;
    return salida;
  }

  /* ---------- Confirmaciones ---------- */

  #cambio() {
    this.#version++;
    this.#recientes = null;
  }

  /** De la más reciente a la más antigua (se recalcula solo si cambian). */
  #lista(): ConfirmacionGuardada[] {
    this.#recientes ??= this.confirmaciones.lista();
    return this.#recientes;
  }

  /** Reemplaza las confirmaciones en memoria (al iniciar o si otra pestaña las cambió). */
  cargarConfirmaciones(lista: readonly ConfirmacionGuardada[]): void {
    this.confirmaciones.cargar(lista);
    this.#cambio();
  }

  estadoConfirmaciones(persistente: boolean): EstadoConfirmaciones {
    let sinClaveVigente = 0;
    for (const c of this.#lista()) if (!this.motor.lookup(c.clave)) sinClaveVigente++;
    return { cargadas: true, total: this.confirmaciones.size, version: this.#version, persistente, sinClaveVigente };
  }

  /** Motivo por el que una clave no se puede confirmar, o `null` si está bien. */
  #motivoClave(clave: string): string | null {
    if (!/^\d{8}$/.test(clave)) return `La clave «${clave}» no tiene 8 dígitos`;
    if (!this.motor.lookup(clave)) return `La clave ${clave} no está en el catálogo del SAT`;
    return null;
  }

  /** Guarda o borra confirmaciones. Devuelve las claves anteriores (para deshacer) y lo que hay que persistir. */
  confirmar(cambios: readonly CambioConfirmacion[], ahora = Date.now()): { resultado: ResultadoConfirmar; persistir: Persistir } {
    const resultado: ResultadoConfirmar = { anteriores: [], rechazados: [], versionAntes: this.#version, version: this.#version };
    const guardar = new Map<string, ConfirmacionGuardada>();
    const borrar = new Set<string>();
    cambios.forEach((c, indice) => {
      const llave = llaveConfirmacion(c.descripcion);
      const motivo = !llave ? 'Falta la descripción' : c.clave === null ? null : this.#motivoClave(c.clave);
      if (motivo) {
        resultado.anteriores.push(this.confirmaciones.obtener(c.descripcion)?.clave ?? null);
        resultado.rechazados.push({ indice, motivo });
        return;
      }
      resultado.anteriores.push(this.confirmaciones.fijar(c.descripcion, c.clave, ahora));
      const nueva = this.confirmaciones.obtener(c.descripcion);
      if (nueva) {
        guardar.set(llave, nueva);
        borrar.delete(llave);
      } else {
        borrar.add(llave);
        guardar.delete(llave);
      }
    });
    if (guardar.size || borrar.size) this.#cambio();
    resultado.version = this.#version;
    return { resultado, persistir: { guardar: [...guardar.values()], borrar: [...borrar] } };
  }

  /** Página del panel, filtrada por descripción o clave (sin acentos ni mayúsculas). */
  listarConfirmaciones(busqueda: string, desde = 0, cuantas = 50): PaginaConfirmaciones {
    const palabras = fold(busqueda).trim().split(/\s+/).filter(Boolean);
    const todas = this.#lista();
    const coinciden = palabras.length ? todas.filter((c) => palabras.every((p) => c.llave.includes(p) || c.clave.startsWith(p))) : todas;
    return {
      total: todas.length,
      coincidencias: coinciden.length,
      filas: coinciden.slice(desde, desde + cuantas).map((c) => ({ ...c, descripcionSat: this.motor.lookup(c.clave)?.desc ?? null })),
    };
  }

  /** Borra todas las confirmaciones. */
  borrarConfirmaciones(): { borradas: number; persistir: Persistir } {
    const borradas = this.confirmaciones.size;
    this.confirmaciones.vaciar();
    this.#cambio();
    return { borradas, persistir: { reemplazar: [], guardar: [], borrar: [] } };
  }

  /** Lee y valida un archivo; queda pendiente hasta `aplicarImportacion`. */
  analizarImportacion(texto: string, nombre: string): PrevioImportacion {
    const lectura = leerConfirmaciones(texto, nombre);
    const invalidas = [...lectura.invalidas];
    const unicas = new Map<string, { descripcion: string; clave: string; fecha?: number }>();
    let repetidas = 0;
    for (const f of lectura.filas) {
      const motivo = this.#motivoClave(f.clave);
      if (motivo) {
        invalidas.push({ fila: f.fila, motivo });
        continue;
      }
      const llave = llaveConfirmacion(f.descripcion);
      if (unicas.has(llave)) {
        repetidas++;
        unicas.delete(llave); // la última del archivo gana y queda en su lugar
      }
      unicas.set(llave, f.fecha === undefined ? { descripcion: f.descripcion, clave: f.clave } : { descripcion: f.descripcion, clave: f.clave, fecha: f.fecha });
    }
    invalidas.sort((a, b) => a.fila - b.fila);
    const validas = [...unicas.values()];
    let nuevas = 0;
    let iguales = 0;
    for (const v of validas) {
      const actual = this.confirmaciones.obtener(v.descripcion);
      if (!actual) nuevas++;
      else if (actual.clave === v.clave) iguales++;
    }
    this.#pendiente = { ficha: ++this.#ficha, nombre, validas, repetidas, invalidas };
    return {
      ficha: this.#ficha,
      nombre,
      formato: lectura.formato,
      validas: validas.length,
      nuevas,
      iguales,
      actualizadas: validas.length - nuevas - iguales,
      repetidas,
      invalidas,
      actuales: this.confirmaciones.size,
    };
  }

  /** Aplica la importación pendiente: combinar (agrega y actualiza) o reemplazar (borra las que tenías). */
  aplicarImportacion(ficha: number, modo: ModoImportacion, ahora = Date.now()): { resumen: ResumenImportacion; persistir: Persistir } {
    const p = this.#pendiente;
    if (!p || p.ficha !== ficha) throw new Error('Esa importación ya no está disponible. Vuelve a elegir el archivo.');
    this.#pendiente = null;
    // Sin fecha en el archivo, conserva su orden: la última fila es la más reciente.
    const conFecha = p.validas.map((v, i): ConfirmacionGuardada => ({
      llave: llaveConfirmacion(v.descripcion),
      descripcion: v.descripcion,
      clave: v.clave,
      fecha: v.fecha ?? ahora - p.validas.length + i,
    }));
    let nuevas = 0;
    let iguales = 0;
    let actualizadas = 0;
    const cambiadas: ConfirmacionGuardada[] = [];
    for (const c of conFecha) {
      const actual = this.confirmaciones.obtener(c.descripcion);
      if (!actual) nuevas++;
      else if (actual.clave === c.clave) iguales++;
      else actualizadas++;
      if (!actual || actual.clave !== c.clave) cambiadas.push(c);
    }
    const antes = this.confirmaciones.size;
    let persistir: Persistir;
    if (modo === 'reemplazar') {
      this.confirmaciones.cargar(conFecha);
      persistir = { reemplazar: this.confirmaciones.lista(), guardar: [], borrar: [] };
    } else {
      for (const c of cambiadas) this.confirmaciones.fijar(c.descripcion, c.clave, c.fecha);
      persistir = { guardar: cambiadas.map((c) => this.confirmaciones.obtener(c.descripcion) ?? c), borrar: [] };
    }
    this.#cambio();
    return {
      resumen: {
        modo,
        nombre: p.nombre,
        nuevas,
        actualizadas,
        iguales,
        repetidas: p.repetidas,
        invalidas: p.invalidas,
        borradas: modo === 'reemplazar' ? antes - iguales - actualizadas : 0,
        total: this.confirmaciones.size,
      },
      persistir,
    };
  }

  /** Archivo con todas las confirmaciones, de la más antigua a la más reciente. */
  exportarConfirmaciones(formato: 'csv' | 'json', ahora = Date.now()): ArchivoExportado {
    const lista = [...this.#lista()].reverse();
    return {
      nombre: nombreExportacion(formato, new Date(ahora)),
      contenido: formato === 'csv' ? aCsv(lista) : aJson(lista, ahora),
      tipo: formato === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8',
      cantidad: lista.length,
    };
  }

  /**
   * Clasifica un lote por bloques. Entre bloques llama a `alAvanzar` y cede el
   * control (`ceder`) para que el worker pueda recibir una cancelación.
   */
  async clasificarLote(
    items: readonly EntradaLote[],
    opciones: OpcionesLote,
    alAvanzar: (hechos: number, total: number) => void,
    cancelado: () => boolean,
    ceder: () => Promise<void> = () => new Promise((r) => setTimeout(r, 0)),
  ): Promise<ResultadoLote[]> {
    const out: ResultadoLote[] = [];
    for (let i = 0; i < items.length; i++) {
      out.push(this.clasificarArticulo(items[i] as EntradaLote, opciones));
      if ((i + 1) % TAMANO_BLOQUE === 0 && i + 1 < items.length) {
        alAvanzar(i + 1, items.length);
        await ceder();
        if (cancelado()) throw new Cancelado();
      }
    }
    alAvanzar(items.length, items.length);
    return out;
  }

  lookup(claves: readonly string[]): Record<string, Clave | null> {
    const out: Record<string, Clave | null> = {};
    for (const c of claves) out[c] = this.motor.lookup(c);
    return out;
  }

  headOf(descripciones: readonly string[]): string[] {
    return descripciones.map((d) => this.motor.headOf(d));
  }

  cargarPeligrosos(datos: DatosPeligrosos): void {
    this.#peligrosos = datos;
    this.#mpPlegado = datos.mp.map(([clave, descripcion, clase]) => [{ clave, descripcion, clase }, fold(descripcion)]);
  }

  get peligrosos(): DatosPeligrosos | null {
    return this.#peligrosos;
  }

  /** Busca en c_MaterialPeligroso por clave ONU o texto (sin acentos), como el original. */
  buscarPeligrosos(texto: string, limite = 40): MaterialPeligroso[] {
    const f = fold(texto).trim();
    const out: MaterialPeligroso[] = [];
    for (const [mp, desc] of this.#mpPlegado) {
      if (!f || mp.clave.includes(f) || desc.includes(f)) out.push(mp);
      if (out.length >= limite) break;
    }
    return out;
  }
}
