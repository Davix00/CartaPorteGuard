/**
 * Dónde se guardan las confirmaciones: IndexedDB de este navegador (no se envían
 * a ningún lado). Si el navegador no lo permite (modo privado estricto, políticas,
 * sin espacio) se usa la memoria y `persistente` queda en `false`: funcionan
 * mientras la pestaña siga abierta.
 */
import type { ConfirmacionGuardada } from '@ccp/engine';

export interface AlmacenConfirmaciones {
  /** `true` si lo guardado sobrevive al cerrar el navegador. */
  readonly persistente: boolean;
  leer(): Promise<ConfirmacionGuardada[]>;
  /** Guarda (o actualiza) confirmaciones y borra llaves, en una sola transacción. */
  escribir(guardar: readonly ConfirmacionGuardada[], borrar: readonly string[]): Promise<void>;
  /** Reemplaza todo lo guardado. */
  reemplazar(lista: readonly ConfirmacionGuardada[]): Promise<void>;
}

const BASE = 'ccp-confirmaciones';
const TABLA = 'confirmaciones';

/** Almacén en memoria (pruebas y respaldo si IndexedDB no está disponible). */
export class AlmacenMemoria implements AlmacenConfirmaciones {
  readonly persistente = false;
  #datos = new Map<string, ConfirmacionGuardada>();

  async leer() {
    return [...this.#datos.values()];
  }

  async escribir(guardar: readonly ConfirmacionGuardada[], borrar: readonly string[]) {
    for (const l of borrar) this.#datos.delete(l);
    for (const c of guardar) this.#datos.set(c.llave, c);
  }

  async reemplazar(lista: readonly ConfirmacionGuardada[]) {
    this.#datos = new Map(lista.map((c) => [c.llave, c]));
  }
}

const promesa = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolver, rechazar) => {
    r.onsuccess = () => resolver(r.result);
    r.onerror = () => rechazar(r.error);
  });

function abrirBase(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(TABLA)) r.result.createObjectStore(TABLA, { keyPath: 'llave' });
    };
    r.onsuccess = () => resolver(r.result);
    r.onerror = () => rechazar(r.error);
    r.onblocked = () => rechazar(new Error('IndexedDB bloqueado por otra pestaña'));
  });
}

const esConfirmacion = (x: unknown): x is ConfirmacionGuardada => {
  const c = x as Partial<ConfirmacionGuardada> | null;
  return !!c && typeof c.llave === 'string' && typeof c.descripcion === 'string' && typeof c.clave === 'string' && typeof c.fecha === 'number';
};

class AlmacenIndexedDb implements AlmacenConfirmaciones {
  readonly persistente = true;
  readonly #db: IDBDatabase;

  constructor(db: IDBDatabase) {
    this.#db = db;
  }

  #transaccion(modo: IDBTransactionMode, fn: (t: IDBObjectStore) => void): Promise<void> {
    return new Promise((resolver, rechazar) => {
      const tx = this.#db.transaction(TABLA, modo);
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error ?? new Error('Transacción cancelada'));
      fn(tx.objectStore(TABLA));
    });
  }

  async leer() {
    const tx = this.#db.transaction(TABLA, 'readonly');
    const todas = await promesa(tx.objectStore(TABLA).getAll());
    return todas.filter(esConfirmacion);
  }

  escribir(guardar: readonly ConfirmacionGuardada[], borrar: readonly string[]) {
    return this.#transaccion('readwrite', (t) => {
      for (const l of borrar) t.delete(l);
      for (const c of guardar) t.put({ llave: c.llave, descripcion: c.descripcion, clave: c.clave, fecha: c.fecha });
    });
  }

  reemplazar(lista: readonly ConfirmacionGuardada[]) {
    return this.#transaccion('readwrite', (t) => {
      t.clear();
      for (const c of lista) t.put({ llave: c.llave, descripcion: c.descripcion, clave: c.clave, fecha: c.fecha });
    });
  }
}

/** Abre IndexedDB; si no se puede, regresa un almacén en memoria. */
export async function abrirAlmacen(): Promise<AlmacenConfirmaciones> {
  try {
    if (typeof indexedDB === 'undefined') return new AlmacenMemoria();
    return new AlmacenIndexedDb(await abrirBase());
  } catch {
    return new AlmacenMemoria();
  }
}
