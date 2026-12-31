/** Tipos de la validación de XML (CFDI 4.0 con complemento Carta Porte 3.1). */
import type { DescripcionGeneral } from '../classify/general.ts';
import type { ProductoReconocido } from '../classify/engine.ts';

/** Nodo de XML ya leído, sin depender del DOM (igual en navegador y en Node). */
export interface NodoXml {
  /** Nombre local, sin prefijo (p. ej. "Mercancia"). */
  nombre: string;
  /** URI del espacio de nombres ('' si no tiene). */
  ns: string;
  /**
   * Atributos sin prefijo por nombre local; los que llevan prefijo (p. ej.
   * `xsi:schemaLocation`) van con su nombre completo. Las declaraciones `xmlns` se omiten.
   */
  atributos: Readonly<Record<string, string>>;
  hijos: NodoXml[];
}

/** Gravedad de un hallazgo. Coincide con los tonos de `<Badge>` de la app. */
export type Severidad = 'error' | 'advertencia' | 'info';

/** Parte del reporte donde aparece el hallazgo. */
export type Seccion = 'documento' | 'mercancias' | 'vehiculo';

/** Dónde está el problema dentro del XML. */
export interface Ubicacion {
  /** Ruta del nodo desde el complemento, p. ej. "Mercancias/Mercancia" o "Autotransporte/IdentificacionVehicular". */
  nodo: string;
  /** Atributo del nodo, si aplica. */
  atributo?: string;
  /** Número de mercancía (1 = primer nodo Mercancia) o de remolque (1 o 2). */
  renglon?: number;
}

/** Un problema (o una nota) encontrado en el XML, redactado para personal de oficina. */
export interface Hallazgo {
  /** Identificador estable de la regla (p. ej. "mp-falta-atributo"); sirve para pruebas y filtros. */
  regla: string;
  severidad: Severidad;
  seccion: Seccion;
  donde: Ubicacion;
  /** Qué está mal, en una frase. */
  titulo: string;
  /** Contexto: valores encontrados, catálogo, etc. */
  detalle?: string;
  /** Cómo corregirlo. */
  correccion: string;
  /** Código de la matriz de errores del SAT cuando el PAC lo rechaza (p. ej. "CP155"). */
  codigoSat?: string;
}

/** Persona (emisor o receptor) del comprobante. */
export interface PersonaCfdi {
  rfc: string | null;
  nombre: string | null;
}

/** Ubicación de origen o destino del complemento. */
export interface UbicacionCartaPorte {
  tipo: string | null;
  id: string | null;
  rfc: string | null;
  nombre: string | null;
  fecha: string | null;
  municipio: string | null;
  estado: string | null;
  codigoPostal: string | null;
  distancia: string | null;
}

/** Nodo `Mercancia` leído (valores tal cual el XML; `null` = el atributo no existe). */
export interface MercanciaXml {
  /** 1 = primer nodo Mercancia. */
  renglon: number;
  bienesTransp: string | null;
  descripcion: string | null;
  cantidad: string | null;
  claveUnidad: string | null;
  pesoEnKg: string | null;
  materialPeligroso: string | null;
  cveMaterialPeligroso: string | null;
  embalaje: string | null;
}

/** Nodo `Remolque` leído. */
export interface RemolqueXml {
  /** 1 o 2. */
  renglon: number;
  subTipoRem: string | null;
  placa: string | null;
}

/** Nodo `Autotransporte` leído. */
export interface AutotransporteXml {
  permSCT: string | null;
  numPermisoSCT: string | null;
  /** `null` si no existe el nodo IdentificacionVehicular. */
  identificacion: {
    configVehicular: string | null;
    pesoBrutoVehicular: string | null;
    placaVM: string | null;
    anioModeloVM: string | null;
  } | null;
  /** `null` si no existe el nodo Seguros. */
  seguros: {
    aseguraRespCivil: string | null;
    polizaRespCivil: string | null;
    aseguraMedAmbiente: string | null;
    polizaMedAmbiente: string | null;
    aseguraCarga: string | null;
    polizaCarga: string | null;
    primaSeguro: string | null;
  } | null;
  /** `null` si no existe el nodo Remolques; lista vacía si existe sin remolques. */
  remolques: RemolqueXml[] | null;
}

/** Figura del transporte (operador, propietario…). */
export interface FiguraXml {
  tipo: string | null;
  rfc: string | null;
  nombre: string | null;
  licencia: string | null;
}

