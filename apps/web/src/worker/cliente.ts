/**
 * Cliente tipado del worker del catálogo (hilo principal).
 *
 * Todas las llamadas se pueden hacer desde el primer render: el worker las
 * atiende en cuanto termina de cargar los datos. En React usa `useCatalogo()`.
 */
import type { Clave, DatosAutotransporte, DatosMercancias, DatosPeligrosos, Resultado } from '@ccp/engine';
import type {
  ArchivoExportado,
  CambioConfirmacion,
  EntradaLote,
  EstadoConfirmaciones,
  EtapaCarga,
  InfoCatalogo,
  MaterialPeligroso,
  MensajeEntrada,
  MensajeSalida,
  ModoImportacion,
  OpcionesClasificar,
  OpcionesLote,
  PaginaConfirmaciones,
  Peticion,
  PrevioImportacion,
  ResultadoConfirmar,
  ResultadoLote,
  RespuestasPorTipo,
  ResumenImportacion,
} from './protocol.ts';

/** Estado de la carga inicial de datos. */
export type EstadoCarga =
  | { estado: 'cargando'; etapa: EtapaCarga; recibidos: number; total: number }
  | { estado: 'listo'; info: InfoCatalogo }
  | { estado: 'error'; mensaje: string };

export interface OpcionesLoteCliente extends OpcionesLote {
  /** Avance del lote (cada 250 artículos). */
  onProgress?: (hechos: number, total: number) => void;
  /** Cancela el lote; la promesa se rechaza con un `DOMException` "AbortError". */
  signal?: AbortSignal;
}

/** API del catálogo. Todas las funciones son asíncronas y corren en el worker. */
export interface CatalogoApi {
  /** Clasifica una descripción (top `limite`, 8 por omisión). */
  classify(descripcion: string, opciones?: OpcionesClasificar): Promise<Resultado>;
  /** Clasifica muchos artículos con avance y cancelación. */
  classifyMany(items: EntradaLote[], opciones?: OpcionesLoteCliente): Promise<ResultadoLote[]>;
  /** Busca una clave exacta en c_ClaveProdServCP (vigente). */
  lookup(clave: string): Promise<Clave | null>;
  /** Busca varias claves a la vez. */
  lookupMany(claves: string[]): Promise<Record<string, Clave | null>>;
  /** Pieza principal leída en cada descripción. */
  headOf(descripciones: string[]): Promise<string[]>;
  /** Busca en c_MaterialPeligroso por clave ONU o texto (40 por omisión). */
  buscarPeligrosos(texto: string, limite?: number): Promise<MaterialPeligroso[]>;
  /** c_MaterialPeligroso y c_TipoEmbalaje completos. */
  peligrosos(): Promise<DatosPeligrosos>;
  /** Catálogos de autotransporte (configuración vehicular, remolques, permisos, figuras). */
  autotransporte(): Promise<DatosAutotransporte>;
  /** Catálogos complementarios de mercancías (unidad de peso, régimen aduanero, …). */
  mercancias(): Promise<DatosMercancias>;
  /** Resumen de los datos cargados. */
  info(): Promise<InfoCatalogo>;

  /* Confirmaciones (descripción → clave), guardadas solo en este navegador. */

  /** Guarda (o con `clave: null` borra) confirmaciones; devuelve las claves anteriores para deshacer. */
  confirmar(cambios: CambioConfirmacion[]): Promise<ResultadoConfirmar>;
  /** Página del panel "Mis confirmaciones", filtrada por descripción o clave. */
  listarConfirmaciones(busqueda: string, desde: number, cuantas: number): Promise<PaginaConfirmaciones>;
  /** Borra todas; devuelve cuántas había. */
  borrarConfirmaciones(): Promise<number>;
  /** Lee y valida un archivo CSV o JSON sin importarlo todavía. */
  analizarImportacion(texto: string, nombre: string): Promise<PrevioImportacion>;
  /** Importa lo analizado: combinar con las tuyas o reemplazarlas. */
  aplicarImportacion(ficha: number, modo: ModoImportacion): Promise<ResumenImportacion>;
  /** Archivo CSV (`descripcion,clave`) o JSON con todas las confirmaciones. */
  exportarConfirmaciones(formato: 'csv' | 'json'): Promise<ArchivoExportado>;
}

