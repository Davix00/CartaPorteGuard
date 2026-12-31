/**
 * Qué relación hay entre la clave que trae el XML y la que sugiere el motor.
 *
 * Que el motor prefiera otra clave no significa que la del XML esté mal: puede
 * ser la general de la misma clase, la del sistema del vehículo al que va la
 * pieza u otra con la que el SAT describe lo mismo. Aquí se decide eso; las
 * reglas (reglas-mercancias.ts) solo avisan de «clave equivocada» con lo demás.
 * «Lista completa» usa la misma función, `juzgarClave`, para decir lo mismo.
 */
import { literal, nombresPrincipales, plano } from '../classify/frases.ts';
import { STOP } from '../classify/normalize.ts';
import { clavesEquivalentes } from '../data/equivalentes.ts';
import { hablaDeVehiculo } from '../data/vehiculo.ts';

/** Posible clave equivocada: la sugerida tiene al menos este porcentaje… */
export const UMBRAL_SUGERIDA = 75;
/** …y supera a la actual por al menos estos puntos del motor (o la actual no aparece entre las candidatas). */
export const VENTAJA_MINIMA = 8;
/** Candidatas entre las que se busca la clave actual. */
export const CANDIDATAS_COMPARADAS = 5;

/** Lo que se necesita de una clave: su descripción y sus palabras similares. */
export interface ClaveComparada {
  code: string;
  desc: string;
  sim?: string;
}

/** Los seis primeros dígitos: la clase del catálogo. */
const clase = (c: string) => c.slice(0, 6);
/** «25171700» es la general de su clase: vale para cualquiera de sus hijas. */
const esGeneral = (c: string) => c.endsWith('00');

/** ¿`hija` es una clave específica de la clase que `general` nombra completa? */
export const esHija = (hija: string, general: string): boolean => esGeneral(general) && hija !== general && clase(hija) === clase(general);

/**
 * Claves con las que se declara un sistema completo del vehículo y cómo lo
 * nombra la gente. «Manguera para cámara de freno» con la clave del sistema de
 * frenos es correcta aunque exista una de mangueras.
 */
const SISTEMAS: readonly (readonly [clave: string, palabras: RegExp])[] = [
  ['25171700', /\b(?:frenos?|balatas?|(?:roto|maxi)? ?chambers?|abs|manitas?|glad ?hands?)\b/],
  // «Líneas de freno»: la manita es la conexión con la que terminan en el remolque.
  ['25171716', /\b(?:manitas?|glad ?hands?)\b/],
  ['25171900', /\b(?:ruedas?|rin|rines|mazas?)\b/],
  ['25172000', /\b(?:suspension|muelles?|amortiguador(?:es)?|tirantes?)\b/],
  ['25172500', /\b(?:llantas?|neumaticos?)\b/],
  ['25172900', /\b(?:luz|luces|faros?|plafon(?:es)?|cuartos?|direccionales?|calaveras?|iluminacion)\b/],
  ['25173700', /\b(?:escapes?|mofles?|silenciador(?:es)?|emision(?:es)?|catalizador(?:es)?|def|adblue)\b/],
  ['25173800', /\b(?:transmision(?:es)?|diferencial(?:es)?|cardan(?:es)?|flechas?|ejes?)\b/],
  ['25174000', /\b(?:radiador(?:es)?|enfriamiento|refrigeracion|anticongelante)\b/],
  ['25174200', /\b(?:direccion|volantes?)\b/],
  ['25174400', /\b(?:cabina|tablero|interior(?:es)?|camarote)\b/],
  ['25174600', /\b(?:asientos?|butacas?)\b/],
  ['25191737', /\b(?:inflador(?:es)? automaticos?|mtis)\b/],
  ['26101700', /\b(?:motor|motores)\b/],
  ['26112000', /\b(?:clutch|embragues?)\b/],
];

/**
 * Lo que puede ser parte de un sistema: refacciones, tornillería, sellos,
 * mangueras, conexiones, neumática y eléctrico. El aceite de motor no es una pieza del motor.
 */
const PIEZA = /^(?:25|26|27(?:12|13)|31(?!2)|39|40|41)/;

/**
 * El texto dice ese sistema y no nombra otro antes: «llanta para eje de tracción»
 * habla primero de la llanta.
 */
