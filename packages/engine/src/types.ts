/** Tipos de los archivos de datos generados por `npm run data` (apps/web/public/data). */

/** Valor de la columna "Material Peligroso" de c_ClaveProdServCP. */
export type BanderaMaterialPeligroso = '0' | '0,1' | '1';

/** Fila de `catalogo.json`: [clave, descripción, palabras similares, material peligroso]. */
export type FilaCatalogo = [clave: string, descripcion: string, similares: string, mp: string];

/** Entrada del diccionario experto (ver `src/data/diccionario.ts`). */
export interface EntradaDiccionario {
  /** Frases (raíces separadas por espacio) que identifican la pieza. */
  k: string[];
  /** Regex sobre el texto normalizado que anula la entrada. */
  n?: string;
  /** Reglas `[regex, clave]` según el contexto. */
  r?: [regex: string, clave: string][];
  /** Claves por defecto, en orden de preferencia. */
  d?: string[];
  /** Claves excluidas. */
  x?: string[];
  /** Sin regla que precise el tipo, las claves por defecto valen igual. */
  eq?: boolean;
  /** El catálogo no tiene clave propia para la pieza: `d` es la más cercana y el porcentaje se queda bajo. */
  dudosa?: boolean;
  /** `n` y las reglas miran también las medidas («2 pulg»), que normalmente se quitan antes de leer. */
  m?: boolean;
  /** Solo cuenta si el texto habla de un camión o sus partes (`vehiculo.ts`): la palabra también es otra cosa. */
  v?: boolean;
}

/** `peligrosos.json`: c_MaterialPeligroso (`mp`) y c_TipoEmbalaje (`emb`). */
export interface DatosPeligrosos {
  /** [clave ONU, descripción, clase o división]. */
  mp: [clave: string, descripcion: string, clase: string][];
  /** [clave de designación, descripción]. */
  emb: [clave: string, descripcion: string][];
}

/** Fila de c_ConfigAutotransporte. */
export interface ConfigAutotransporte {
  clave: string;
  descripcion: string;
  /** Número de ejes; `null` si el catálogo no lo especifica (grúas, carga especializada). */
  ejes: number | null;
  /** Número de llantas tal cual el catálogo (p. ej. "8 o 10"); vacío si no aplica. */
  llantas: string;
  /** Valores posibles de llantas como números (p. ej. [8, 10]). */
  llantasValores: number[];
  /** "0" no lleva remolque, "1" lo requiere, "0,1" es opcional. */
  remolque: '0' | '1' | '0,1';
}

/** Clave y descripción de un catálogo simple. */
export interface ClaveDescripcion {
  clave: string;
  descripcion: string;
}

/** Fila de c_TipoPermiso. */
export interface TipoPermiso extends ClaveDescripcion {
  /** Claves de c_CveTransporte a las que aplica (01 = autotransporte). */
  transporte: string[];
}

/** Fila de c_ClaveUnidadPeso. */
export interface UnidadPeso {
  clave: string;
  nombre: string;
  /** Columna "Bandera": Embalaje, Masa o Volumen. */
  bandera: string;
}

/** `autotransporte.json`: catálogos para validar el nodo Autotransporte y figuras de transporte. */
export interface DatosAutotransporte {
  configAutotransporte: ConfigAutotransporte[];
  subTipoRem: ClaveDescripcion[];
  tipoPermiso: TipoPermiso[];
  figuraTransporte: ClaveDescripcion[];
  parteTransporte: ClaveDescripcion[];
}

/** `mercancias.json`: catálogos complementarios para validar el nodo Mercancias. */
export interface DatosMercancias {
  claveUnidadPeso: UnidadPeso[];
  cveTransporte: ClaveDescripcion[];
  regimenAduanero: (ClaveDescripcion & { impoExpo: string })[];
  documentoAduanero: ClaveDescripcion[];
  tipoMateria: ClaveDescripcion[];
  sectorCofepris: ClaveDescripcion[];
  formaFarmaceutica: ClaveDescripcion[];
  condicionesEspeciales: ClaveDescripcion[];
}

/** Versión publicada por el SAT de una hoja del Excel de catálogos. */
export interface VersionHoja {
  version: string;
  revision: string;
  publicacion: string;
}

/** `meta.json`: versión de los datos y tamaños para la barra de carga. */
export interface DatosMeta {
  /** Hash corto del contenido de todos los JSON; se usa como `?v=` en las URL. */
  version: string;
  /** Nombre del archivo del SAT del que se generaron los datos. */
  fuente: string;
  /** Versión de c_ClaveProdServCP según el encabezado del Excel. */
  catalogo: VersionHoja;
  /** Conteos de filas. */
  conteos: {
    claves: number;
    reglasDiccionario: number;
    materialesPeligrosos: number;
    embalajes: number;
    configuraciones: number;
  };
  /** Tamaño en bytes (sin comprimir) de cada archivo, para mostrar el avance de descarga. */
  bytes: Record<string, number>;
}
