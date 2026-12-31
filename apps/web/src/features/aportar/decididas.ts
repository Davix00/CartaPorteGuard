/**
 * Descripciones para las que ya no se invita a aportar: la persona dijo «No, gracias» o ya la envió.
 * Vive solo en este navegador y guarda una huella, no la descripción: al borrar las confirmaciones o las
 * búsquedas recientes no queda aquí una copia legible.
 */
import { llaveConfirmacion } from '@ccp/engine';

export const CLAVE_DECIDIDAS = 'ccp-aportes';
/** Las más viejas se olvidan. */
export const MAX_DECIDIDAS = 2000;

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

/** Dos sumas FNV-1a de 32 bits con distinta semilla. No es un secreto: solo evita guardar el texto. */
export function huella(descripcion: string): string {
  const llave = llaveConfirmacion(descripcion);
  return [0x811c9dc5, 0x9747b28c]
    .map((semilla) => {
      let h = semilla;
      for (let i = 0; i < llave.length; i++) h = Math.imul(h ^ llave.charCodeAt(i), 0x01000193) >>> 0;
      return h.toString(36);
    })
    .join('.');
}

export class Decididas {
  /** Lo de esta visita, por si el navegador no deja guardar. */
  readonly #visita = new Set<string>();
  readonly #almacen: () => Almacen | null;

  constructor(almacen: () => Almacen | null) {
    this.#almacen = almacen;
  }

  #leer(): string[] {
    try {
      const d: unknown = JSON.parse(this.#almacen()?.getItem(CLAVE_DECIDIDAS) ?? '[]');
      return Array.isArray(d) ? d.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  tiene(descripcion: string): boolean {
    const h = huella(descripcion);
    return this.#visita.has(h) || this.#leer().includes(h);
  }

  agregar(...descripciones: string[]): void {
    const nuevas = descripciones.map(huella);
    for (const h of nuevas) this.#visita.add(h);
    try {
      this.#almacen()?.setItem(CLAVE_DECIDIDAS, JSON.stringify([...new Set([...this.#leer(), ...nuevas])].slice(-MAX_DECIDIDAS)));
    } catch {
      // Sin espacio o bloqueado: basta con recordarlo en esta visita.
    }
  }
}
