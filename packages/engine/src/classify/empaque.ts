/**
 * El empaque con el que empieza un texto, aunque venga mal escrito («tamvor»,
 * «caga», «uacal») o pegado a lo que sigue («Cajade»). Qué se hace con él lo
 * decide engine.ts.
 */
import { EMPAQUES, type Empaque } from '../data/empaques.ts';
import { sonidoFlojo } from './spelling.ts';

/** Cómo suena cada palabra de empaque, en singular y plural → como se escribe. */
const POR_SONIDO = new Map<string, string>();
/** «Bolsasellada», «cajamaster». */
const COMPUESTOS = new Map<string, string>();
/** Todas las palabras de empaque bien escritas: nunca se corrigen a otra cosa. */
export const PALABRAS_DE_EMPAQUE = new Set<string>();

const plural = (w: string) => (/[aeiou]$/.test(w) ? `${w}s` : `${w}es`);
for (const { palabras } of EMPAQUES) {
  const [primera = ''] = palabras;
  for (const w of [primera, plural(primera)]) {
    PALABRAS_DE_EMPAQUE.add(w);
    for (const s of sonidos(w)) if (!POR_SONIDO.has(s)) POR_SONIDO.set(s, w);
  }
  if (palabras.length > 1) for (const s of sonidos(palabras.join(''))) COMPUESTOS.set(s, palabras.join(' '));
}

/** Como suena y como sonaría sin las letras dobles: «rollo» = «royo», y «barrill» = «barril». */
function sonidos(w: string): string[] {
  return [sonidoFlojo(w), sonidoFlojo(w.replace(/(.)\1+/g, '$1'))];
}

const busca = (m: ReadonlyMap<string, string>, w: string) => {
  for (const s of sonidos(w)) {
    const x = m.get(s);
    if (x) return x;
  }
  return undefined;
};

/** La palabra de empaque que quisieron escribir. */
export const empaqueDe = (w: string): string | undefined => (PALABRAS_DE_EMPAQUE.has(w) ? w : busca(POR_SONIDO, w));

/** Primera palabra del texto ya separada: «cajade» → «caja de», «bolsasellada» → «bolsa sellada». */
export function separaEmpaque(w: string): string | undefined {
  const junto = busca(COMPUESTOS, w);
  if (junto) return junto;
  for (let i = w.indexOf('de', 3); i > 0; i = w.indexOf('de', i + 1)) {
    const e = empaqueDe(w.slice(0, i));
    // «cajadde»: la letra doble pudo ser la del «de».
    const resto = w.slice(i + 2);
    if (e && (!resto || resto.length > 2)) return resto ? `${e} de ${resto}` : `${e} de`;
    const f = w[i - 1] === 'd' ? empaqueDe(w.slice(0, i - 1)) : undefined;
    if (f && (!resto || resto.length > 2)) return resto ? `${f} de ${resto}` : `${f} de`;
  }
  for (const { palabras } of EMPAQUES) {
    const [, segunda] = palabras;
    if (!segunda || !w.endsWith('de')) continue;
    const e = busca(COMPUESTOS, w.slice(0, -2));
    if (e) return `${e} de`;
  }
  return undefined;
}

const sonidoDe = new Map<Empaque, string[]>(EMPAQUES.map((e) => [e, e.palabras.map((p) => sonidoFlojo(p))]));

/** El empaque que nombran estas palabras, desde la primera. */
export function empaqueAlInicio(ws: readonly string[]): Empaque | undefined {
  const primera = ws[0];
  if (!primera || !PALABRAS_DE_EMPAQUE.has(primera)) return undefined;
  return EMPAQUES.find((e) => e.palabras.every((p, i) => (i ? sonidoFlojo(ws[i] ?? '') === sonidoDe.get(e)?.[i] : primera === p || primera === plural(p))));
}

/** «Caja de herramientas»: lo que sigue dice para qué es la caja, no lo que trae. */
export const esSuyo = (envase: string, palabra: string): boolean => !!empaqueAlInicio([envase])?.suyo.has(palabra);