function nombraElSistema(clave: string, texto: string): boolean {
  const suyo = SISTEMAS.find(([c]) => c === clave)?.[1].exec(texto);
  return !!suyo && SISTEMAS.every(([c, re]) => c === clave || (re.exec(texto)?.index ?? Infinity) >= suyo.index);
}

const nombre = (x: string): string => literal(plano(x)).t.join(' ');
const similares = (c: ClaveComparada): string[] => (c.sim ? c.sim.split(',') : []);

/**
 * Claves que son lo mismo: las de equivalentes.ts, las que se describen igual en
 * el mismo segmento y las hermanas cuyo similar es la descripción de la otra. En
 * segmentos distintos el mismo nombre suele ser otra cosa («ventilador»).
 */
export function sonSinonimas(a: ClaveComparada, b: ClaveComparada): boolean {
  if (clavesEquivalentes(a.code, b.code)) return true;
  if (a.code.slice(0, 2) !== b.code.slice(0, 2)) return false;
  const [x, y] = [nombre(a.desc), nombre(b.desc)];
  if (x === y) return true;
  return a.code.slice(0, 4) === b.code.slice(0, 4) && (similares(a).some((s) => nombre(s) === y) || similares(b).some((s) => nombre(s) === x));
}

const KIT = /^(?:kits?|paquetes?|juegos?|equipo) de repara/;

/** El texto trae completo el nombre de esa clave y es de lo que habla: «AMORTIGUADORES» en «Amortiguadores de choque». */
export function dichaTalCual(clave: ClaveComparada, texto: string, pieza: string): boolean {
  const cabeza = literal(plano(pieza)).t[0];
  if (!cabeza) return false;
  const t = ` ${literal(plano(texto)).t.join(' ')} `;
  return [clave.desc, ...similares(clave)].some((x) => {
    const p = plano(x);
    return nombresPrincipales(p, (r) => !STOP.has(r)).includes(cabeza) && t.includes(` ${literal(p).t.join(' ')} `);
  });
}

/** Tornillería, rodamientos, mangueras, válvulas, eléctrico e instrumentos: lo mismo para un camión que para otra máquina. */
const COMUN_A_MAQUINAS = /^(?:25(?!11|12|13|20)|26(?:10|11|12)|27(?:12|13)|31(?:15|16|17|18|26)|39(?:10|12)|40(?:14|15|16|17|18)|41)/;

/** «Radiador DE MOTOR», «tambor de FRENO»: no nombra el vehículo, pero sí en qué parte va. */
const PARTE_DE_VEHICULO = /\bfrenos?\b|\b(?:de|del|para|p)\W+(?:el |la )?(?:motor|suspension|transmision|direccion|escape)\b/;

/**
 * El nombre es igual pero no la cosa: el «radiador» de un camión no es el de
 * calefacción, su «tambor» no es un instrumento ni su «espejo» es un mueble. Pasa
 * cuando el texto habla de un vehículo, la sugerida es refacción y la clave
 * actual es de algo que no llevan los vehículos.
 */
function soloSeLlamaIgual(actual: string, sugerida: string, texto: string): boolean {
  return PIEZA.test(sugerida) && !COMUN_A_MAQUINAS.test(actual) && (hablaDeVehiculo(texto) || PARTE_DE_VEHICULO.test(texto));
}

export type RelacionClaves =
  /** La sugerida es una hija de la actual: la actual vale, pero hay una más precisa. */
  | 'mas-especifica'
  /** Las dos sirven: no hay nada que avisar. */
  | 'valida'
  /** Son cosas distintas. */
  | 'distinta';

/** Una mercancía con la clave que trae y las que sugiere el motor. */
export interface ClavesDeMercancia {
  descripcion: string;
  /** Pieza principal leída (`headOf`). */
  pieza: string;
  actual: ClaveComparada;
  /** Candidatas del motor, la mejor primero. */
  candidatas: readonly (ClaveComparada & { puntos: number })[];
}

/**
 * Compara la clave actual con la primera candidata.
 * @param ventaja Puntos desde los que una candidata le gana de verdad a otra.
 */
