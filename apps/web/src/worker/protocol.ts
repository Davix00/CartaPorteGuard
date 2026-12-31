/**
 * Contrato de mensajes entre la app y el Web Worker del catálogo.
 * La UI no usa estos tipos directamente: usa `CatalogoApi` (cliente.ts) o el
 * hook `useCatalogo()`.
 */
import type { Candidato, Clave, ConfirmacionExacta, DatosAutotransporte, DatosMercancias, DatosPeligrosos, DescripcionGeneral, ProductoReconocido, Resultado, VersionHoja } from '@ccp/engine';
import type { FilaInvalida } from '../features/confirmaciones/formato.ts';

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
  /** Uso que eligió la persona entre `general.usos`: solo salen claves de esa familia. */
  uso?: string;
}

/** Artículo de un lote. */
export interface EntradaLote {
  descripcion: string;
  /** Clave actual del artículo (opcional). Se evalúa siempre si `forzarClave`. */
  clave?: string;
}

export interface OpcionesLote {
  /** Candidatas que se evalúan por artículo (80 en «Lista completa», 5 en «XML»). */
  limite?: number;
  /** Candidatas que se devuelven en `top` (por omisión 3). */
  top?: number;
  /** Forzar la evaluación de la clave actual (por omisión `true`, como en «Lista completa»). */
  forzarClave?: boolean;
  /** Incluir `cabeza` (pieza principal según `headOf`), para detectar la misma pieza con claves distintas. */
  conCabeza?: boolean;
}

/** Resultado de un artículo del lote. */
export interface ResultadoLote {
  /** Pieza principal leída (`head` unido con espacios). */
  leido: string;
  /** Palabras útiles leídas (ya corregidas). Con `leido`, la lectura con la que el motor busca confirmaciones parecidas. */
  palabras: string[];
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
  /** Confirmaste una clave para esta misma descripción (va primero en `top`). */
  confirmada?: ConfirmacionExacta;
  /** Confirmaste una clave para esta descripción, pero ya no está en el catálogo: se ignoró. */
  confirmadaIgnorada?: ConfirmacionExacta;
  /** Producto conocido que nombra la descripción: qué es y sus claves. */
  producto?: ProductoReconocido;
  /** El SAT no tiene clave propia para el artículo: la sugerida es la más cercana. */
  aproximada?: true;
  /** La descripción no alcanza para saber qué es. Si ninguna palabra lo dice (`nada`), `top` va vacío. */
  general?: DescripcionGeneral;
}

/* ---------- Confirmaciones ---------- */

/** Guardar `clave` como la confirmada para `descripcion`, o borrar la confirmación con `null`. */
export interface CambioConfirmacion {
  descripcion: string;
  clave: string | null;
}

export interface ResultadoConfirmar {
  /** Clave que tenía cada descripción antes del cambio (`null` si no tenía), en el mismo orden: sirve para deshacer. */
  anteriores: (string | null)[];
  /** Cambios que no se aplicaron, con el motivo (clave con otro formato o que no está en el catálogo). */
  rechazados: { indice: number; motivo: string }[];
  /** Versión de las confirmaciones antes y después del cambio (para saber si hubo otros cambios en medio). */
  versionAntes: number;
  version: number;
}

/** Resumen de las confirmaciones guardadas (lo publica el worker en cada cambio). */
export interface EstadoConfirmaciones {
  /** Ya se leyeron las confirmaciones guardadas en este navegador. */
  cargadas: boolean;
  total: number;
  /** Aumenta con cada cambio (aquí o en otra pestaña): para volver a clasificar. */
  version: number;
  /** `false` si el navegador no deja guardarlas (modo privado, sin espacio): se pierden al cerrar. */
  persistente: boolean;
  /** Confirmaciones cuya clave ya no está en el catálogo cargado (se ignoran). */
  sinClaveVigente: number;
}

/** Fila del panel "Mis confirmaciones". */
export interface FilaConfirmacion {
  llave: string;
  descripcion: string;
  clave: string;
  fecha: number;
  /** Descripción SAT de la clave, o `null` si ya no está en el catálogo. */
  descripcionSat: string | null;
}

export interface PaginaConfirmaciones {
  /** Confirmaciones guardadas. */
  total: number;
  /** Las que coinciden con la búsqueda. */
  coincidencias: number;
  filas: FilaConfirmacion[];
}

/** Lo que trae un archivo antes de importarlo (se elige combinar o reemplazar después). */
export interface PrevioImportacion {
  /** Identifica la importación pendiente para `aplicarImportacion`. */
  ficha: number;
  nombre: string;
  formato: 'csv' | 'json';
  /** Válidas y únicas (si una descripción se repite en el archivo, cuenta la última). */
  validas: number;
  /** De las válidas, cuántas no tienes. */
  nuevas: number;
  /** Ya las tienes con la misma clave. */
  iguales: number;
  /** Ya las tienes con otra clave (se actualizarían). */
  actualizadas: number;
  /** Descripciones repetidas dentro del archivo. */
  repetidas: number;
  /** Filas que no se pueden importar, con su número de fila. */
  invalidas: FilaInvalida[];
  /** Confirmaciones que tienes ahora. */
  actuales: number;
}

export type ModoImportacion = 'combinar' | 'reemplazar';

export interface ResumenImportacion {
  modo: ModoImportacion;
  nombre: string;
  nuevas: number;
  actualizadas: number;
  /** Ya estaban con la misma clave (duplicadas). */
  iguales: number;
  repetidas: number;
  invalidas: FilaInvalida[];
  /** Con «reemplazar»: las que tenías y se borraron. */
  borradas: number;
  /** Confirmaciones después de importar. */
  total: number;
}

export interface ArchivoExportado {
  nombre: string;
  contenido: string;
  /** Tipo MIME. */
  tipo: string;
  cantidad: number;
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
  | { id: number; tipo: 'mercancias' }
  | { id: number; tipo: 'confirmar'; cambios: CambioConfirmacion[] }
  | { id: number; tipo: 'listarConfirmaciones'; busqueda: string; desde: number; cuantas: number }
  | { id: number; tipo: 'borrarConfirmaciones' }
  | { id: number; tipo: 'analizarImportacion'; texto: string; nombre: string }
  | { id: number; tipo: 'aplicarImportacion'; ficha: number; modo: ModoImportacion }
  | { id: number; tipo: 'exportarConfirmaciones'; formato: 'csv' | 'json' };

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
  confirmar: ResultadoConfirmar;
  listarConfirmaciones: PaginaConfirmaciones;
  borrarConfirmaciones: number;
  analizarImportacion: PrevioImportacion;
  aplicarImportacion: ResumenImportacion;
  exportarConfirmaciones: ArchivoExportado;
}

export type EtapaCarga = 'descargando' | 'indexando';

export type MensajeSalida =
  | { tipo: 'carga'; etapa: EtapaCarga; recibidos: number; total: number }
  | { tipo: 'listo'; info: InfoCatalogo }
  | { tipo: 'error-carga'; mensaje: string }
  | { tipo: 'avance'; id: number; hechos: number; total: number }
  | { tipo: 'confirmaciones'; estado: EstadoConfirmaciones }
  | { tipo: 'respuesta'; id: number; ok: true; resultado: unknown }
  | { tipo: 'respuesta'; id: number; ok: false; error: string; cancelado?: boolean };
