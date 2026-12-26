/**
 * Datos de permisos, grúas y pesos por configuración que comparten el validador
 * de XML y la pestaña Vehículo. Las fuentes y los enlaces están en el README de xml.
 */

const GRUA = /^(?:GPLUT|GPLAT)([A-D])$/;

/** Tipo (A a D) de una grúa de pluma o de plataforma; `null` si la clave no es de esas. */
export const tipoDeGrua = (clave: string): string | null => GRUA.exec(clave)?.[1] ?? null;

/** Las claves del servicio de grúas: no describen ejes ni admiten remolque. */
export const esGrua = (clave: string): boolean => clave === 'OTROSG' || GRUA.test(clave);

/** Permisos de los servicios de arrastre. Cuál de los dos toca lo dice el permiso, no el vehículo. */
export type PermisoGrua = 'TPAF12' | 'TPAF13';
export const esPermisoGrua = (permiso: string | null | undefined): permiso is PermisoGrua => permiso === 'TPAF12' || permiso === 'TPAF13';

/**
 * Permisos para mover mercancía de terceros que no son de arrastre (Reglamento de Autotransporte
 * Federal, arts. 6 y 39 a 41). Con una grúa se avisa solo si trae uno de estos.
 * Quedan fuera, por ser posibles o dudosos: privados (02, 07), gran peso (05, 06), especializada
 * de la frontera (11), grúas industriales (15), arrendadoras (16), traslado de nuevos (17, 18),
 * la autorización de fulls (19) y el local o estatal (TPXX00).
 */
export const PERMISOS_AJENOS_A_GRUA: ReadonlySet<string> = new Set(['TPAF01', 'TPAF03', 'TPAF04', 'TPAF08', 'TPAF09', 'TPAF10', 'TPAF14', 'TPAF20']);

/** Permiso sin materiales peligrosos → su equivalente en c_TipoPermiso que sí los nombra o los incluye. */
export const PERMISO_CON_PELIGROSOS: ReadonlyMap<string, string> = new Map([
  ['TPAF01', 'TPAF03'],
  ['TPAF02', 'TPAF07'],
  ['TPAF08', 'TPAF09'],
  // Carga especializada en la franja fronteriza: el art. 41 del Reglamento incluye ahí los peligrosos.
  ['TPAF10', 'TPAF11'],
]);

/** Permisos de gran peso, carga especializada o grúa industrial: los rige la NOM-040-SCT-2, no los topes de la NOM-012. */
export const PERMISOS_SIN_TOPE_NOM012: ReadonlySet<string> = new Set(['TPAF05', 'TPAF06', 'TPAF11', 'TPAF15']);

export interface RangoPeso {
  /** Peso bruto mínimo prudente, en toneladas: menos que eso no pesa ni vacío. */
  min: number;
  /** Peso bruto más alto que permite la NOM-012, en toneladas. */
  max: number;
}

/**
 * Tope de un full: tabla B-2 más 1.5 t por eje motriz y 1 t por eje de carga (NOM-012, 6.1.2.2).
 * El eje delantero no suma: T3S2R4 = 66.5 + 2 × 1.5 + 6 × 1 = 75.5.
 */
const full = (tabla: number, motrices: number, carga: number) => tabla + motrices * 1.5 + carga;

/**
 * Peso bruto vehicular creíble por configuración.
 *
 * Máximo: NOM-012-SCT-2-2017, tabla B-2, caminos ET y A (la columna más alta).
 * C3 usa 31 t, lo que el numeral 6.5.2.2.1.2 permite a una revolvedora de 3 ejes;
 * la tabla da 27.5 t a los demás.
 *
 * Mínimo: es un margen propio, no un límite legal. Es la mitad del peso promedio en vacío que midió
 * el Instituto Mexicano del Transporte (Documento Técnico 71), sin decimales: el promedio anual más
 * bajo de 2002 a 2016 (tabla 3.7) para C2, C3, T3S2, T3S3 y T3S2R4, y el de 2016 (tabla 2.9) para
 * T2S1 y T2S2. Las demás tienen pocas mediciones o ninguna y toman el de una configuración más
 * chica: T2S3 el de T2S2, un camión con remolque el del camión solo, un full el de su primer tramo.
 */
export const RANGO_PBV: ReadonlyMap<string, RangoPeso> = new Map<string, RangoPeso>([
  ['C2', { min: 2, max: 19 }],
  ['C3', { min: 3, max: 31 }],
  ['C2R2', { min: 2, max: 37.5 }],
  ['C2R3', { min: 2, max: 44.5 }],
  ['C3R2', { min: 3, max: 44.5 }],
  ['C3R3', { min: 3, max: 51.5 }],
  ['T2S1', { min: 5, max: 30 }],
  ['T2S2', { min: 6, max: 38 }],
  ['T2S3', { min: 6, max: 45.5 }],
  ['T3S1', { min: 5, max: 38.5 }],
  ['T3S2', { min: 8, max: 46.5 }],
  ['T3S3', { min: 9, max: 54 }],
  ['T2S1R2', { min: 5, max: full(47.5, 1, 3) }],
  ['T2S1R3', { min: 5, max: full(54.5, 1, 4) }],
  ['T2S2R2', { min: 6, max: full(54.5, 1, 4) }],
  ['T3S1R2', { min: 5, max: full(54.5, 2, 3) }],
  ['T3S1R3', { min: 5, max: full(60.5, 2, 4) }],
  ['T3S2R2', { min: 8, max: full(60.5, 2, 4) }],
  ['T3S2R3', { min: 8, max: full(63, 2, 5) }],
  ['T3S2R4', { min: 12, max: full(66.5, 2, 6) }],
  ['T2S2S2', { min: 6, max: full(51.5, 1, 4) }],
  ['T3S2S2', { min: 8, max: full(58.5, 2, 4) }],
  ['T3S3S2', { min: 9, max: full(60, 2, 5) }],
]);