type SinId<P> = P extends { id: number } ? Omit<P, 'id'> : never;

interface Pendiente {
  resolver(v: unknown): void;
  rechazar(e: unknown): void;
  onProgress?: ((hechos: number, total: number) => void) | undefined;
}

/** Cliente de un worker; lo crea `obtenerCatalogo()` una sola vez por pestaña del navegador. */
export class ClienteCatalogo implements CatalogoApi {
  #worker: Worker;
  #pendientes = new Map<number, Pendiente>();
  #siguiente = 1;
  #estado: EstadoCarga = { estado: 'cargando', etapa: 'descargando', recibidos: 0, total: 0 };
  #oyentes = new Set<() => void>();
  #inicio: MensajeEntrada;
  #confirmaciones: EstadoConfirmaciones = { cargadas: false, total: 0, version: 0, persistente: true, sinClaveVigente: 0 };

  constructor(worker: Worker, baseDatos: string, meta: { version: string; bytes: Record<string, number> }) {
    this.#worker = worker;
    this.#inicio = { tipo: 'iniciar', baseDatos, version: meta.version, bytes: meta.bytes };
    worker.addEventListener('message', (e: MessageEvent<MensajeSalida>) => this.#recibir(e.data));
    worker.addEventListener('error', (e) => this.#fijarEstado({ estado: 'error', mensaje: e.message || 'El proceso del catálogo se detuvo.' }));
    worker.postMessage(this.#inicio);
  }

  /* ---------- Estado de carga (para useSyncExternalStore) ---------- */

  get estado(): EstadoCarga {
    return this.#estado;
  }

  suscribir = (fn: () => void): (() => void) => {
    this.#oyentes.add(fn);
    return () => this.#oyentes.delete(fn);
  };

  obtenerEstado = (): EstadoCarga => this.#estado;

  /** Resumen de las confirmaciones (cambia de objeto con cada cambio). */
  obtenerConfirmaciones = (): EstadoConfirmaciones => this.#confirmaciones;

  /** Vuelve a intentar la carga después de un error. */
  reintentar(): void {
    if (this.#estado.estado !== 'error') return;
    this.#fijarEstado({ estado: 'cargando', etapa: 'descargando', recibidos: 0, total: 0 });
    this.#worker.postMessage(this.#inicio);
  }

  #fijarEstado(e: EstadoCarga) {
    this.#estado = e;
    for (const fn of this.#oyentes) fn();
  }

  #recibir(m: MensajeSalida) {
    switch (m.tipo) {
      case 'carga':
        this.#fijarEstado({ estado: 'cargando', etapa: m.etapa, recibidos: m.recibidos, total: m.total });
        return;
      case 'listo':
        this.#fijarEstado({ estado: 'listo', info: m.info });
        return;
      case 'error-carga':
        this.#fijarEstado({ estado: 'error', mensaje: m.mensaje });
        for (const p of this.#pendientes.values()) p.rechazar(new Error(m.mensaje));
        this.#pendientes.clear();
        return;
      case 'avance':
        this.#pendientes.get(m.id)?.onProgress?.(m.hechos, m.total);
        return;
      case 'confirmaciones':
        this.#confirmaciones = m.estado;
        for (const fn of this.#oyentes) fn();
        return;
      case 'respuesta': {
        const p = this.#pendientes.get(m.id);
        if (!p) return;
        this.#pendientes.delete(m.id);
        if (m.ok) p.resolver(m.resultado);
        else p.rechazar(m.cancelado ? new DOMException('Operación cancelada', 'AbortError') : new Error(m.error));
        return;
      }
    }
  }

  #pedir<T extends Peticion['tipo']>(
    peticion: SinId<Extract<Peticion, { tipo: T }>>,
    extra: { onProgress?: ((hechos: number, total: number) => void) | undefined; signal?: AbortSignal | undefined } = {},
  ): Promise<RespuestasPorTipo[T]> {
    const id = this.#siguiente++;
    return new Promise<RespuestasPorTipo[T]>((resolver, rechazar) => {
      if (extra.signal?.aborted) {
        rechazar(new DOMException('Operación cancelada', 'AbortError'));
        return;
      }
      this.#pendientes.set(id, { resolver: resolver as (v: unknown) => void, rechazar, onProgress: extra.onProgress });
      extra.signal?.addEventListener('abort', () => this.#worker.postMessage({ tipo: 'cancelar', id } satisfies MensajeEntrada), { once: true });
      this.#worker.postMessage({ ...peticion, id } as MensajeEntrada);
    });
  }

  /* ---------- API ---------- */

  classify(descripcion: string, opciones: OpcionesClasificar = {}) {
    return this.#pedir<'classify'>({ tipo: 'classify', descripcion, opciones });
  }

  classifyMany(items: EntradaLote[], { onProgress, signal, ...opciones }: OpcionesLoteCliente = {}) {
    return this.#pedir<'classifyMany'>({ tipo: 'classifyMany', items, opciones }, { onProgress, signal });
  }

  async lookup(clave: string) {
    const r = await this.#pedir<'lookup'>({ tipo: 'lookup', claves: [clave] });
    return r[clave] ?? null;
  }

  lookupMany(claves: string[]) {
    return this.#pedir<'lookup'>({ tipo: 'lookup', claves });
  }

  headOf(descripciones: string[]) {
    return this.#pedir<'headOf'>({ tipo: 'headOf', descripciones });
  }

  buscarPeligrosos(texto: string, limite = 40) {
    return this.#pedir<'buscarPeligrosos'>({ tipo: 'buscarPeligrosos', texto, limite });
  }

  peligrosos() {
    return this.#pedir<'peligrosos'>({ tipo: 'peligrosos' });
  }

  autotransporte() {
    return this.#pedir<'autotransporte'>({ tipo: 'autotransporte' });
  }

  mercancias() {
    return this.#pedir<'mercancias'>({ tipo: 'mercancias' });
  }

  info() {
    return this.#pedir<'info'>({ tipo: 'info' });
  }

  confirmar(cambios: CambioConfirmacion[]) {
    return this.#pedir<'confirmar'>({ tipo: 'confirmar', cambios });
  }

  listarConfirmaciones(busqueda: string, desde: number, cuantas: number) {
    return this.#pedir<'listarConfirmaciones'>({ tipo: 'listarConfirmaciones', busqueda, desde, cuantas });
  }

  borrarConfirmaciones() {
    return this.#pedir<'borrarConfirmaciones'>({ tipo: 'borrarConfirmaciones' });
  }

  analizarImportacion(texto: string, nombre: string) {
    return this.#pedir<'analizarImportacion'>({ tipo: 'analizarImportacion', texto, nombre });
  }

  aplicarImportacion(ficha: number, modo: ModoImportacion) {
    return this.#pedir<'aplicarImportacion'>({ tipo: 'aplicarImportacion', ficha, modo });
  }

  exportarConfirmaciones(formato: 'csv' | 'json') {
    return this.#pedir<'exportarConfirmaciones'>({ tipo: 'exportarConfirmaciones', formato });
  }
}

let unico: ClienteCatalogo | null = null;

/** Cliente único del catálogo (crea el worker la primera vez). */
export function obtenerCatalogo(): ClienteCatalogo {
  if (!unico) {
    const worker = new Worker(new URL('./catalogo.worker.ts', import.meta.url), { type: 'module', name: 'catalogo' });
    const baseDatos = new URL('data/', new URL(import.meta.env.BASE_URL, document.baseURI)).href;
    unico = new ClienteCatalogo(worker, baseDatos, __DATOS__);
  }
  return unico;
}
