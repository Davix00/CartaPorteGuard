import { readFileSync } from 'node:fs';
import { Clasificador, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MARCA } from '../app/marca.ts';
import { CONTENIDO } from './cargas.ts';
import type { PaginaEstatica } from './render.tsx';
import { CARGAS, GUIAS, RUTA_CLAVES, rutaCarga } from './rutas.ts';

const datos = <T>(archivo: string) => JSON.parse(readFileSync(new URL(`../../public/data/${archivo}`, import.meta.url), 'utf8')) as T;
const catalogo = datos<FilaCatalogo[]>('catalogo.json');
const porClave = new Map(catalogo.map((f) => [f[0], f]));

/** Claves que no son de c_ClaveProdServCP: ejemplo del concepto en el instructivo del SAT (c_ClaveProdServ). */
const DE_OTRO_CATALOGO = new Set(['78101802']);

const texto = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

let paginas: PaginaEstatica[] = [];
let portada = '';
let ldPortada: unknown[] = [];

beforeAll(async () => {
  vi.stubGlobal('__DATOS__', datos('meta.json'));
  const m = await import('./render.tsx');
  paginas = m.paginas(catalogo);
  portada = m.portada();
  ldPortada = m.JSON_LD_PORTADA;
}, 30_000);

describe('claves de las páginas', () => {
  it('todas están en el catálogo del SAT', () => {
    for (const [slug, c] of Object.entries(CONTENIDO))
      for (const clave of JSON.stringify(c).match(/\d{8}/g) ?? []) expect(porClave.has(clave), `${slug}: ${clave}`).toBe(true);
    for (const p of paginas)
      for (const clave of texto(p.cuerpo).match(/(?<!\d)\d{8}(?!\d)/g) ?? [])
        expect(porClave.has(clave) || DE_OTRO_CATALOGO.has(clave), `${p.ruta}: ${clave}`).toBe(true);
  });

  it('cada fila de tabla lleva la descripción y el valor de material peligroso del catálogo', () => {
    let filas = 0;
    for (const p of paginas.filter((x) => x.ruta.startsWith(`${RUTA_CLAVES}/`)))
      for (const fila of p.cuerpo.match(/<tr class="align-top[\s\S]*?<\/tr>/g) ?? []) {
        const [clave, descripcion, , mp] = (fila.match(/<td[\s\S]*?<\/td>/g) ?? []).map(texto);
        const f = porClave.get(clave!)!;
        expect(descripcion, clave).toBe(f[1].replace(/\s+/g, ' ').trim());
        expect(mp, clave).toMatch(new RegExp(`^${f[3]} · `));
        filas++;
      }
    expect(filas).toBeGreaterThan(300);
  });

  it('los productos con nombre propio llevan a la clave que los nombra en el catálogo', () => {
    // [página, nombre tal como está en la descripción o en las palabras similares, clave]
    const NOMBRES: [keyof typeof CONTENIDO, string, string][] = [
      ['carne-pescado-y-lacteos', 'Leche fresca', '50131706'],
      ['carne-pescado-y-lacteos', 'Yogurt', '50131701'],
      ['productos-quimicos', 'Ácido muriático', '47131831'],
      ['productos-quimicos', 'Agua oxigenada', '51102709'],
      ['productos-de-limpieza', 'Escobas', '47131604'],
      ['cemento', 'Tablaroca', '30161503'],
      ['varilla-y-acero', 'Alambre recocido', '30264400'],
      ['madera', 'Aserrín', '11121701'],
      ['tarimas-y-empaques', 'Película de polietileno', '24141517'],
      ['plasticos', 'Tubo pvc para uso comercial', '40171517'],
      ['pinturas-y-solventes', 'Barniz', '31211707'],
      ['refacciones', 'Pastillas de freno de disco', '25171713'],
      ['alimentos-y-abarrotes', 'Azúcar refinada', '50161510'],
      ['alimentos-y-abarrotes', 'Harina', '50221002'],
      ['frutas-y-verduras', 'Tomatillo', '50405104'],
      ['muebles', 'Closet', '30161806'],
      ['electronicos', 'Bocina para computadora', '43211607'],
    ];
    for (const [slug, nombre, clave] of NOMBRES) {
      const [, descripcion, similares] = porClave.get(clave)!;
      expect([descripcion, ...similares.split(',')].map((s) => s.trim()), clave).toContain(nombre);
      expect(JSON.stringify(CONTENIDO[slug]), `${slug}: ${nombre}`).toContain(clave);
    }
  });

  it('ninguna se repite dentro de una página y no quedan llaves sin sustituir', () => {
    for (const [slug, c] of Object.entries(CONTENIDO)) {
      const claves = c.grupos.flatMap((g) => g.claves);
      expect(new Set(claves).size, slug).toBe(claves.length);
    }
    for (const p of paginas) expect(texto(p.cuerpo), p.ruta).not.toMatch(/[{}]/);
  });

  it('las búsquedas de ejemplo encuentran una clave de la página entre las primeras', () => {
    const motor = new Clasificador(catalogo, datos<EntradaDiccionario[]>('diccionario.json'));
    for (const [slug, c] of Object.entries(CONTENIDO)) {
      const claves = new Set(c.grupos.flatMap((g) => g.claves));
      for (const e of c.ejemplos)
        expect(motor.classify(e, 3).list.some((x) => claves.has(x.code)), `${slug}: ${e}`).toBe(true);
    }
  });
});

describe('metadatos y estructura', () => {
  it('título, descripción y ruta únicos y de un largo razonable', () => {
    for (const campo of ['ruta', 'titulo', 'descripcion'] as const) expect(new Set(paginas.map((p) => p[campo])).size, campo).toBe(paginas.length);
    for (const p of paginas) {
      expect(p.titulo.length, p.ruta).toBeLessThanOrEqual(70);
      expect(p.descripcion.length, p.ruta).toBeGreaterThan(90);
      expect(p.descripcion.length, p.ruta).toBeLessThanOrEqual(160);
      expect(p.ruta).toMatch(/^(\/[a-z0-9-]+)+$/);
    }
    expect(MARCA.descripcion.length).toBeLessThanOrEqual(160);
  });

  it('un solo h1 por página, también en la portada', () => {
    for (const html of [portada, ...paginas.map((p) => p.cuerpo)]) expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(portada).toContain('Buscador de claves SAT para Carta Porte 3.1</h1>');
  });

  it('la portada trae el menú de cuatro secciones con «Uno por uno» abierto', () => {
    const pestanas = [...portada.matchAll(/<button[^>]*role="tab"[^>]*aria-selected="(true|false)"[\s\S]*?<\/button>/g)].map((m) => [texto(m[0]), m[1]]);
    expect(pestanas).toEqual([
      ['Artículos', 'true'],
      ['Vehículos', 'false'],
      ['XML', 'false'],
      ['Reportar', 'false'],
      ['Uno por uno', 'true'],
      ['Lista completa', 'false'],
    ]);
    // El estilo previo de index.html quita la marca de «Artículos» por este id.
    expect(portada).toContain('id="principal-tab-articulos"');
  });

  it('los enlaces internos llevan a páginas que existen y la portada las enlaza todas', () => {
    const rutas = new Set(['/', ...paginas.map((p) => p.ruta)]);
    const internos = (html: string) => [...html.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]!.split('#')[0]!);
    for (const p of paginas) for (const r of internos(p.cuerpo)) expect(rutas.has(r), `${p.ruta} → ${r}`).toBe(true);
    const enPortada = new Set(internos(portada));
    for (const r of [RUTA_CLAVES, ...Object.values(GUIAS).map((g) => g.ruta), ...CARGAS.map(([s]) => rutaCarga(s))]) expect(enPortada.has(r), r).toBe(true);
  });

  it('todas citan fuentes del SAT y avisan quién es responsable', () => {
    for (const p of paginas) {
      expect(p.cuerpo, p.ruta).toMatch(/href="http:\/\/omawww\.sat\.gob\.mx\//);
      expect(texto(p.cuerpo), p.ruta).toMatch(/responsabilidad de quien lo\s+emite/);
    }
  });

  it('el JSON-LD usa el dominio de MARCA.sitio y sus preguntas se ven en la página', () => {
    interface Ld {
      '@type': string;
      itemListElement?: { item: string }[];
      mainEntity?: { name: string; acceptedAnswer: { text: string } }[];
    }
    for (const p of paginas) {
      const ld = p.jsonLd as Ld[];
      const migas = ld.find((x) => x['@type'] === 'BreadcrumbList')?.itemListElement ?? [];
      expect(migas.at(-1)?.item).toBe(`${MARCA.sitio}${p.ruta}`);
      for (const q of ld.find((x) => x['@type'] === 'FAQPage')?.mainEntity ?? []) {
        expect(texto(p.cuerpo)).toContain(q.name);
        expect(texto(p.cuerpo)).toContain(q.acceptedAnswer.text);
      }
    }
    expect(JSON.stringify([ldPortada, paginas.map((p) => p.jsonLd)])).not.toMatch(/aggregateRating|"review/i);
  });
});
