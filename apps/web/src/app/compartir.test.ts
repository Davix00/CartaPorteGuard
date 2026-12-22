import { readFileSync } from 'node:fs';
import { Clasificador, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { describe, expect, it } from 'vitest';
import { MARCA, MARCADORES_HTML } from './marca.ts';

/** index.html con los %MARCA_…% sustituidos, como hace el plugin marca-en-html de vite.config.ts. */
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8').replace(/%MARCA_([A-Z_]+)%/g, (m, clave: string) => MARCADORES_HTML[clave] ?? m);

const meta = (atributo: 'property' | 'name', nombre: string) =>
  new RegExp(`<meta ${atributo}="${nombre.replace(/[.:]/g, '\\$&')}" content="([^"]*)"`).exec(html)?.[1];

/** Ancho y alto de un PNG de public/ (cabecera IHDR). */
function medidasPng(archivo: string) {
  const b = readFileSync(new URL(`../../public/${archivo}`, import.meta.url));
  expect(b.toString('latin1', 1, 4)).toBe('PNG');
  return { ancho: b.readUInt32BE(16), alto: b.readUInt32BE(20), bytes: b.length };
}

describe('vista previa al compartir (index.html)', () => {
  it('no deja marcadores sin valor', () => {
    expect(html).not.toMatch(/%MARCA_[A-Z_]+%/);
  });

  it('usa URL absolutas del dominio público', () => {
    const url = `${MARCA.sitio}/`;
    const imagen = `${MARCA.sitio}/og.png`;
    expect(MARCA.sitio).toMatch(/^https:\/\/[^/]+$/);
    expect(html).toContain(`<link rel="canonical" href="${url}" />`);
    expect(meta('property', 'og:url')).toBe(url);
    expect(meta('property', 'og:image')).toBe(imagen);
    expect(meta('property', 'og:image:secure_url')).toBe(imagen);
    expect(meta('name', 'twitter:image')).toBe(imagen);
  });

  it('declara la imagen grande con su tipo, medidas y texto alternativo', () => {
    expect(meta('property', 'og:image:type')).toBe('image/png');
    expect(meta('property', 'og:image:width')).toBe('1200');
    expect(meta('property', 'og:image:height')).toBe('627');
    expect(meta('property', 'og:image:alt')).toBe(MARCA.imagenAlt);
    expect(meta('name', 'twitter:image:alt')).toBe(MARCA.imagenAlt);
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
  });

  it('comparte una descripción corta (LinkedIn corta lo largo)', () => {
    expect(MARCA.descripcionCorta.length).toBeLessThanOrEqual(155);
    expect(meta('property', 'og:description')).toBe(MARCA.descripcionCorta);
    expect(meta('name', 'twitter:description')).toBe(MARCA.descripcionCorta);
  });
});

describe('imágenes de public/ (npm run og)', () => {
  it('el ejemplo de la imagen es lo que da el motor (si falla: corrige marca.ts y corre npm run og)', () => {
    const datos = <T>(archivo: string) => JSON.parse(readFileSync(new URL(`../../public/data/${archivo}`, import.meta.url), 'utf8')) as T;
    const { texto, clave, compat } = MARCA.imagenEjemplo;
    const primera = new Clasificador(datos<FilaCatalogo[]>('catalogo.json'), datos<EntradaDiccionario[]>('diccionario.json')).classify(texto, 8).list[0];
    expect([primera?.code, primera?.score]).toEqual([clave, compat]);
    expect(MARCA.imagenAlt).toContain(`${clave}, ${primera?.desc}, con ${compat} %`);
  });

  it('og.png mide lo que declara index.html y pesa menos de 1 MB', () => {
    const og = medidasPng('og.png');
    expect([og.ancho, og.alto]).toEqual([MARCA.imagen.ancho, MARCA.imagen.alto]);
    expect(og.bytes).toBeLessThan(1024 * 1024);
  });

  it('apple-touch-icon.png mide 180×180', () => {
    const icono = medidasPng('apple-touch-icon.png');
    expect([icono.ancho, icono.alto]).toEqual([180, 180]);
  });
});
