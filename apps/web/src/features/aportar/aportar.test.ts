/** Compartir una clave: cuándo se ofrece, qué se exige, qué sale y que nada se pierda. */
import type { Clave, EntradaDiccionario, FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { leerAportes } from '../../../../../packages/engine/scripts/aportes.ts';
import { ToastProvider } from '../../ui/index.ts';
import { ServicioCatalogo } from '../../worker/servicio.ts';
import type { Entrega, ResultadoEnvio } from '../reportar/entrega.ts';
import { componer, enLinea, ofertaDe, validar, type EnCatalogo, type Oferta } from './aporte.ts';
import { CLAVE_DECIDIDAS, Decididas, MAX_DECIDIDAS } from './decididas.ts';
import { Formulario } from './DialogoAportar.tsx';
import { SesionAporte } from './sesion.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const servicio = new ServicioCatalogo(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));
const lookup = (clave: string): Clave | null => servicio.lookup([clave])[clave] ?? null;
const buscar = (clave: string): Promise<Clave | null> => Promise.resolve(lookup(clave));

const V = { herramienta: '0.1.0 (abc1234)', catalogos: 'c_ClaveProdServCP v1.0' };
const OFERTA: Oferta = { texto: 'ZORBITRAN DE PRUEBA', clave: '40151500', sugerida: '', motivo: 'no-reconocido' };
const EXISTE: EnCatalogo = { estado: 'existe', desc: 'Bombas' };

/** localStorage de mentira. */
function almacen(inicial?: string) {
  const datos = new Map(inicial === undefined ? [] : [[CLAVE_DECIDIDAS, inicial]]);
  return { datos, getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
}

function crear(resultado: ResultadoEnvio | Promise<never> = { estado: 'enviado' }) {
  const enviar = vi.fn<Entrega['enviar']>(() => Promise.resolve(resultado));
  const decididas = new Decididas(() => null);
  const s = new SesionAporte({ enviar }, () => V, decididas);
  return { s, enviar, decididas };
}
const asentar = () => new Promise((r) => setTimeout(r, 0));
const pintar = (s: SesionAporte) =>
  renderToStaticMarkup(createElement(ToastProvider, null, createElement(Formulario, { sesion: s, estado: s.obtener(), simulada: true, onCerrar: vi.fn() }))).replaceAll('&quot;', '"');

describe('cuándo se ofrece', () => {
  const de = (texto: string, clave = '40151500') => ofertaDe(texto, servicio.classify(texto), clave);

  it.each([
    ['ZORBITRAN 3000', 'no-reconocido'],
    ['GOMITAS', 'muy-general'],
  ] as const)('«%s»: %s, sin clave sugerida', (texto, motivo) => {
    expect(de(texto)).toEqual({ texto, clave: '40151500', sugerida: '', motivo });
  });

  it('clave aproximada o de confianza baja: con la que sugería', () => {
    const r = servicio.classify('FILTRO DE AIRE');
    const primera = r.list[0]!;
    expect(ofertaDe('X', { ...r, aproximada: true }, '40151500')).toMatchObject({ motivo: 'aproximada', sugerida: primera.code });
    expect(ofertaDe('X', { ...r, list: [{ ...primera, score: 40 }] }, '40151500')).toMatchObject({ motivo: 'dudosa', sugerida: primera.code });
    expect(ofertaDe('X', { ...r, list: [] }, '40151500')).toMatchObject({ motivo: 'no-reconocido', sugerida: '' });
  });

  it('en un resultado claro no, aunque elijas otra clave', () => {
    for (const t of ['FILTRO DE AIRE', 'BALATA DELANTERA']) expect(de(t)).toBeNull();
  });
});

describe('qué se exige', () => {
  it.each(['', '   ', '\n\t ', '\u00a0\u2003', '\u200b\u200b\u200b'])('descripción vacía o en blanco (%#)', (d) => {
    expect(validar(d, '40151500', EXISTE)).toEqual({ descripcion: 'Escribe la descripción del artículo.' });
  });
  it.each(['....', '12345', 'ab', '[dato quitado]'])('descripción sin palabras: «%s»', (d) => {
    expect(validar(d, '40151500', EXISTE).descripcion).toContain('con palabras');
  });
  it('largo', () => {
    expect(validar('x'.repeat(300), '40151500', EXISTE)).toEqual({});
    expect(validar('x'.repeat(301), '40151500', EXISTE).descripcion).toContain('300');
  });
  it.each<[string, EnCatalogo, string]>([
    ['', { estado: 'sin-buscar' }, 'Escribe la clave'],
    ['   ', { estado: 'sin-buscar' }, 'Escribe la clave'],
    ['4015150', { estado: 'sin-buscar' }, '8 dígitos'],
    ['401515000', { estado: 'sin-buscar' }, '8 dígitos'],
    ['4015 1500', { estado: 'sin-buscar' }, '8 dígitos'],
    ['99999999', { estado: 'no-existe' }, 'no está en el catálogo'],
    ['40151500', { estado: 'fallo' }, 'No pudimos comprobar'],
  ])('clave «%s» (%o)', (clave, enCatalogo, error) => {
    expect(validar('ZORBITRAN', clave, enCatalogo).clave).toContain(error);
  });
});

describe('el texto', () => {
  const texto = componer('  ZORBITRAN\n DE\u200b  PRUEBA ', ' 40151500 ', { sugerida: '25171708', motivo: 'dudosa' }, V);

  it('una línea por dato, siempre en el mismo orden', () => {
    expect(texto).toBe(
      [
        'Aporte de clave: formato 1',
        'Descripción: ZORBITRAN DE PRUEBA',
        'Clave elegida: 40151500',
        'Clave que sugería: 25171708',
        'Motivo: dudosa',
        'Versión del motor: 0.1.0 (abc1234)',
        'Versión de los catálogos: c_ClaveProdServCP v1.0',
      ].join('\n'),
    );
  });

  it('una descripción no puede fingir otra línea', () => {
    expect(enLinea('A\nClave elegida: 1\u2028B')).toBe('A Clave elegida: 1 B');
  });

  it('`npm run aportes` lee lo que aquí se arma', () => {
    expect(leerAportes(`${texto}\n\n${texto}`)).toEqual({
      aportes: Array(2).fill({ descripcion: 'ZORBITRAN DE PRUEBA', clave: '40151500', sugerida: '25171708', motivo: 'dudosa' }),
      incompletos: [],
    });
  });
});

describe('enviar', () => {
  it('se abre lleno y manda exactamente lo que se ve', async () => {
    const { s, enviar } = crear();
    s.abrir(OFERTA, buscar);
    await asentar();
    const html = pintar(s);
    expect(html).toContain(s.texto());
    expect(html).toContain('Bombas');
    expect(await s.enviar()).toEqual({});
    expect(enviar.mock.calls[0]![0]).toMatchObject({ texto: componer(OFERTA.texto, OFERTA.clave, OFERTA, V), sitio: '' });
    expect(s.obtener().envio.estado).toBe('enviado');
  });

  it.each([
    ['descripcion', '', '40151500', 'Escribe la descripción del artículo.'],
    ['descripcion', '    ', '40151500', 'Escribe la descripción del artículo.'],
    ['clave', 'ZORBITRAN', '', 'Escribe la clave que le queda.'],
    ['clave', 'ZORBITRAN', '      ', 'Escribe la clave que le queda.'],
    ['clave', 'ZORBITRAN', '1234', 'La clave lleva 8 dígitos.'],
    ['clave', 'ZORBITRAN', '99999999', 'Esa clave no está en el catálogo'],
    ['descripcion', '', '', 'Escribe la descripción del artículo.'],
  ])('con %s «%s» / «%s» no sale nada y el error queda junto a su campo', async (campo, descripcion, clave, error) => {
    const { s, enviar } = crear();
    s.abrir(OFERTA, buscar);
    s.cambiarDescripcion(descripcion);
    s.cambiarClave(clave);
    const errores = await s.enviar();
    expect(Object.keys(errores)[0]).toBe(campo);
    expect(enviar).not.toHaveBeenCalled();
    const html = pintar(s);
    expect(html).toMatch(new RegExp(`id="aportar-${campo}"[^>]*aria-invalid="true"[^>]*aria-describedby="aportar-${campo}-ayuda"`));
    expect(html).toMatch(new RegExp(`id="aportar-${campo}-ayuda"[^>]*>${error}`));
  });

  it('antes de intentar no regaña por lo vacío, pero sí avisa de una clave que no existe', async () => {
    const { s } = crear();
    s.abrir({ ...OFERTA, clave: '' }, buscar);
    expect(pintar(s)).not.toContain('aria-invalid=');
    s.cambiarClave('99999999');
    await asentar();
    expect(pintar(s)).toContain('no está en el catálogo');
  });

  it('al cambiar la clave cuenta la última, aunque la anterior conteste después', async () => {
    const { s, enviar } = crear();
    const contestar = new Map<string, (c: Clave | null) => void>();
    const lento = (clave: string) => new Promise<Clave | null>((r) => contestar.set(clave, r));
    s.abrir(OFERTA, lento);
    const envio = s.enviar();
    s.cambiarClave('25171708');
    contestar.get('25171708')!(lookup('25171708'));
    contestar.get('40151500')!(null);
    await envio;
    expect(s.obtener().enCatalogo).toMatchObject({ estado: 'existe', desc: lookup('25171708')!.desc });
    expect(enviar.mock.calls[0]![0].texto).toContain('Clave elegida: 25171708');
  });

  it('dos clics seguidos mandan uno', async () => {
    const { s, enviar } = crear();
    s.abrir(OFERTA, buscar);
    await Promise.all([s.enviar(), s.enviar()]);
    await s.enviar();
    expect(enviar).toHaveBeenCalledOnce();
  });

  it('avisa de un dato personal en lo editado y lo quita', async () => {
    const { s } = crear();
    s.abrir(OFERTA, buscar);
    await asentar();
    s.cambiarDescripcion('ZORBITRAN de AAA010101AAA');
    expect(pintar(s)).toContain('parece un RFC');
    expect(pintar(s)).toContain('Enviar así');
    s.quitarPersonales();
    expect(s.texto()).toContain('Descripción: ZORBITRAN de [dato quitado]');
    expect(pintar(s)).not.toContain('parece un RFC');
  });
});

describe('si no sale', () => {
  it.each<[ResultadoEnvio | Promise<never>, string]>([
    [{ estado: 'fallo' }, 'No se pudo enviar'],
    [{ estado: 'cupo', minutos: 400 }, 'Hoy ya no podemos recibir más aportes'],
    [{ estado: 'limite', minutos: 15 }, 'en 15 minutos'],
    [{ estado: 'no-disponible' }, 'Los aportes no están disponibles'],
  ])('%o: lo escrito sigue ahí, se puede copiar y volver a intentar', async (r, titulo) => {
    const { s, enviar, decididas } = crear(r);
    s.abrir(OFERTA, buscar);
    s.cambiarDescripcion('ZORBITRAN CORREGIDO');
    await s.enviar();
    s.cerrar();
    s.abrir(OFERTA, buscar);
    const html = pintar(s);
    for (const t of [titulo, 'ZORBITRAN CORREGIDO', 'Copiar el texto', 'Intentar de nuevo']) expect(html).toContain(t);
    expect(decididas.tiene(OFERTA.texto)).toBe(false);
    await s.enviar();
    expect(enviar).toHaveBeenCalledTimes(2);
  });

  it('una entrega que truena cuenta como fallo', async () => {
    const enviar = vi.fn<Entrega['enviar']>(() => Promise.reject(new Error('x')));
    const s = new SesionAporte({ enviar }, () => V, new Decididas(() => null));
    s.abrir(OFERTA, buscar);
    await s.enviar();
    expect(s.obtener().envio.estado).toBe('fallo');
  });
});

describe('sin insistir', () => {
  it('ni después de «No, gracias» ni después de enviarla, con cualquier forma de escribirla', async () => {
    const a = crear();
    a.s.rechazar('Zorbitrán  de prueba');
    expect(a.s.yaDecidida('ZORBITRAN DE PRUEBA')).toBe(true);
    expect(a.s.yaDecidida('OTRO ZORBITRAN')).toBe(false);
    const b = crear();
    b.s.abrir(OFERTA, buscar);
    b.s.cambiarDescripcion('ZORBITRAN CORREGIDO');
    await b.s.enviar();
    for (const t of [OFERTA.texto, 'ZORBITRAN CORREGIDO']) expect(b.s.yaDecidida(t)).toBe(true);
  });

  it('se recuerda en el navegador sin guardar la descripción, con tope', () => {
    const m = almacen();
    const d = new Decididas(() => m);
    d.agregar('ZORBITRAN DE PRUEBA');
    expect(new Decididas(() => m).tiene('zorbitran de prueba')).toBe(true);
    expect(m.datos.get(CLAVE_DECIDIDAS)?.toLowerCase()).not.toContain('zorbitran');
    d.agregar(...Array.from({ length: MAX_DECIDIDAS + 5 }, (_, i) => `ARTICULO ${i}`));
    expect(JSON.parse(m.datos.get(CLAVE_DECIDIDAS)!)).toHaveLength(MAX_DECIDIDAS);
  });

  it.each([
    ['bloqueado', () => null],
    ['roto', () => almacen('{')],
    ['de otra cosa', () => almacen('{"a":1}')],
    ['lleno', () => ({ getItem: () => null, setItem: () => { throw new Error('lleno'); } })],
  ])('con el almacenamiento %s vale para esta visita', (_, abrir) => {
    const d = new Decididas(abrir);
    expect(d.tiene('X')).toBe(false);
    d.agregar('X');
    expect(d.tiene('X')).toBe(true);
  });
});
