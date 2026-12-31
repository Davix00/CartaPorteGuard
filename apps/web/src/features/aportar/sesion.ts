/**
 * Estado del aporte, fuera de React: cerrar el diálogo no borra lo escrito y un envío en curso termina
 * aunque se cierre. Vive en la memoria de la pestaña.
 */
import type { Clave } from '@ccp/engine';
import type { Entrega, ResultadoEnvio } from '../reportar/entrega.ts';
import { quitarPersonales } from '../reportar/personales.ts';
import type { Versiones } from '../reportar/reporte.ts';
import { ESPERA_ENVIO_MS } from '../reportar/sesion.ts';
import { componer, enLinea, validar, type EnCatalogo, type Errores, type Oferta } from './aporte.ts';
import type { Decididas } from './decididas.ts';

export type Buscar = (clave: string) => Promise<Clave | null>;

export interface EstadoAporte {
  abierto: boolean;
  oferta: Oferta | null;
  descripcion: string;
  clave: string;
  enCatalogo: EnCatalogo;
  /** Ya se intentó enviar: los errores se muestran y se corrigen mientras se escribe. */
  revisado: boolean;
  envio: { estado: 'listo' } | { estado: 'enviando' } | ResultadoEnvio;
}

const NUEVO: EstadoAporte = { abierto: false, oferta: null, descripcion: '', clave: '', enCatalogo: { estado: 'sin-buscar' }, revisado: false, envio: { estado: 'listo' } };

export class SesionAporte {
  #estado = NUEVO;
  readonly #oyentes = new Set<() => void>();
  readonly #entrega: Entrega;
  readonly #versiones: () => Versiones;
  readonly #decididas: Decididas;
  #buscar: Buscar = () => Promise.resolve(null);
  /** La última búsqueda de la clave en el catálogo; las anteriores ya no cuentan. */
  #busqueda: Promise<void> = Promise.resolve();
  #turno = 0;
  #desde = performance.now();

  constructor(entrega: Entrega, versiones: () => Versiones, decididas: Decididas) {
    this.#entrega = entrega;
    this.#versiones = versiones;
    this.#decididas = decididas;
  }

  readonly obtener = () => this.#estado;
  readonly suscribir = (fn: () => void) => {
    this.#oyentes.add(fn);
    return () => {
      this.#oyentes.delete(fn);
    };
  };

  #fijar(cambio: Partial<EstadoAporte>) {
    this.#estado = { ...this.#estado, ...cambio };
    for (const fn of this.#oyentes) fn();
  }

  /** Abre el diálogo. Si es el mismo aporte que se quedó a medias, o hay uno enviándose, sigue donde iba. */
  abrir(oferta: Oferta, buscar: Buscar) {
    this.#buscar = buscar;
    const { envio, oferta: previa } = this.#estado;
    const misma = JSON.stringify(oferta) === JSON.stringify(previa);
    if (envio.estado !== 'enviando' && (envio.estado === 'enviado' || !misma)) {
      this.#desde = performance.now();
      this.#fijar({ ...NUEVO, oferta, descripcion: oferta.texto });
      this.cambiarClave(oferta.clave);
    }
    this.#fijar({ abierto: true });
  }

  readonly cerrar = () => {
    if (this.#estado.abierto) this.#fijar({ abierto: false });
  };

  get #ocupada() {
    return this.#estado.envio.estado === 'enviando';
  }

  cambiarDescripcion(descripcion: string) {
    if (!this.#ocupada) this.#fijar({ descripcion });
  }

  quitarPersonales() {
    this.cambiarDescripcion(quitarPersonales(enLinea(this.#estado.descripcion)));
  }

  cambiarClave(clave: string) {
    if (this.#ocupada) return;
    const turno = ++this.#turno;
    const c = clave.trim();
    if (!/^\d{8}$/.test(c)) {
      this.#fijar({ clave, enCatalogo: { estado: 'sin-buscar' } });
      return;
    }
    this.#fijar({ clave, enCatalogo: { estado: 'buscando' } });
    this.#busqueda = this.#buscar(c).then(
      (r) => {
        if (turno === this.#turno) this.#fijar({ enCatalogo: r ? { estado: 'existe', desc: r.desc } : { estado: 'no-existe' } });
      },
      () => {
        if (turno === this.#turno) this.#fijar({ enCatalogo: { estado: 'fallo' } });
      },
    );
  }

  errores(): Errores {
    const { descripcion, clave, enCatalogo } = this.#estado;
    return validar(descripcion, clave, enCatalogo);
  }

  /** Lo que se enviará, tal cual. */
  texto(): string {
    const { descripcion, clave, oferta } = this.#estado;
    return oferta ? componer(descripcion, clave, oferta, this.#versiones()) : '';
  }

  /** Envía lo que está a la vista. Si algo falta no envía y devuelve los errores. `sitio` es el campo oculto. */
  async enviar(sitio = ''): Promise<Errores> {
    const { oferta, enCatalogo } = this.#estado;
    if (!oferta || this.#ocupada || this.#estado.envio.estado === 'enviado') return {};
    this.#fijar({ revisado: true });
    if (enCatalogo.estado === 'fallo') this.cambiarClave(this.#estado.clave);
    // Si se sigue escribiendo mientras se busca, cuenta la última clave.
    while (this.#estado.enCatalogo.estado === 'buscando') await this.#busqueda;
    if (this.#ocupada) return {};
    const errores = this.errores();
    if (Object.keys(errores).length) return errores;

    const { descripcion } = this.#estado;
    const texto = this.texto();
    this.#fijar({ envio: { estado: 'enviando' } });
    let r: ResultadoEnvio;
    try {
      r = await this.#entrega.enviar({ texto, sitio, ms: performance.now() - this.#desde }, AbortSignal.timeout(ESPERA_ENVIO_MS));
    } catch {
      r = { estado: 'fallo' };
    }
    if (r.estado === 'enviado') this.#decididas.agregar(oferta.texto, descripcion);
    this.#fijar({ envio: r });
    return {};
  }

  yaDecidida(descripcion: string): boolean {
    return this.#decididas.tiene(descripcion);
  }

  /** «No, gracias»: no se vuelve a ofrecer para esta descripción. */
  rechazar(descripcion: string) {
    this.#decididas.agregar(descripcion);
    this.#fijar({});
  }
}
