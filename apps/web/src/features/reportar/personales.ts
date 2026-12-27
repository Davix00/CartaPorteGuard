/**
 * Avisa de textos que parecen datos personales o de una empresa antes de enviar un reporte.
 * Solo reconoce lo que tiene un formato fijo: los nombres y las direcciones no se detectan, y
 * por eso la pantalla también pide revisarlos.
 */
export type TipoDato = 'curp' | 'rfc' | 'correo' | 'placa' | 'telefono';

export interface DatoPersonal {
  tipo: TipoDato;
  texto: string;
  inicio: number;
}

export const NOMBRE_DATO: Record<TipoDato, string> = {
  curp: 'una CURP',
  rfc: 'un RFC',
  correo: 'un correo',
  placa: 'una placa',
  telefono: 'un teléfono',
};

const FECHA = String.raw`\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])`;
/** Límites que cuentan los acentos y la ñ como letras (\b no lo hace). */
const patron = (cuerpo: string) => new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${cuerpo})(?![\p{L}\p{N}])`, 'giu');

/** En orden: lo que ya reconoció uno no lo vuelve a contar el siguiente. */
const PATRONES: readonly (readonly [TipoDato, RegExp])[] = [
  ['correo', /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/giu],
  ['curp', patron(String.raw`[A-Z]{4}${FECHA}[HMX][A-Z]{5}[A-Z0-9]\d`)],
  // Con o sin homoclave, y con guiones o espacios entre sus partes.
  ['rfc', patron(String.raw`[A-ZÑ&]{3,4}[ -]?${FECHA}(?:[ -]?[A-Z0-9]{2}[0-9A])?`)],
  [
    'placa',
    patron(
      [
        String.raw`\d{2}-?[A-Z]{2}-?\d[A-Z]`, // autotransporte federal
        String.raw`\d{3}-?[A-Z]{2}-?\d`,
        String.raw`[A-Z]{3}-?\d{3}-?[A-Z]`, // autos
        String.raw`[A-Z]{3}-?\d{2}-?\d{2}`,
        String.raw`[A-Z]{2}-?\d{2}-?\d{3}`, // camionetas y camiones
        String.raw`[A-Z]{2}-?\d{4}-?[A-Z]`,
      ].join('|'),
    ),
  ],
  // Cualquier otra, si el texto dice que es una placa: «placas: ABC 123 A».
  ['placa', /(?<=(?<!\p{L})placas?\s*(?:n[uú]mero|n[uú]m\.?|no\.?|es|son|:|#)?\s*:?\s*)[A-Z0-9]{2,7}(?:[ -][A-Z0-9]{1,4}){0,2}(?![\p{L}\p{N}])/giu],
  [
    'telefono',
    new RegExp(
      String.raw`(?<![\p{L}\p{N}.\-/])(?:(?:\+?52[ .-]?(?:1[ .-]?)?|0(?:1|44|45)[ .-]?)?` +
        String.raw`(?:\(?\d{2}\)?[ .-]?\d{4}[ .-]?\d{4}|\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}|\(?\d{3}\)?[ .-]\d{3}[ .-]\d{2}[ .-]\d{2}|\d{2}(?:[ .-]\d{2}){4})` +
        String.raw`|\+\d{1,3}(?:[ .-]?\d){8,12})(?![\p{L}\p{N}])`,
      'gu',
    ),
  ],
];

/** Una placa tiene de 5 a 7 letras y números, y al menos tres son números: «PLACA DE 14 MM» no lo es. */
const esPlaca = (s: string) => /^(?=.*[A-Z])(?=(?:.*\d){3})[A-Z0-9]{5,7}$/i.test(s.replace(/[ -]/g, ''));

/** Los identificadores de versión que agrega la propia herramienta: «abc1234» también tiene forma de placa. */
const PROPIOS = /(?<=^Versión de la herramienta: [\d.]+ \()[0-9a-f]{7}(?=\)$)|(?<=^Versión de los catálogos: .*, datos )[0-9a-f]{10}$/gm;

/** Lo que parece un dato personal, en el orden en que aparece y sin encimarse. */
export function buscarPersonales(texto: string): DatoPersonal[] {
  const hallados: DatoPersonal[] = [];
  const revisable = texto.replace(PROPIOS, (id) => ' '.repeat(id.length));
  for (const [tipo, re] of PATRONES)
    for (const m of revisable.matchAll(re)) {
      if (tipo === 'placa' && !esPlaca(m[0])) continue;
      const inicio = m.index;
      const fin = inicio + m[0].length;
      if (hallados.every((h) => fin <= h.inicio || inicio >= h.inicio + h.texto.length)) hallados.push({ tipo, texto: m[0], inicio });
    }
  return hallados.sort((a, b) => a.inicio - b.inicio);
}

export const DATO_QUITADO = '[dato quitado]';

/** El texto sin lo que parece un dato personal. */
export function quitarPersonales(texto: string): string {
  let r = texto;
  for (const d of buscarPersonales(texto).reverse()) r = r.slice(0, d.inicio) + DATO_QUITADO + r.slice(d.inicio + d.texto.length);
  return r;
}
