/**
 * Lectura de XML sin dependencias.
 *
 * - En el navegador usa `DOMParser` (nativo y robusto).
 * - Donde no existe (Node, Vitest, Web Worker) usa un lector propio y estricto,
 *   suficiente para CFDI: elementos, atributos, espacios de nombres, comentarios,
 *   CDATA e instrucciones de proceso. No admite DTD (los CFDI no las usan y así
 *   no hay entidades externas ni expansiones).
 *
 * Ambos producen el mismo árbol `NodoXml` (solo elementos y atributos).
 */
import type { NodoXml } from './tipos.ts';

/** Resultado de leer un texto XML. */
export type LecturaXml = { ok: true; raiz: NodoXml } | { ok: false; error: string; linea?: number };

export interface OpcionesLectura {
  /** Forzar (`true`) o evitar (`false`) `DOMParser`. Por omisión se usa si existe. */
  usarDom?: boolean;
}

/** Lee un texto XML y devuelve su árbol de elementos, o un error en español. */
export function parsearXml(texto: string, { usarDom }: OpcionesLectura = {}): LecturaXml {
  const limpio = texto.replace(/^\uFEFF/, '').trim();
  if (!limpio) return { ok: false, error: 'El texto está vacío.' };
  const Dom = (globalThis as { DOMParser?: ConstructorDomParser }).DOMParser;
  if (usarDom ?? Boolean(Dom)) {
    if (!Dom) return { ok: false, error: 'Este entorno no tiene DOMParser.' };
    return conDom(Dom, limpio);
  }
  try {
    return { ok: true, raiz: parsearXmlSinDom(limpio) };
  } catch (e) {
    if (e instanceof ErrorXml) return { ok: false, error: e.message, linea: e.linea };
    throw e;
  }
}

/* ------------------------------------------------------------------ */
/* DOMParser (navegador). Tipos mínimos: el motor no depende de lib.dom. */

interface AtributoDom {
  name: string;
  localName: string;
  prefix: string | null;
  value: string;
}
interface ElementoDom {
  localName: string;
  namespaceURI: string | null;
  attributes: ArrayLike<AtributoDom>;
  children: ArrayLike<ElementoDom>;
}
interface DocumentoDom {
  documentElement: ElementoDom | null;
  getElementsByTagName(nombre: string): ArrayLike<{ textContent: string | null }>;
}
type ConstructorDomParser = new () => { parseFromString(texto: string, tipo: string): DocumentoDom };

function conDom(Dom: ConstructorDomParser, texto: string): LecturaXml {
  const doc = new Dom().parseFromString(texto, 'application/xml');
  const fallo = doc.getElementsByTagName('parsererror')[0];
  if (fallo || !doc.documentElement) {
    const msg = fallo?.textContent ?? '';
    const linea = /line (\d+)/i.exec(msg)?.[1] ?? /l[ií]nea (\d+)/i.exec(msg)?.[1];
    return linea
      ? { ok: false, error: `El texto no es un XML válido (revisa la línea ${linea}).`, linea: Number(linea) }
      : { ok: false, error: 'El texto no es un XML válido.' };
  }
  return { ok: true, raiz: desdeDom(doc.documentElement) };
}

function desdeDom(el: ElementoDom): NodoXml {
  const atributos: Record<string, string> = {};
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i] as AtributoDom;
    if (a.name === 'xmlns' || a.prefix === 'xmlns') continue;
    atributos[a.prefix ? a.name : a.localName] = a.value;
  }
  const hijos: NodoXml[] = [];
  for (let i = 0; i < el.children.length; i++) hijos.push(desdeDom(el.children[i] as ElementoDom));
  return { nombre: el.localName, ns: el.namespaceURI ?? '', atributos, hijos };
}

/* ------------------------------------------------------------------ */
/* Lector propio (sin DOM). */

/** Error de sintaxis con su posición (línea y columna desde 1). */
export class ErrorXml extends Error {
  readonly linea: number;
  readonly columna: number;
  constructor(mensaje: string, linea: number, columna: number) {
    super(`El texto no es un XML válido: ${mensaje} (línea ${linea}).`);
    this.name = 'ErrorXml';
    this.linea = linea;
    this.columna = columna;
  }
}

const NOMBRE = /[A-Za-z_À-￿][\w.\-:·À-￿]*/y;
const ENTIDADES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const XMLNS = 'http://www.w3.org/2000/xmlns/';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';

interface Abierto {
  qname: string;
  nodo: NodoXml;
  ambito: Map<string, string>;
}

