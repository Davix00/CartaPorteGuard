/** Menú: enlaces de siempre, pantalla recordada, último modo de Artículos y el script previo de index.html. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Pestanas from './pestanas.ts';

let hash = '';
let guardado: Map<string, string>;
let alCambiarHash: Set<() => void>;

/** Página recién abierta: módulo nuevo, con el hash y lo guardado que ya hubiera. */
async function abrir(conHash = ''): Promise<typeof Pestanas> {
  hash = conHash;
  alCambiarHash = new Set();
  vi.resetModules();
  const m = await import('./pestanas.ts');
  m.suscribirPestana(() => {});
  return m;
}
const irAlEnlace = (nuevo: string) => {
  hash = nuevo;
  for (const fn of alCambiarHash) fn();
};

beforeEach(() => {
  guardado = new Map();
  const ubicacion = {
    get hash() {
      return hash;
    },
  };
  vi.stubGlobal('location', ubicacion);
  vi.stubGlobal('window', {
    location: ubicacion,
    addEventListener: (_: string, fn: () => void) => alCambiarHash.add(fn),
    removeEventListener: (_: string, fn: () => void) => alCambiarHash.delete(fn),
  });
  vi.stubGlobal('history', { replaceState: (_a: unknown, _b: string, url: string) => (hash = url) });
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v) });
});
afterEach(() => vi.unstubAllGlobals());

const PANTALLAS = [
  ['clasificar', 'articulos'],
  ['lista', 'articulos'],
  ['xml', 'xml'],
  ['vehiculo', 'vehiculos'],
] as const;

describe('enlaces y pantalla recordada', () => {
  it.each([...PANTALLAS, ['reportar', 'reportar']] as const)('#%s abre su pantalla en la sección %s', async (id, seccion) => {
    guardado.set('ccp-pestana', id === 'xml' ? 'lista' : 'xml'); // el enlace manda sobre lo guardado
    const m = await abrir(`#${id}`);
    expect(m.leerPestana()).toBe(id);
    expect(m.seccionDe(m.leerPestana())).toBe(seccion);
  });

  it.each(PANTALLAS)('sin hash, ccp-pestana = %s se respeta', async (id) => {
    guardado.set('ccp-pestana', id);
    expect((await abrir()).leerPestana()).toBe(id);
  });

  it('«Reportar» se abre desde el menú, pero no se recuerda para la siguiente visita', async () => {
    const m = await abrir('#xml');
    m.abrirPestana('xml');
    m.abrirSeccion('reportar');
    expect([hash, m.leerPestana(), guardado.get('ccp-pestana')]).toEqual(['#reportar', 'reportar', 'xml']);
    guardado.set('ccp-pestana', 'reportar');
    expect((await abrir()).leerPestana()).toBe('clasificar');
  });

  it('un hash o un valor desconocido abre Artículos, uno por uno', async () => {
    guardado.set('ccp-pestana', 'toString');
    expect((await abrir('#articulos')).leerPestana()).toBe('clasificar');
  });

  it('el menú escribe los mismos hash y ccp-pestana de siempre', async () => {
    const m = await abrir();
    for (const [seccion, id] of [['vehiculos', 'vehiculo'], ['xml', 'xml'], ['articulos', 'clasificar']] as const) {
      m.abrirSeccion(seccion);
      expect([hash, guardado.get('ccp-pestana'), m.leerPestana()]).toEqual([`#${id}`, id, id]);
    }
  });
});

describe('último modo de Artículos', () => {
  it('al volver de otra sección se abre el que se usaba', async () => {
    const m = await abrir();
    m.abrirPestana('lista');
    m.abrirSeccion('xml');
    m.abrirSeccion('articulos');
    expect(m.leerPestana()).toBe('lista');
    m.abrirPestana('clasificar');
    m.abrirSeccion('vehiculos');
    m.abrirSeccion('articulos');
    expect(m.leerPestana()).toBe('clasificar');
  });

  it('se conserva en la siguiente visita', async () => {
    const antes = await abrir();
    antes.abrirPestana('lista');
    antes.abrirSeccion('xml');
    const m = await abrir();
    expect(m.leerPestana()).toBe('xml');
    m.abrirSeccion('articulos');
    expect(m.leerPestana()).toBe('lista');
  });

  it('cuenta el modo al que se llegó con un enlace, al abrir o ya dentro', async () => {
    const m = await abrir('#lista');
    m.abrirSeccion('xml');
    m.abrirSeccion('articulos');
    expect(m.leerPestana()).toBe('lista');
    irAlEnlace('#clasificar');
    irAlEnlace('#vehiculo');
    m.abrirSeccion('articulos');
    expect(m.leerPestana()).toBe('clasificar');
  });

  it('funciona sin almacenamiento', async () => {
    const falla = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: falla, setItem: falla });
    const m = await abrir();
    expect(m.leerPestana()).toBe('clasificar');
    m.abrirPestana('lista');
    m.abrirSeccion('xml');
    m.abrirSeccion('articulos');
    expect(m.leerPestana()).toBe('lista');
  });
});

describe('script de index.html (antes de que cargue la app)', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const script = /<script>((?:(?!<\/script>)[\s\S])*ccp-pestana[\s\S]*?)<\/script>/.exec(html)![1]!;
  const HASHES = ['', '#clasificar', '#lista', '#xml', '#vehiculo', '#reportar', '#otro'];
  const GUARDADAS = [null, 'clasificar', 'lista', 'xml', 'vehiculo', 'reportar', 'otra'];

  it.each(HASHES.flatMap((h) => GUARDADAS.map((g) => [h, g] as const)))('hash «%s» y guardada «%s»: oculta lo mismo que la app va a cambiar', async (h, g) => {
    if (g) guardado.set('ccp-pestana', g);
    const m = await abrir(h);
    const clases = new Set<string>();
    vi.stubGlobal('document', { documentElement: { classList: { add: (c: string) => clases.add(c) } } });
    new Function(script)();
    const id = m.leerPestana();
    expect(clases.has('otra-pestana')).toBe(id !== 'clasificar');
    expect(clases.has('otra-seccion')).toBe(m.seccionDe(id) !== 'articulos');
  });
});