export function compararClaves({ descripcion, pieza, actual, candidatas }: ClavesDeMercancia, ventaja: number): RelacionClaves {
  const sugerida = candidatas[0];
  if (!sugerida || sugerida.code === actual.code) return 'valida';
  // «Kits de reparación de frenos» no precisa una pieza que no es un kit.
  if (esHija(sugerida.code, actual.code)) return KIT.test(plano(sugerida.desc)) && !/\bkits?\b|reparacion/.test(plano(descripcion)) ? 'valida' : 'mas-especifica';
  // Nunca una más general que la actual, tampoco si es ella la que empata con la primera.
  if (candidatas.some((c) => sugerida.puntos - c.puntos < ventaja && esHija(actual.code, c.code))) return 'valida';
  if (sonSinonimas(actual, sugerida)) return 'valida';
  if (PIEZA.test(sugerida.code) && nombraElSistema(actual.code, plano(descripcion))) return 'valida';
  return dichaTalCual(actual, descripcion, pieza) && !soloSeLlamaIgual(actual.code, sugerida.code, plano(descripcion)) ? 'valida' : 'distinta';
}

export type Veredicto =
  /** Hay que avisar: es otra cosa, o no es la que confirmó la persona. */
  | 'equivocada'
  /** Vale, pero la sugerida es una más precisa de su misma clase. */
  | 'mas-especifica'
  /** Es la sugerida o vale lo mismo que ella. */
  | 'valida'
  /** Es otra, pero queda a pocos puntos de la sugerida. */
  | 'cercana'
  /** El motor no está tan seguro de la sugerida como para decir nada de la actual. */
  | 'sin-certeza';

/** Lo que dijo el motor de una descripción (lo cumplen `ClasificacionXml` y `ResultadoLote`). */
export interface LecturaDeClave {
  descripcion: string;
  /** Pieza principal leída (`headOf`). */
  pieza: string;
  actual: ClaveComparada;
  /** Puntos de la clave actual, o `null` si no quedó entre las `CANDIDATAS_COMPARADAS`. */
  puntosActual: number | null;
  /** Primeras candidatas, la mejor primero. */
  top: readonly (ClaveComparada & { puntos: number; score: number })[];
  /** Clave que la persona confirmó para esta misma descripción. */
  confirmada?: string | null;
  /** No se sabe qué es, o el SAT no tiene clave propia: no hay con qué juzgar la actual. */
  sinJuicio?: boolean;
}

export interface Juicio {
  veredicto: Veredicto;
  /** Porcentaje con el que se decidió: el de la sugerida y, si la duda entre las dos primeras es solo de detalle, el de ambas. */
  confianza: number;
}

/** Qué decir de la clave actual. Es la única regla: la usan la revisión del XML y «Lista completa». */
export function juzgarClave({ descripcion, pieza, actual, puntosActual, top, confirmada, sinJuicio }: LecturaDeClave): Juicio {
  const [sugerida, segunda] = top;
  // «Rondana plana» o «Rondanas»: la duda es solo de detalle, así que cuentan juntas.
  const detalle = !!sugerida && !!segunda && segunda.code !== actual.code && (esHija(sugerida.code, segunda.code) || esHija(segunda.code, sugerida.code));
  const confianza = (sugerida?.score ?? 0) + (detalle ? segunda.score : 0);
  if (confirmada) return { veredicto: confirmada === actual.code ? 'valida' : 'equivocada', confianza };
  if (sinJuicio || !sugerida) return { veredicto: 'sin-certeza', confianza };
  const relacion = compararClaves({ descripcion, pieza, actual, candidatas: top }, VENTAJA_MINIMA);
  if (relacion === 'valida') return { veredicto: 'valida', confianza };
  if (relacion === 'mas-especifica') return { veredicto: confianza >= UMBRAL_SUGERIDA ? 'mas-especifica' : 'valida', confianza };
  if (puntosActual !== null && sugerida.puntos - puntosActual < VENTAJA_MINIMA) return { veredicto: 'cercana', confianza };
  return { veredicto: confianza >= UMBRAL_SUGERIDA ? 'equivocada' : 'sin-certeza', confianza };
}

/**
 * ¿Dos claves de la misma pieza se contradicen? No, si una es la general de la
 * otra, si son sinónimas o si alguna es la del sistema que nombra el texto.
 */
export function seContradicen(a: { descripcion: string; clave: ClaveComparada }, b: { descripcion: string; clave: ClaveComparada }): boolean {
  const [x, y] = [a.clave, b.clave];
  if (x.code === y.code || esHija(x.code, y.code) || esHija(y.code, x.code) || sonSinonimas(x, y)) return false;
  return !(
    (PIEZA.test(y.code) && nombraElSistema(x.code, plano(a.descripcion))) ||
    (PIEZA.test(x.code) && nombraElSistema(y.code, plano(b.descripcion)))
  );
}