/** Lee un XML con el lector propio. Lanza `ErrorXml` si la sintaxis no es válida. */
export function parsearXmlSinDom(texto: string): NodoXml {
  const s = texto.replace(/^\uFEFF/, '');
  let i = 0;
  let raiz: NodoXml | null = null;
  const pila: Abierto[] = [];
  const raizAmbito = new Map<string, string>([['xml', XML_NS], ['xmlns', XMLNS]]);

  const fallar = (msg: string, pos = i): never => {
    const antes = s.slice(0, pos);
    const linea = (antes.match(/\n/g)?.length ?? 0) + 1;
    throw new ErrorXml(msg, linea, pos - antes.lastIndexOf('\n'));
  };
  const hasta = (fin: string, que: string): number => {
    const j = s.indexOf(fin, i);
    if (j < 0) fallar(`falta cerrar ${que}`);
    return j;
  };
  const nombre = (): string => {
    NOMBRE.lastIndex = i;
    const m = NOMBRE.exec(s);
    if (!m) fallar('se esperaba un nombre de etiqueta o atributo');
    i += (m as RegExpExecArray)[0].length;
    return (m as RegExpExecArray)[0];
  };
  const espacios = () => {
    while (i < s.length && /\s/.test(s[i] as string)) i++;
  };
  const decodificar = (v: string, pos: number): string =>
    v.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);|&/g, (todo, ent: string | undefined) => {
      if (!ent) return fallar('"&" suelto; escríbelo como &amp;', pos);
      if (ent[0] === '#') {
        const cp = ent[1] === 'x' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
        if (!Number.isFinite(cp) || cp > 0x10ffff) return fallar(`referencia de carácter inválida ${todo}`, pos);
        return String.fromCodePoint(cp);
      }
      const r = ENTIDADES[ent];
      return r ?? fallar(`entidad desconocida ${todo}`, pos);
    });
  const resolver = (qname: string, ambito: Map<string, string>, esAtributo: boolean, pos: number): { local: string; ns: string; prefijo: string } => {
    const k = qname.indexOf(':');
    if (k < 0) return { local: qname, ns: esAtributo ? '' : (ambito.get('') ?? ''), prefijo: '' };
    const prefijo = qname.slice(0, k);
    const local = qname.slice(k + 1);
    if (!local || local.includes(':')) fallar(`nombre inválido "${qname}"`, pos);
    const ns = ambito.get(prefijo);
    if (ns === undefined) fallar(`el prefijo "${prefijo}" no está declarado`, pos);
    return { local, ns: ns as string, prefijo };
  };

  while (i < s.length) {
    const lt = s.indexOf('<', i);
    const texto = lt < 0 ? s.slice(i) : s.slice(i, lt);
    if (texto.trim()) {
      if (!pila.length) fallar(raiz ? 'hay texto después del elemento raíz' : 'hay texto antes del elemento raíz');
      decodificar(texto, i);
    }
    if (lt < 0) break;
    i = lt;

    if (s.startsWith('<?', i)) {
      i = hasta('?>', 'una instrucción <? … ?>') + 2;
    } else if (s.startsWith('<!--', i)) {
      i = hasta('-->', 'un comentario <!-- … -->') + 3;
    } else if (s.startsWith('<![CDATA[', i)) {
      if (!pila.length) fallar('CDATA fuera del elemento raíz');
      i = hasta(']]>', 'una sección CDATA') + 3;
    } else if (s.startsWith('<!DOCTYPE', i)) {
      const fin = hasta('>', 'la declaración DOCTYPE');
      if (s.slice(i, fin).includes('[')) fallar('no se admiten declaraciones DTD internas');
      i = fin + 1;
    } else if (s.startsWith('</', i)) {
      const pos = i;
      i += 2;
      const qname = nombre();
      espacios();
      if (s[i] !== '>') fallar(`etiqueta de cierre </${qname}> mal formada`);
      i++;
      const abierto = pila.pop();
      if (!abierto) fallar(`cierre </${qname}> sin apertura`, pos);
      else if (abierto.qname !== qname) fallar(`se esperaba </${abierto.qname}> y llegó </${qname}>`, pos);
    } else {
      const pos = i;
      i++;
      const qname = nombre();
      const crudos: [string, string, number][] = [];
      let cierra = false;
      for (;;) {
        const antes = i;
        espacios();
        if (s.startsWith('/>', i)) {
          i += 2;
          cierra = true;
          break;
        }
        if (s[i] === '>') {
          i++;
          break;
        }
        if (i >= s.length) fallar(`falta cerrar la etiqueta <${qname}>`, pos);
        if (i === antes) fallar(`falta un espacio entre atributos en <${qname}>`);
        const posAttr = i;
        const an = nombre();
        espacios();
        if (s[i] !== '=') fallar(`al atributo ${an} le falta "="`);
        i++;
        espacios();
        const q = s[i];
        if (q !== '"' && q !== "'") fallar(`el valor de ${an} debe ir entre comillas`);
        const fin = s.indexOf(q as string, i + 1);
        if (fin < 0) fallar(`falta cerrar las comillas de ${an}`, posAttr);
        const valor = s.slice(i + 1, fin);
        if (valor.includes('<')) fallar(`el valor de ${an} contiene "<"`, posAttr);
        if (crudos.some((c) => c[0] === an)) fallar(`el atributo ${an} está repetido`, posAttr);
        crudos.push([an, decodificar(valor.replace(/[\t\n\r]/g, ' '), posAttr), posAttr]);
        i = fin + 1;
      }

      if (raiz && !pila.length) fallar('hay más de un elemento raíz', pos);
      const padre = pila[pila.length - 1];
      const ambito = new Map(padre?.ambito ?? raizAmbito);
      for (const [an, v] of crudos) {
        if (an === 'xmlns') ambito.set('', v);
        else if (an.startsWith('xmlns:')) ambito.set(an.slice(6), v);
      }
      const atributos: Record<string, string> = {};
      for (const [an, v, p] of crudos) {
        if (an === 'xmlns' || an.startsWith('xmlns:')) continue;
        const r = resolver(an, ambito, true, p);
        atributos[r.prefijo ? an : r.local] = v;
      }
      const r = resolver(qname, ambito, false, pos);
      const nodo: NodoXml = { nombre: r.local, ns: r.ns, atributos, hijos: [] };
      if (padre) padre.nodo.hijos.push(nodo);
      else raiz = nodo;
      if (!cierra) pila.push({ qname, nodo, ambito });
    }
  }
  if (pila.length) fallar(`falta cerrar <${(pila[pila.length - 1] as Abierto).qname}>`, s.length);
  if (!raiz) fallar('no hay ningún elemento', 0);
  return raiz as NodoXml;
}
