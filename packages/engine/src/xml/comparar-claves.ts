/**
 * Qué relación hay entre la clave que trae el XML y la que sugiere el motor.
 *
 * Que el motor prefiera otra clave no significa que la del XML esté mal: puede
 * ser la general de la misma clase, la del sistema del vehículo al que va la
 * pieza u otra con la que el SAT describe lo mismo. Aquí se decide eso; las
 * reglas (reglas-mercancias.ts) solo avisan de «clave equivocada» con lo demás.
 */
import { literal, nombresPrincipales, plano } from '../classify/frases.ts';
import { STOP } from '../classify/normalize.ts';
import { clavesEquivalentes } from '../data/equivalentes.ts';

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
  ['25171700', /\b(?:frenos?|balatas?|rotochambers?|abs)\b/],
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
 * mangueras, conexiones y eléctrico. El aceite de motor no es una pieza del motor.
 */
const PIEZA = /^(?:25|26|31(?!2)|39|40|41)/;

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
  return dichaTalCual(actual, descripcion, pieza) ? 'valida' : 'distinta';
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
