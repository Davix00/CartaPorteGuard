/** El reporte pintado en cada estado, para los dos tipos principales, y dónde aparece la opción. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SECCIONES } from '../../app/pestanas.ts';
import { PiePagina } from '../../app/PiePagina.tsx';
import { ToastProvider } from '../../ui/index.ts';
import { SinResultados } from '../clasificar/Estados.tsx';
import { CATALOGOS } from './catalogos.ts';
import { entregaSimulada, type ResultadoEnvio } from './entrega.ts';
import { Pasos, TituloPaso } from './Pasos.tsx';
import type { Datos } from './reporte.ts';
import { SesionReporte } from './sesion.ts';

beforeAll(() => vi.stubGlobal('__DATOS__', { catalogo: { publicacion: '17/06/2024' }, conteos: { claves: 1 } }));
afterAll(() => vi.unstubAllGlobals());

const pintar = (s: SesionReporte) => renderToStaticMarkup(createElement(ToastProvider, null, createElement(Pasos, { estado: s.obtener() })));
const sesion = (datos: Partial<Datos>, r?: ResultadoEnvio) => {
  const s = new SesionReporte(entregaSimulada(r, 0), () => ({ herramienta: '0.1.0', catalogos: 'v1.0' }));
  s.abrir(datos);
  return s;
};
const etiquetas = (html: string) => [...html.matchAll(/<(?:label|legend)[^>]*>([^<]+)<\//g)].map((m) => m[1]);
/** Cada `aria-describedby` y `for` apunta a un id que existe. */
const sinReferenciasRotas = (html: string) => {
  const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/ (?:aria-describedby|for)="([^"]+)"/g)) expect(ids.has(m[1]), m[0]).toBe(true);
};

const CLASIF: Partial<Datos> = { tipo: 'clasificacion', descripcion: 'BALATA DE PRUEBA', dada: '25172003' };
const CATALOGO: Partial<Datos> = { tipo: 'catalogo', catalogo: 'c_TipoPermiso', valor: 'TPAF99', problema: 'falta' };

describe('no clasifica o la clave no es correcta', () => {
  it('viene lleno con el resultado y pide solo lo suyo', () => {
    const html = pintar(sesion(CLASIF));
    expect(html).toContain('BALATA DE PRUEBA');
    expect(html).toContain('value="25172003"');
    expect(etiquetas(html)).toEqual(['¿Qué quieres reportar?', 'Descripción del artículo', 'Clave que dio la herramienta', 'Clave que esperabas (opcional)', 'Comentario (opcional)']);
    sinReferenciasRotas(html);
  });
});

describe('catálogo desactualizado', () => {
  it('lista los catálogos que se usan y pide solo lo suyo', () => {
    const html = pintar(sesion(CATALOGO));
    for (const c of CATALOGOS) expect(html).toContain(`value="${c.id}"`);
    expect(etiquetas(html)).toEqual(['¿Qué quieres reportar?', 'Catálogo', 'Clave o valor', '¿Qué está mal?', 'Enlace a la fuente oficial (opcional)', 'Comentario (opcional)']);
    sinReferenciasRotas(html);
  });

  it('dice qué falta, unido a cada campo', () => {
    const s = sesion({ tipo: 'catalogo' });
    s.continuar();
    const html = pintar(s);
    for (const e of ['Elige el catálogo.', 'Escribe la clave o el valor.', 'Elige qué está mal.']) expect(html).toContain(e);
    expect(html.match(/aria-invalid="true"/g)).toHaveLength(2);
    sinReferenciasRotas(html);
  });
});

describe.each([
  ['clasificación', CLASIF],
  ['catálogo', CATALOGO],
])('revisar y enviar: %s', (_, datos) => {
  it('muestra el texto completo y lo deja editar', () => {
    const s = sesion(datos);
    s.continuar();
    const html = pintar(s);
    expect(html).toContain('</textarea>');
    expect(html.replaceAll('&quot;', '"')).toContain(s.obtener().texto);
    expect(html).toContain('Enviar reporte');
    expect(html).not.toContain('parece personal');
  });

  it('avisa de un dato personal antes de enviar', () => {
    const s = sesion({ ...datos, comentario: 'Es de AAA010101AAA' });
    s.continuar();
    const html = pintar(s);
    expect(html).toContain('«AAA010101AAA»');
    expect(html).toContain('parece un RFC');
    expect(html).toContain('Enviar así');
  });

  it('enviado y cada motivo por el que no salió, con el texto a salvo', async () => {
    const final = async (r?: ResultadoEnvio) => {
      const s = sesion(datos, r);
      s.continuar();
      await s.enviar();
      return pintar(s);
    };
    expect(await final()).toContain('Gracias, recibimos tu reporte');
    for (const [r, titulo] of [
      [{ estado: 'fallo' }, 'No se pudo enviar'],
      [{ estado: 'limite', minutos: 15 }, 'Inténtalo de nuevo en 15 minutos'],
      [{ estado: 'cupo', minutos: 400 }, 'Hoy ya no podemos recibir más reportes'],
      [{ estado: 'cupo' }, 'el mes que viene'],
      [{ estado: 'no-disponible' }, 'Los reportes no están disponibles'],
    ] as const) {
      const html = await final(r);
      expect(html).toContain(titulo);
      expect(html).toContain('Copiar el reporte');
      expect(html).toContain('Intentar de nuevo');
      expect(html).toContain('</textarea>');
    }
  });
});

describe('marco', () => {
  it('el campo trampa no se ve, no se enfoca ni se lee', () => {
    const s = sesion(CLASIF);
    s.continuar();
    expect(pintar(s)).toMatch(/<div aria-hidden="true"[^>]*><input[^>]*tabindex="-1" autoComplete="off"[^>]*name="sitio"/i);
  });

  it('el nombre del paso puede recibir el foco; cancelar solo existe en el diálogo', () => {
    expect(renderToStaticMarkup(createElement(TituloPaso, { paso: 'revisar', como: 'h2' }))).toMatch(/^<h2 tabindex="-1"[^>]*>Paso 2 de 2/);
    expect(pintar(sesion(CLASIF))).not.toContain('Cancelar');
    expect(renderToStaticMarkup(createElement(Pasos, { estado: sesion(CLASIF).obtener(), onCerrar: vi.fn() }))).toContain('Cancelar');
  });
});

describe('dónde aparece', () => {
  it('sin resultado', () => {
    const html = renderToStaticMarkup(createElement(SinResultados, { texto: 'XYZ', motivo: 'sin-coincidencias', compacto: false, onProbar: vi.fn() }));
    expect(html).toContain('Reportar que no se clasifica');
  });

  it('en el menú y en el pie, que también sirve en las páginas sin JavaScript', () => {
    expect(SECCIONES.at(-1)).toMatchObject({ id: 'reportar', label: 'Reportar' });
    expect(renderToStaticMarkup(createElement(PiePagina))).toContain('href="/#reportar"');
  });
});
