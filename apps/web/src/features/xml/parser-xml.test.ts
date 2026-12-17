/** Lector de XML del motor (packages/engine/src/xml/parser.ts): el propio y el camino con DOMParser. */
import { ErrorXml, parsearXml, parsearXmlSinDom, type NodoXml } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

const fixture = (f: string): string => readFileSync(new URL(`../../../../../packages/engine/src/xml/__fixtures__/${f}`, import.meta.url), 'utf8');

function error(texto: string): ErrorXml {
  try {
    parsearXmlSinDom(texto);
  } catch (e) {
    if (e instanceof ErrorXml) return e;
    throw e;
  }
  throw new Error('Se esperaba un error');
}

describe('lector propio', () => {
  it('lee un CFDI con espacios de nombres', () => {
    const raiz = parsearXmlSinDom(fixture('correcto.xml'));
    expect(raiz.nombre).toBe('Comprobante');
    expect(raiz.ns).toBe('http://www.sat.gob.mx/cfd/4');
    expect(raiz.atributos.Version).toBe('4.0');
    expect(raiz.atributos['xsi:schemaLocation']).toContain('CartaPorte31.xsd');
    expect(Object.keys(raiz.atributos).some((k) => k.startsWith('xmlns'))).toBe(false);
    const cp = raiz.hijos.find((h) => h.nombre === 'Complemento')?.hijos[0];
    expect(cp).toMatchObject({ nombre: 'CartaPorte', ns: 'http://www.sat.gob.mx/CartaPorte31' });
  });

  it('decodifica entidades y normaliza saltos de línea en atributos', () => {
    const r = parsearXmlSinDom('<?xml version="1.0"?>\n<!-- c --><a x="A &amp; B &quot;C&quot; &#241;&#xF1; &lt;&gt;" y=\'l1\nl2\'><![CDATA[<no>]]><?pi x?><b/></a>');
    expect(r.atributos).toEqual({ x: 'A & B "C" ññ <>', y: 'l1 l2' });
    expect(r.hijos).toEqual([{ nombre: 'b', ns: '', atributos: {}, hijos: [] }]);
  });

  it('acepta BOM y espacio de nombres por omisión', () => {
    const r = parsearXmlSinDom('\uFEFF<a xmlns="urn:x"><b c="1"/></a>');
    expect(r.ns).toBe('urn:x');
    expect(r.hijos[0]).toMatchObject({ nombre: 'b', ns: 'urn:x', atributos: { c: '1' } });
  });

  it.each([
    ['<a><b></a>', 'se esperaba </b>'],
    ['<a>', 'falta cerrar <a>'],
    ['<p:a/>', 'prefijo "p" no está declarado'],
    ['<a x="1" x="2"/>', 'repetido'],
    ['<a x="A & B"/>', '"&" suelto'],
    ['<a x="&nbsp;"/>', 'entidad desconocida'],
    ['<a/>texto', 'después del elemento raíz'],
    ['<a/><b/>', 'más de un elemento raíz'],
    ['<!DOCTYPE a [<!ENTITY x "y">]><a/>', 'DTD'],
    ['<a x=1/>', 'entre comillas'],
    ['<a x="1"y="2"/>', 'falta un espacio'],
  ])('rechaza %s', (texto, mensaje) => {
    expect(error(texto).message).toContain(mensaje);
  });

  it('informa la línea del error', () => {
    const e = error('<a>\n  <b>\n</a>');
    expect(e.linea).toBe(3);
    expect(e.message).toContain('(línea 3)');
  });
});

describe('parsearXml', () => {
  afterEach(() => {
    delete (globalThis as { DOMParser?: unknown }).DOMParser;
  });

  it('sin DOMParser usa el lector propio', () => {
    expect(parsearXml('<a b="1"/>')).toEqual({ ok: true, raiz: { nombre: 'a', ns: '', atributos: { b: '1' }, hijos: [] } });
    expect(parsearXml('   ')).toEqual({ ok: false, error: 'El texto está vacío.' });
    expect(parsearXml('<a>')).toMatchObject({ ok: false, linea: 1 });
    expect(parsearXml('<a/>', { usarDom: true })).toMatchObject({ ok: false });
  });

  it('con DOMParser convierte el DOM al mismo árbol que el lector propio', () => {
    (globalThis as { DOMParser?: unknown }).DOMParser = DomFalso;
    const texto = fixture('correcto.xml');
    const conDom = parsearXml(texto);
    expect(conDom.ok).toBe(true);
    expect(conDom).toEqual({ ok: true, raiz: parsearXmlSinDom(texto) });
  });

  it('con DOMParser informa el error de sintaxis y su línea', () => {
    (globalThis as { DOMParser?: unknown }).DOMParser = DomFalso;
    expect(parsearXml('<a>\n<b></a>')).toEqual({ ok: false, error: 'El texto no es un XML válido (revisa la línea 2).', linea: 2 });
  });
});

/**
 * DOMParser mínimo para Node: arma un DOM con la forma del del navegador
 * (prefijos, xmlns como atributos, <parsererror> al fallar) a partir del lector propio.
 */
class DomFalso {
  parseFromString(texto: string) {
    try {
      const raiz = parsearXmlSinDom(texto);
      return { documentElement: aDom(raiz, texto), getElementsByTagName: () => [] };
    } catch (e) {
      const linea = e instanceof ErrorXml ? e.linea : 0;
      return {
        documentElement: { localName: 'html', namespaceURI: null, attributes: [], children: [] },
        getElementsByTagName: (n: string) => (n === 'parsererror' ? [{ textContent: `error on line ${linea} at column 1: Opening and ending tag mismatch` }] : []),
      };
    }
  }
}

function aDom(n: NodoXml, texto: string): unknown {
  const attributes = Object.entries(n.atributos).map(([name, value]) => {
    const k = name.indexOf(':');
    return { name, localName: k < 0 ? name : name.slice(k + 1), prefix: k < 0 ? null : name.slice(0, k), value };
  });
  // El navegador también expone las declaraciones xmlns como atributos: deben ignorarse.
  attributes.push({ name: 'xmlns:extra', localName: 'extra', prefix: 'xmlns', value: 'urn:extra' });
  return { localName: n.nombre, namespaceURI: n.ns || null, attributes, children: n.hijos.map((h) => aDom(h, texto)) };
}
