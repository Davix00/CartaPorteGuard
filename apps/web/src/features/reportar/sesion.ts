/**
 * Estado del reporte, fuera de React: lo comparten la sección y el diálogo, un clic fuera del diálogo
 * no borra lo escrito y un envío en curso termina aunque se cierre. Vive en la memoria de la pestaña;
 * nada se guarda en disco.
 */
import type { Entrega, ResultadoEnvio } from './entrega.ts';
import { componer, errorTexto, VACIO, validar, type Datos, type Versiones } from './reporte.ts';

export type Paso = 'datos' | 'revisar' | 'enviado';
export type EstadoEnvio = { estado: 'listo' } | { estado: 'enviando' } | Exclude<ResultadoEnvio, { estado: 'enviado' }>;

export interface EstadoReporte {
  /** El diálogo está abierto (la sección del menú no lo usa). */
  abierto: boolean;
  paso: Paso;
  datos: Datos;
  /** Ya se intentó continuar: los errores se muestran y se corrigen mientras se escribe. */
  revisado: boolean;
  /** Lo que se enviará, tal cual. */
  texto: string;
  /** Se volvió a armar el texto porque cambiaron los datos, y se perdió lo editado a mano. */
  rearmado: boolean;
  envio: EstadoEnvio;
}

/** Si no hay respuesta en este tiempo, el envío cuenta como fallido. */
export const ESPERA_ENVIO_MS = 20_000;

const NUEVO: Omit<EstadoReporte, 'abierto'> = { paso: 'datos', datos: VACIO, revisado: false, texto: '', rearmado: false, envio: { estado: 'listo' } };

export class SesionReporte {
  #estado: EstadoReporte = { ...NUEVO, abierto: false };
  readonly #oyentes = new Set<() => void>();
  readonly #entrega: Entrega;
  readonly #versiones: () => Versiones;
  readonly #espera: number;
  /** Con qué se abrió, para reconocer el mismo reporte al volver a abrirlo. */
  #inicial = '';
  /** Texto armado con los datos, antes de editarlo a mano. */
  #base = '';
  #desde = performance.now();

  constructor(entrega: Entrega, versiones: () => Versiones, espera = ESPERA_ENVIO_MS) {
    this.#entrega = entrega;
    this.#versiones = versiones;
    this.#espera = espera;
  }

  readonly obtener = () => this.#estado;
  readonly suscribir = (fn: () => void) => {
    this.#oyentes.add(fn);
    return () => {
      this.#oyentes.delete(fn);
    };
  };

  #fijar(cambio: Partial<EstadoReporte>) {
    this.#estado = { ...this.#estado, ...cambio };
    for (const fn of this.#oyentes) fn();
  }

  /**
   * Abre el diálogo con los datos de un resultado: empieza un reporte nuevo, salvo que sea el mismo
   * que se quedó a medias o que haya uno enviándose.
   */
  abrir(inicial: Partial<Datos>) {
    const { envio, paso } = this.#estado;
    if (envio.estado !== 'enviando' && (paso === 'enviado' || JSON.stringify(inicial) !== this.#inicial)) this.#nuevo(inicial);
    this.#fijar({ abierto: true });
  }

  /** Al salir de la sección o del diálogo: lo que está a medias se queda; lo ya enviado se olvida. */
  readonly salir = () => {
    if (this.#estado.paso === 'enviado') this.#nuevo();
  };

  #nuevo(inicial?: Partial<Datos>) {
    this.#desde = performance.now();
    this.#inicial = inicial ? JSON.stringify(inicial) : '';
    this.#base = '';
    this.#fijar({ ...NUEVO, datos: { ...VACIO, ...inicial } });
  }

  readonly cerrar = () => {
    if (!this.#estado.abierto) return;
    this.#fijar({ abierto: false });
    this.salir();
  };

  readonly otro = () => this.#nuevo();

  cambiar(cambio: Partial<Datos>) {
    this.#fijar({ datos: { ...this.#estado.datos, ...cambio } });
  }

  /** Pasa a revisar el texto si los datos están completos. */
  continuar(): boolean {
    const { datos, texto } = this.#estado;
    if (Object.keys(validar(datos)).length) {
      this.#fijar({ revisado: true });
      return false;
    }
    const base = componer(datos, this.#versiones());
    const igual = base === this.#base;
    const editado = texto !== this.#base;
    this.#base = base;
    this.#fijar({ paso: 'revisar', texto: igual ? texto : base, rearmado: !igual && editado, envio: { estado: 'listo' } });
    return true;
  }

  volver() {
    if (this.#estado.envio.estado !== 'enviando') this.#fijar({ paso: 'datos' });
  }

  editar(texto: string) {
    if (this.#estado.envio.estado !== 'enviando') this.#fijar({ texto, rearmado: false });
  }

  /** Envía el texto que está a la vista. Si falla, el texto se queda. `sitio` es el campo oculto. */
  async enviar(sitio = ''): Promise<void> {
    const { texto, envio, paso } = this.#estado;
    if (paso !== 'revisar' || envio.estado === 'enviando' || errorTexto(texto)) return;
    this.#fijar({ envio: { estado: 'enviando' } });
    let r: ResultadoEnvio;
    try {
      r = await this.#entrega.enviar({ texto: texto.trim(), sitio, ms: performance.now() - this.#desde }, AbortSignal.timeout(this.#espera));
    } catch {
      r = { estado: 'fallo' };
    }
    if (r.estado === 'enviado') this.#fijar({ paso: 'enviado', texto: '', datos: VACIO, envio: { estado: 'listo' } });
    else this.#fijar({ envio: r });
  }
}
