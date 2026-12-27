/** Validación, texto que se envía y recorrido completo con una entrega de mentira. */
import { readFileSync } from 'node:fs';
import type { DatosMeta } from '@ccp/engine';
import { describe, expect, it, vi } from 'vitest';
import type { Entrega, ResultadoEnvio } from './entrega.ts';
import { entregaSimulada } from './entrega.ts';
import { buscarPersonales } from './personales.ts';
import { componer, errorTexto, MAXIMO, VACIO, validar, type Datos } from './reporte.ts';
import { SesionReporte } from './sesion.ts';

const meta = JSON.parse(readFileSync(new URL('../../../public/data/meta.json', import.meta.url), 'utf8')) as DatosMeta;
const V = { herramienta: '0.1.0 (abc1234)', catalogos: `c_ClaveProdServCP v${meta.catalogo.version} (${meta.catalogo.publicacion}), datos ${meta.version}` };
const clasif: Datos = { ...VACIO, descripcion: 'BALATA DE PRUEBA', dada: '25172003' };
const cat: Datos = { ...VACIO, tipo: 'catalogo', catalogo: 'c_TipoPermiso', valor: 'TPAF99', problema: 'falta' };

describe('validar', () => {
  it('clasificación: exige la descripción; las claves son opcionales pero de 8 dígitos', () => {
    expect(Object.keys(validar(VACIO))).toEqual(['descripcion']);
    expect(validar({ ...clasif, dada: '' })).toEqual({});
    expect(Object.keys(validar({ ...clasif, dada: '2517', esperada: 'ABC' }))).toEqual(['dada', 'esperada']);
    expect(validar({ ...clasif, esperada: '25172003' }).esperada).toMatch(/misma clave/);
    expect(validar({ ...clasif, esperada: ' 25172011 ' })).toEqual({});
  });

  it('catálogo: exige catálogo, valor y qué está mal; el enlace es opcional y debe ser web', () => {
    expect(Object.keys(validar({ ...VACIO, tipo: 'catalogo' }))).toEqual(['catalogo', 'valor', 'problema']);
    expect(validar(cat)).toEqual({});
    for (const enlace of ['sat.gob.mx', 'javascript:alert(1)', 'https://']) expect(validar({ ...cat, enlace }).enlace, enlace).toBeTruthy();
    expect(validar({ ...cat, enlace: 'https://www.sat.gob.mx/' })).toEqual({});
  });

  it('otro problema: exige contar qué pasó, y no revisa campos de los otros tipos', () => {
    expect(Object.keys(validar({ ...VACIO, tipo: 'otro', dada: 'x' }))).toEqual(['comentario']);
    expect(validar({ ...VACIO, tipo: 'otro', comentario: 'No abre el Excel' })).toEqual({});
  });

  it('texto final: ni vacío ni demasiado largo', () => {
    expect(errorTexto('  ')).toBeTruthy();
    expect(errorTexto('x'.repeat(MAXIMO.texto + 1))).toBeTruthy();
    expect(errorTexto(componer(clasif, V))).toBeNull();
  });
});

describe('componer', () => {
  it('clasificación: lo escrito y las versiones, nada más', () => {
    expect(componer({ ...clasif, valor: 'de otro tipo' }, V)).toBe(
      ['Reporte: No clasifica o la clave no es correcta', 'Descripción: BALATA DE PRUEBA', 'Clave que dio la herramienta: 25172003', '', `Versión de la herramienta: ${V.herramienta}`, `Versión de los catálogos: ${V.catalogos}`].join('\n'),
    );
    expect(componer({ ...clasif, dada: '' }, V)).toContain('Clave que dio la herramienta: ninguna');
  });

  it('catálogo', () => {
    expect(componer({ ...cat, enlace: 'https://www.sat.gob.mx/' }, V)).toContain(
      'Catálogo: c_TipoPermiso (Permisos de la SICT)\nClave o valor: TPAF99\nQué está mal: Falta en la herramienta\nFuente oficial: https://www.sat.gob.mx/\n',
    );
  });

  it('lo que agrega la herramienta no parece un dato personal, y lo más largo posible cabe', () => {
    expect(buscarPersonales(componer(clasif, V))).toEqual([]);
    expect(buscarPersonales(componer(cat, V))).toEqual([]);
    const x = (n: number) => 'x'.repeat(n);
    const largo = { descripcion: x(MAXIMO.descripcion), valor: x(MAXIMO.valor), enlace: x(MAXIMO.enlace), comentario: x(MAXIMO.comentario) };
    expect(errorTexto(componer({ ...clasif, ...largo }, V))).toBeNull();
    expect(errorTexto(componer({ ...cat, ...largo }, V))).toBeNull();
  });
});