/** Lo que interesa de un CFDI con complemento Carta Porte. */
export interface DocumentoCartaPorte {
  comprobante: {
    version: string | null;
    serie: string | null;
    folio: string | null;
    fecha: string | null;
    tipo: string | null;
    emisor: PersonaCfdi;
    receptor: PersonaCfdi;
  };
  cartaPorte: {
    version: string | null;
    idCCP: string | null;
    transpInternac: string | null;
    totalDistRec: string | null;
  };
  ubicaciones: UbicacionCartaPorte[];
  /** Atributos del nodo Mercancias; `null` si no existe. */
  totales: { numTotalMercancias: string | null; pesoBrutoTotal: string | null; unidadPeso: string | null } | null;
  mercancias: MercanciaXml[];
  autotransporte: AutotransporteXml | null;
  /** Otros medios de transporte presentes (TransporteMaritimo, TransporteAereo, TransporteFerroviario). */
  otrosTransportes: string[];
  /** `null` si no existe el nodo FiguraTransporte. */
  figuras: FiguraXml[] | null;
}

/** Resultado de leer el texto de un XML. */
export type LecturaDocumento = { ok: true; documento: DocumentoCartaPorte } | { ok: false; error: string; detalle?: string };

/** Fila de c_ClaveProdServCP que necesita la validación (`Clave` del motor la cumple). */
export interface ClaveXml {
  code: string;
  desc: string;
  /** Palabras similares del catálogo. */
  sim?: string;
  mp: string;
}

/**
 * Clasificación de una mercancía. Es un subconjunto de `ResultadoLote` del worker
 * (`classifyMany(items, { limite: 5, forzarClave: false, conCabeza: true })`) y de
 * lo que devuelve `clasificarMercancias()`.
 */
export interface ClasificacionXml {
  /** Mejores candidatas, de mayor a menor compatibilidad. */
  top: readonly { code: string; desc: string; sim?: string; score: number; puntos: number; mp: string }[];
  /** La clave actual entre las candidatas evaluadas (`candidato` null si no quedó entre ellas). */
  actual: { candidato: { score: number; puntos: number } | null } | null;
  /** Pieza principal leída en la descripción (`headOf`). */
  cabeza?: string;
  /** Clave que la persona confirmó; manda si fue para esta misma descripción (`por: 'texto'`). */
  confirmada?: { clave: string; por: 'texto' | 'palabras' };
  /** Producto conocido que nombra la descripción, si está en productos-conocidos.ts. */
  producto?: ProductoReconocido;
  /** El catálogo no tiene clave propia para el artículo. */
  aproximada?: true;
  /** La descripción no alcanza para saber qué es. */
  general?: DescripcionGeneral;
}

/** Catálogos que usa la validación. */
export interface CatalogosXml {
  /** c_ClaveProdServCP: fila por clave (`null` si no existe o no está vigente). Ver `clavesDe()`. */
  claves: Readonly<Record<string, ClaveXml | null>>;
  /** c_MaterialPeligroso y c_TipoEmbalaje. */
  peligrosos: { mp: readonly (readonly [string, string, string])[]; emb: readonly (readonly [string, string])[] };
  /** c_ConfigAutotransporte, c_SubTipoRem y c_TipoPermiso. */
  autotransporte: {
    configAutotransporte: readonly { clave: string; descripcion: string; remolque: string }[];
    subTipoRem: readonly { clave: string; descripcion: string }[];
    tipoPermiso: readonly { clave: string; descripcion: string; transporte: readonly string[] }[];
  };
}

/** Conteos para el resumen. */
export interface ResumenValidacion {
  errores: number;
  advertencias: number;
  notas: number;
  /** Nodos Mercancia en el XML. */
  mercancias: number;
  /** Mercancías sin errores ni advertencias. */
  mercanciasSinObservaciones: number;
  /** Suma de PesoEnKg (las que tienen un número válido). */
  pesoMercanciasKg: number;
  /** Estado general: error si hay errores, advertencia si solo hay advertencias, ok si no hay nada. */
  estado: 'ok' | 'advertencia' | 'error';
}

/** Resultado de validar un documento. */
export interface ValidacionXml {
  documento: DocumentoCartaPorte;
  hallazgos: Hallazgo[];
  resumen: ResumenValidacion;
}
