/**
 * Lógica del worker sin dependencias del navegador: se prueba en Node con los
 * JSON reales (servicio.test.ts).
 */
import { Clasificador, fold, type Clave, type DatosPeligrosos, type EntradaDiccionario, type FilaCatalogo, type Resultado } from '@ccp/engine';
import type { EntradaLote, MaterialPeligroso, OpcionesClasificar, OpcionesLote, ResultadoLote } from './protocol.ts';

/** Cada cuántos artículos el lote informa avance y cede el control (para poder cancelar). */
export const TAMANO_BLOQUE = 250;

export class Cancelado extends Error {
  constructor() {
    super('Operación cancelada');
    this.name = 'Cancelado';
  }
}

export class ServicioCatalogo {
  readonly motor: Clasificador;
  #peligrosos: DatosPeligrosos | null = null;
  #mpPlegado: [MaterialPeligroso, string][] = [];

  constructor(catalogo: readonly FilaCatalogo[], diccionario: readonly EntradaDiccionario[]) {
    this.motor = new Clasificador(catalogo, diccionario);
  }

  classify(descripcion: string, { limite = 8, forzar }: OpcionesClasificar = {}): Resultado {
    return this.motor.classify(descripcion, limite, forzar);
  }

  /** Clasifica un artículo de un lote (misma lógica que "Validar lista" / "Validar XML" del original). */
  clasificarArticulo(item: EntradaLote, { limite = 8, top = 3, forzarClave = true, conCabeza = false }: OpcionesLote = {}): ResultadoLote {
    const clave = item.clave?.trim() || '';
    const r = this.motor.classify(item.descripcion, limite, clave && forzarClave ? clave : undefined);
    const posicion = clave ? r.list.findIndex((x) => x.code === clave) : -1;
    const salida: ResultadoLote = {
      leido: r.head.join(' '),
      diccionario: r.dict,
      correcciones: r.fixes,
      top: r.list.slice(0, top),
      actual: clave ? { clave, enCatalogo: this.motor.lookup(clave), candidato: r.list[posicion] ?? null, posicion } : null,
    };
    if (conCabeza) salida.cabeza = this.motor.headOf(item.descripcion);
    return salida;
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