describe('recorrido', () => {
  const abrir = (entrega: Entrega = entregaSimulada(undefined, 0), datos: Partial<Datos> = clasif, espera?: number) => {
    const s = new SesionReporte(entrega, () => V, espera);
    s.abrir(datos);
    return s;
  };
  const con = (r: ResultadoEnvio) => ({ enviar: vi.fn(() => Promise.resolve(r)) });

  it('no avanza con datos incompletos ni envía antes de revisar', async () => {
    const e = con({ estado: 'enviado' });
    const s = abrir(e, {});
    expect(s.continuar()).toBe(false);
    expect(s.obtener()).toMatchObject({ paso: 'datos', revisado: true });
    await s.enviar();
    expect(e.enviar).not.toHaveBeenCalled();
  });

  it('envía exactamente el texto editado, una sola vez, y al terminar lo olvida', async () => {
    const e = con({ estado: 'enviado' });
    const s = abrir(e);
    s.continuar();
    s.editar('Texto corregido a mano');
    await Promise.all([s.enviar(), s.enviar()]);
    expect(e.enviar).toHaveBeenCalledExactlyOnceWith({ texto: 'Texto corregido a mano', sitio: '', ms: expect.any(Number) }, expect.any(AbortSignal));
    expect(s.obtener()).toMatchObject({ paso: 'enviado', texto: '', datos: VACIO });
    s.abrir(clasif);
    expect(s.obtener()).toMatchObject({ paso: 'datos', datos: clasif });
    s.continuar();
    expect(s.obtener().texto).toBe(componer(clasif, V));
  });

  it.each([
    ['falla', { enviar: () => Promise.reject(new Error('sin red')) }, 'fallo'],
    ['no responde', entregaSimulada(undefined, 60_000), 'fallo'],
    ['hay demasiados', con({ estado: 'limite', minutos: 5 }), 'limite'],
  ] as const)('si %s, conserva el texto y deja intentar de nuevo', async (_, entrega, estado) => {
    const s = abrir(entrega, clasif, 20);
    s.continuar();
    s.editar('Texto corregido a mano');
    await s.enviar();
    expect(s.obtener()).toMatchObject({ paso: 'revisar', texto: 'Texto corregido a mano', envio: { estado } });
  });

  it('volver y continuar conserva lo editado; si cambian los datos, lo arma de nuevo y lo avisa', () => {
    const s = abrir();
    s.continuar();
    s.editar('Editado a mano');
    s.volver();
    s.continuar();
    expect(s.obtener()).toMatchObject({ texto: 'Editado a mano', rearmado: false });
    s.volver();
    s.cambiar({ esperada: '25172011' });
    s.continuar();
    expect(s.obtener().texto).toContain('25172011');
    expect(s.obtener().rearmado).toBe(true);
  });

  it('al salir después de enviar, lo siguiente empieza de cero', async () => {
    const s = abrir();
    s.continuar();
    await s.enviar();
    s.cerrar();
    expect(s.obtener()).toMatchObject({ abierto: false, paso: 'datos', datos: VACIO });
  });

  it('cerrar no borra lo escrito; abrir desde otro resultado empieza de nuevo', () => {
    const s = abrir();
    s.cambiar({ comentario: 'a medias' });
    s.cerrar();
    s.salir();
    expect(s.obtener()).toMatchObject({ abierto: false, datos: { comentario: 'a medias' } });
    s.abrir({ ...clasif });
    expect(s.obtener().datos.comentario).toBe('a medias');
    s.abrir({ ...clasif, descripcion: 'OTRO' });
    expect(s.obtener().datos).toMatchObject({ descripcion: 'OTRO', comentario: '' });
  });
});
