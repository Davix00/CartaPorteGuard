/**
 * Contrato de mensajes entre la app y el Web Worker del catálogo.
 * La UI no usa estos tipos directamente: usa `CatalogoApi` (cliente.ts) o el
 * hook `useCatalogo()`.
 */
import type { Candidato, Clave, DatosAutotransporte, DatosMercancias, DatosPeligrosos, Resultado, VersionHoja } from '@ccp/engine';

/* ---------- Tipos de la API ---------- */

/** Resumen de los datos cargados. */
export interface InfoCatalogo {
  /** Claves vigentes de c_ClaveProdServCP. */
  claves: number;
  /** Entradas del diccionario experto. */
  reglas: number;
  /** Versión de los datos (hash). */
  version: string;
  /** Versión publicada por el SAT. */
  catalogoSat: VersionHoja;
  /** Milisegundos que tomó descargar e indexar. */
  msCarga: number;
  /** `true` si los datos salieron de la caché del navegador. */
  desdeCache: boolean;
}

export interface OpcionesClasificar {
  /** Máximo de candidatas (por omisión 8, como el original). */
  limite?: number;
  /** Clave(s) que siempre se evalúan (p. ej. la clave actual del artículo). */
  forzar?: string | string[];
}

/** Artículo de un lote. */
export interface EntradaLote {
  descripcion: string;
  /** Clave actual del artículo (opcional). Se evalúa siempre si `forzarClave`. */
  clave?: string;
}

export interface OpcionesLote {
  /** Candidatas que se evalúan por artículo (80 en "Validar lista", 5 en "Validar XML"). */
  limite?: number;
  /** Candidatas que se devuelven en `top` (por omisión 3). */
  top?: number;
  /** Forzar la evaluación de la clave actual (por omisión `true`, como "Validar lista"). */
  forzarClave?: boolean;
  /** Incluir `cabeza` (pieza principal según `headOf`), para detectar la misma pieza con claves distintas. */
  conCabeza?: boolean;
}

/** Resultado de un artículo del lote. */
export interface ResultadoLote {
  /** Pieza principal leída (`head` unido con espacios). */
  leido: string;
  /** `true` si la reconoció el diccionario experto. */
  diccionario: boolean;
  /** Correcciones de ortografía aplicadas. */
  correcciones: [string, string][];
  /** Primeras `top` candidatas. */
  top: Candidato[];
  /** Clave actual: su fila en el catálogo y su puntaje entre las `limite` candidatas. */
  actual: {
    clave: string;
    /** Fila del catálogo, o `null` si la clave no existe o no está vigente. */
    enCatalogo: Clave | null;
    /** La candidata con esa clave, o `null` si no quedó entre las `limite` (compatibilidad 0). */
    candidato: Candidato | null;
    /** Posición entre las `limite` candidatas (0 = sugerida), −1 si no aparece. */
    posicion: number;
  } | null;
  /** Pieza principal según `headOf` (solo con `conCabeza`). */
  cabeza?: string;
}

/** Fila de c_MaterialPeligroso. */
export interface MaterialPeligroso {
  clave: string;
  descripcion: string;
  clase: string;
}

/* ---------- Mensajes ---------- */

export type Peticion =
  | { id: number; tipo: 'info' }
  | { id: number; tipo: 'classify'; descripcion: string; opciones: OpcionesClasificar }
  | { id: number; tipo: 'classifyMany'; items: EntradaLote[]; opciones: OpcionesLote }
  | { id: number; tipo: 'lookup'; claves: string[] }
  | { id: number; tipo: 'headOf'; descripciones: string[] }
  | { id: number; tipo: 'buscarPeligrosos'; texto: string; limite: number }
  | { id: number; tipo: 'peligrosos' }
  | { id: number; tipo: 'autotransporte' }
  | { id: number; tipo: 'mercancias' };

export type MensajeEntrada =
  | { tipo: 'iniciar'; baseDatos: string; version: string; bytes: Record<string, number> }
  | { tipo: 'cancelar'; id: number }
  | Peticion;

export interface RespuestasPorTipo {
  info: InfoCatalogo;
  classify: Resultado;
  classifyMany: ResultadoLote[];
  lookup: Record<string, Clave | null>;
  headOf: string[];
  buscarPeligrosos: MaterialPeligroso[];
  peligrosos: DatosPeligrosos;
  autotransporte: DatosAutotransporte;
  mercancias: DatosMercancias;
}

export type EtapaCarga = 'descargando' | 'indexando';

export type MensajeSalida =
  | { tipo: 'carga'; etapa: EtapaCarga; recibidos: number; total: number }
  | { tipo: 'listo'; info: InfoCatalogo }
  | { tipo: 'error-carga'; mensaje: string }
  | { tipo: 'avance'; id: number; hechos: number; total: number }
  | { tipo: 'respuesta'; id: number; ok: true; resultado: unknown }
  | { tipo: 'respuesta'; id: number; ok: false; error: string; cancelado?: boolean };
