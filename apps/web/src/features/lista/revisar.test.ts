/** Reglas del semáforo: casos sintéticos (umbrales exactos) y la lista de ejemplo con el catálogo real. */
import type { Candidato, DatosPeligrosos, EntradaDiccionario, FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ResultadoLote } from '../../worker/protocol.ts';
import { ServicioCatalogo } from '../../worker/servicio.ts';
import { armarArticulos, detectarColumnas, SIN_COLUMNAS, type Articulo } from './columnas.ts';
import { hojaEjemplo } from './ejemplo.ts';
import { tablaSalida } from './exportar.ts';
import { crearFila, elegirClave, indexarPeligrosos, revisar, sugerenciaSegura } from './revisar.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const servicio = new ServicioCatalogo(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));
const peligrosos = indexarPeligrosos(leer<DatosPeligrosos>('peligrosos.json'));

const art = (p: Partial<Articulo>): Articulo => ({ id: 0, fila: 2, codigo: '', descripcion: 'PIEZA', clave: '', claveTexto: p.clave ?? '', onu: '', embalaje: '', ...p });
/** Candidata con `puntos` (por omisión, los mismos que el porcentaje). */
const cand = (code: string, score: number, mp = '0', puntos = score): Candidato => ({ code, desc: `Desc ${code}`, sim: '', mp, score, puntos, parts: { H: puntos, T: 0, C: 0, X: 0, D: 0, P: 0 }, why: [] });

/** Resultado de lote sintético: `top` y, si hay clave, su posición entre las candidatas. */
function lote(top: Candidato[], clave?: string, actual?: Candidato | null, existe = true): ResultadoLote {
  const pos = clave ? top.findIndex((c) => c.code === clave) : -1;
  const c = actual !== undefined ? actual : (top[pos] ?? null);
  return {
    leido: 'pieza',
    palabras: ['pieza'],
    diccionario: false,
    correcciones: [],
    top,
    actual: clave ? { clave, enCatalogo: existe ? { code: clave, desc: `Desc ${clave}`, sim: '', mp: c?.mp ?? '0' } : null, candidato: c, posicion: c ? (pos >= 0 ? pos : 3) : -1 } : null,
  };
}

describe('revisar (umbrales del original)', () => {
  it('la clave actual es la sugerida → correcta', () => {
    const r = revisar(art({ clave: '11111111' }), lote([cand('11111111', 95), cand('22222222', 80)], '11111111'), null);
    expect(r.estado).toBe('correcta');
    expect(r.compat).toBe(95);
    expect(r.observaciones[0]?.texto).toContain('Es la clave sugerida');
  });

  it('sugerida ≥ 75 % y 8 puntos arriba de la actual → incorrecta', () => {
    const r = revisar(art({ clave: '22222222' }), lote([cand('11111111', 90), cand('22222222', 82)], '22222222'), null);
    expect(r.estado).toBe('incorrecta');
  });

  it('diferencia de 7 puntos → correcta (compatible)', () => {
    const r = revisar(art({ clave: '22222222' }), lote([cand('11111111', 90), cand('22222222', 83)], '22222222'), null);
    expect(r.estado).toBe('correcta');
    expect(r.observaciones.map((o) => o.texto).join(' ')).toContain('queda un poco arriba: compáralas');
  });

  it('la actual se busca entre las 5 primeras, como en el XML: cuarta a 3 puntos → correcta; sexta → incorrecta', () => {
    const cuarta = lote([cand('11111111', 88), cand('22222222', 87), cand('33333333', 86)], '44444444', cand('44444444', 85));
    expect(revisar(art({ clave: '44444444' }), cuarta, null).estado).toBe('correcta');
    const sexta = { ...cuarta, actual: { ...cuarta.actual!, posicion: 5 } };
    expect(revisar(art({ clave: '44444444' }), sexta, null).estado).toBe('incorrecta');
  });

  it('entre 70 y 74 % no alcanza para decir que la actual está mal', () => {
    expect(revisar(art({ clave: '22222222' }), lote([cand('11111111', 74), cand('22222222', 5)], '22222222'), null).estado).toBe('dudosa');
    expect(revisar(art({ clave: '22222222' }), lote([cand('11111111', 75), cand('22222222', 5)], '22222222'), null).estado).toBe('incorrecta');
  });

  it('actual < 65 % y la sugerida tampoco es clara (< 75 %) → dudosa', () => {
    const actual = cand('22222222', 50);
    const r = revisar(art({ clave: '22222222' }), lote([cand('11111111', 68)], '22222222', actual), null);
    expect(r.estado).toBe('dudosa');
    expect(r.observaciones[0]?.texto).toContain('solo tiene 50 %');
  });

  it('compara puntos, no porcentajes: la segunda siempre tiene un porcentaje bajo', () => {
    const cerca = revisar(art({ clave: '22222222' }), lote([cand('11111111', 82, '0', 90), cand('22222222', 14, '0', 83)], '22222222'), null);
    expect(cerca.estado).toBe('correcta');
    const lejos = revisar(art({ clave: '22222222' }), lote([cand('11111111', 95, '0', 90), cand('22222222', 5, '0', 78)], '22222222'), null);
    expect(lejos.estado).toBe('incorrecta');
  });

  it('empate: la clave actual del grupo es correcta y se pide comparar; sin clave, elige la persona', () => {
    const top = [cand('11111111', 48, '0', 65), cand('22222222', 40, '0', 64)];
    for (const clave of ['11111111', '22222222']) {
      const r = revisar(art({ clave }), lote(top, clave), null);
      expect(r.estado).toBe('correcta');
      expect(r.observaciones[1]?.texto).toBe('Empatan 11111111 · Desc 11111111 y 22222222 · Desc 22222222: comprueba que la tuya sea la que mejor describe el artículo.');
    }
    const f = crearFila(art({}), lote(top), null);
    expect(f.revision.estado).toBe('sin-clave');
    expect(f.revision.observaciones[0]?.texto).toContain('elige tú');
    expect(sugerenciaSegura(f)).toBe(false);
    // Entre las dos no llegan a 60 %: el empate no la salva.
    expect(revisar(art({ clave: '11111111' }), lote([cand('11111111', 20, '0', 45), cand('22222222', 18, '0', 44)], '11111111'), null).estado).toBe('dudosa');
  });

  it('confianza baja (< 60 %) aunque sea la sugerida → dudosa', () => {
    expect(revisar(art({ clave: '11111111' }), lote([cand('11111111', 55)], '11111111'), null).estado).toBe('dudosa');
  });

  it('clave que no está en el catálogo → inexistente', () => {
    const r = revisar(art({ clave: '99999999' }), lote([cand('11111111', 95)], '99999999', null, false), null);
    expect(r.estado).toBe('inexistente');
    expect(r.observaciones[0]).toEqual({ tono: 'error', texto: 'La clave 99999999 no existe en el catálogo del SAT para Carta Porte.' });
  });

  it('clave "1" sin clave ONU → falta material peligroso', () => {
    const r = revisar(art({ clave: '11111111' }), lote([cand('11111111', 95, '1')], '11111111'), null);
    expect(r.estado).toBe('peligroso');
    expect(r.etiqueta).toBe('Falta material peligroso');
  });

  it('clave ONU con clave no peligrosa → material peligroso con error', () => {
    const r = revisar(art({ clave: '11111111', onu: '1950', embalaje: '4G' }), lote([cand('11111111', 95, '0')], '11111111'), peligrosos);
    expect(r.estado).toBe('peligroso');
    expect(r.etiqueta).toBe('Material peligroso con error');
  });

  it('ONU de explosivo en algo que no es explosivo → error; ONU sin embalaje → falta', () => {
    const r = revisar(art({ clave: '11111111', onu: '0005' }), lote([cand('11111111', 95, '0,1')], '11111111'), peligrosos);
    const textos = r.observaciones.map((o) => o.texto).join(' ');
    expect(textos).toContain('es de un explosivo');
    expect(textos).toContain('falta el embalaje');
    expect(r.etiqueta).toBe('Falta material peligroso');
  });

  it('embalaje inexistente → error de material peligroso', () => {
    const r = revisar(art({ clave: '11111111', onu: '1950', embalaje: 'XX9' }), lote([cand('11111111', 95, '0,1')], '11111111'), peligrosos);
    expect(r.estado).toBe('peligroso');
    expect(r.observaciones.map((o) => o.texto).join(' ')).toContain('El embalaje XX9 no existe');
  });

  it('servicio: no lleva Carta Porte', () => {
    expect(revisar(art({ descripcion: 'Flete local', clave: '11111111' }), lote([cand('11111111', 95)], '11111111'), null).estado).toBe('servicio');
  });

  it('sin clave → sin-clave con la sugerida', () => {
    const r = revisar(art({}), lote([cand('11111111', 95, '1')]), null);
    expect(r.estado).toBe('sin-clave');
    expect(r.observaciones.map((o) => o.texto).join(' ')).toContain('La clave sugerida es material peligroso');
  });
});

describe('revisar con confirmaciones', () => {
  const confirmado = (top: Candidato[], clave?: string): ResultadoLote => ({ ...lote(top, clave), confirmada: { clave: top[0]?.code ?? '', descripcion: 'PIEZA', por: 'texto' } });

  it('la clave actual es la confirmada → «Confirmada por ti» aunque la confianza sea baja', () => {
    const r = revisar(art({ clave: '11111111' }), confirmado([cand('11111111', 40), cand('22222222', 38)], '11111111'), null);
    expect(r).toMatchObject({ estado: 'confirmada', etiqueta: 'Confirmada por ti' });
    expect(r.observaciones.map((o) => o.texto)).toEqual(['Es la clave que confirmaste para esta descripción.']);
  });

  it('otra clave → incorrecta aunque la diferencia sea chica; sin clave → úsala', () => {
    const r = revisar(art({ clave: '22222222' }), confirmado([cand('11111111', 61), cand('22222222', 60)], '22222222'), null);
    expect(r.estado).toBe('incorrecta');
    expect(r.observaciones[0]).toMatchObject({ tono: 'error', texto: 'Confirmaste 11111111 · Desc 11111111 para esta descripción: cámbiala.' });
    const sin = revisar(art({}), confirmado([cand('11111111', 61)]), null);
    expect(sin.estado).toBe('sin-clave');
    expect(sin.observaciones[0]?.texto).toContain(': úsala.');
    expect(sugerenciaSegura(crearFila(art({}), confirmado([cand('11111111', 61)]), null))).toBe(true);
  });

  it('el material peligroso pesa más que la confirmación; un servicio confirmado no se marca como servicio', () => {
    const r = revisar(art({ clave: '11111111' }), confirmado([cand('11111111', 90, '1')], '11111111'), peligrosos);
    expect(r.estado).toBe('peligroso');
    expect(revisar(art({ descripcion: 'SERVICIO DE INSTALACION', clave: '11111111' }), confirmado([cand('11111111', 90)], '11111111'), null).estado).toBe('confirmada');
  });

  it('confirmación ignorada (la clave ya no existe) → advertencia; parecida → nota', () => {
    const ignorada = revisar(art({ clave: '11111111' }), { ...lote([cand('11111111', 95)], '11111111'), confirmadaIgnorada: { clave: '99999999', descripcion: 'PIEZA', por: 'texto' } }, null);
    expect(ignorada.estado).toBe('correcta');
    expect(ignorada.observaciones[0]).toMatchObject({ tono: 'advertencia' });
    expect(ignorada.observaciones[0]?.texto).toContain('99999999');
    const top = { ...cand('11111111', 95), confirmacion: { tipo: 'parecida' as const, descripcion: 'PIEZA GRANDE', similitud: 0.5, proporcion: 1 } };
    expect(revisar(art({ clave: '11111111' }), lote([top], '11111111'), null).observaciones[0]?.texto).toContain('«PIEZA GRANDE»');
  });

  it('confirmada para otra descripción que se lee igual: reglas normales, sin «Confirmada por ti» ni «para esta descripción»', () => {
    const mismaPieza = (top: Candidato[], clave?: string): ResultadoLote => ({
      ...lote(top, clave),
      confirmada: { clave: top[0]?.code ?? '', descripcion: 'PIEZA DELANTERA', por: 'palabras' },
    });
    const top = [{ ...cand('11111111', 90), confirmacion: { tipo: 'exacta' as const, descripcion: 'PIEZA DELANTERA', por: 'palabras' as const } }, cand('22222222', 70)];
    const igual = revisar(art({ descripcion: 'PIEZA TRASERA', clave: '11111111' }), mismaPieza(top, '11111111'), null);
    expect(igual.estado).toBe('correcta');
    const otra = revisar(art({ descripcion: 'PIEZA TRASERA', clave: '22222222' }), mismaPieza(top, '22222222'), null);
    expect(otra.estado).toBe('incorrecta');
    const textos = [...igual.observaciones, ...otra.observaciones].map((o) => o.texto).join(' ');
    expect(textos).toContain('va primero porque confirmaste «PIEZA DELANTERA», que se lee como la misma pieza');
    expect(textos).not.toContain('para esta descripción');
    // Con baja compatibilidad no se usa en bloque: solo la misma descripción salta el 70 %.
    const baja = [{ ...top[0]!, score: 61 }];
    expect(sugerenciaSegura(crearFila(art({ descripcion: 'PIEZA TRASERA' }), mismaPieza(baja), null))).toBe(false);
    expect(sugerenciaSegura(crearFila(art({}), { ...lote(baja), confirmada: { clave: '11111111', descripcion: 'PIEZA', por: 'texto' } }, null))).toBe(true);
  });

  it('confirmación ignorada de otra descripción: la nombra en vez de decir «esta descripción»', () => {
    const r = revisar(art({ clave: '11111111' }), { ...lote([cand('11111111', 95)], '11111111'), confirmadaIgnorada: { clave: '99999999', descripcion: 'PIEZA DELANTERA', por: 'palabras' } }, null);
    expect(r.observaciones[0]?.texto).toBe('Confirmaste la clave 99999999 para «PIEZA DELANTERA», que se lee como la misma pieza, pero ya no está en el catálogo del SAT: se ignoró.');
  });

  it('elegir con confirmación marca la fila; sin confirmación, como antes', () => {
    const f = crearFila(art({ clave: '22222222' }), lote([cand('11111111', 90), cand('22222222', 70)], '22222222'), null);
    expect(elegirClave(f, '11111111', null, true)).toMatchObject({ confirmadaAqui: true, revision: { estado: 'confirmada' } });
    expect(elegirClave(f, '11111111', null)).toMatchObject({ confirmadaAqui: false, revision: { estado: 'correcta' } });
    const g = elegirClave(f, '11111111', null, true);
    expect(elegirClave(g, '11111111', null, true)).toBe(g);
    expect(elegirClave(g, null, null)).toMatchObject({ elegida: null, confirmadaAqui: false, revision: { estado: 'incorrecta' } });
  });
});

describe('elegirClave', () => {
  const a = art({ clave: '22222222' });
  const r = lote([cand('11111111', 90), cand('22222222', 70)], '22222222');

  it('usar la sugerida vuelve a revisar la fila con esa clave', () => {
    const f = crearFila(a, r, null);
    expect(f.revision.estado).toBe('incorrecta');
    expect(sugerenciaSegura(f)).toBe(true);
    const g = elegirClave(f, '11111111', null);
    expect(g.elegida).toBe('11111111');
    expect(g.revision.estado).toBe('correcta');
    expect(g.revision.observaciones[0]?.texto).toBe('Cambiaste la clave 22222222 por 11111111.');
    expect(sugerenciaSegura(g)).toBe(false);
    expect(g.busqueda).toContain('11111111');
  });

  it('elegir la clave actual o null deshace', () => {
    const g = elegirClave(crearFila(a, r, null), '11111111', null);
    expect(elegirClave(g, null, null).elegida).toBeNull();
    expect(elegirClave(g, '22222222', null).revision.estado).toBe('incorrecta');
  });
});

describe('lista de ejemplo con el catálogo real', () => {
  const hoja = hojaEjemplo();
  const d = detectarColumnas(hoja.filas);
  const { articulos } = armarArticulos(hoja.filas, d.encabezado, d.columnas, hoja.inicio);
  const estados = Object.fromEntries(
    articulos.map((a) => [a.descripcion, revisar(a, servicio.clasificarArticulo({ descripcion: a.descripcion, clave: a.clave }, { limite: 80, top: 3 }), peligrosos).estado]),
  );

  it('detecta las 5 columnas por encabezado', () => {
    expect(d).toEqual({ encabezado: 0, columnas: { codigo: 0, descripcion: 1, clave: 2, onu: 3, embalaje: 4 }, seguro: true });
    expect(articulos).toHaveLength(13);
  });

  it('cubre todos los estados del semáforo', () => {
    expect(estados).toEqual({
      'AMORTIGUADOR DELANTERO': 'correcta',
      'FILTRO DE ACEITE': 'incorrecta',
      'LLANTA 11R22.5': 'correcta',
      'BOLSA DE AIRE PARA SUSPENSION': 'sin-clave',
      'CASCO DE SEGURIDAD': 'inexistente',
      'ESPEJO RETROVISOR': 'incorrecta',
      'PINTURA EN AEROSOL NEGRO': 'correcta',
      KEROSENE: 'peligroso',
      'BATERIA 12V': 'correcta',
      'AEROSOL LIMPIADOR DE CONTACTOS': 'dudosa',
      'GUANTES DE CARNAZA': 'correcta',
      'SERVICIO DE INSTALACION': 'servicio',
      'FARO DELANTERO': 'correcta',
    });
  });

  it('sin columna ONU, las claves "0,1" piden declarar MaterialPeligroso', () => {
    const a = articulos.find((x) => x.descripcion === 'BATERIA 12V') as Articulo;
    const r = revisar({ ...a, onu: '', embalaje: '' }, servicio.clasificarArticulo({ descripcion: a.descripcion, clave: a.clave }, { limite: 80, top: 3 }), null);
    expect(r.observaciones.some((o) => o.texto.includes('MaterialPeligroso="No"'))).toBe(true);
  });

  it('las columnas vacías no estorban', () => {
    expect(armarArticulos(hoja.filas, 0, { ...SIN_COLUMNAS, descripcion: 1 }).articulos[0]?.clave).toBe('');
  });
});

describe('productos sin clave propia y descripciones que no alcanzan', () => {
  const fila = (descripcion: string, clave = '') => crearFila(art({ descripcion, clave }), servicio.clasificarArticulo({ descripcion, clave }, { limite: 80, top: 3 }), peligrosos);
  const texto = (f: ReturnType<typeof fila>) => f.revision.observaciones.map((o) => o.texto).join(' | ');

  it('AdBlue: dice qué es y pide confirmar; nunca «incorrecta»', () => {
    const suya = fila('UREA ADBLUE', '12352123');
    expect(suya.revision.estado).toBe('dudosa');
    expect(texto(suya)).toContain('Solución de urea al 32.5 %');
    expect(texto(suya)).toContain('es una de las aproximadas: confirma que le queda');
    const otra = fila('ADBLUE PORRON 20 L', '10171601');
    expect(otra.revision.estado).toBe('dudosa');
    expect(texto(otra)).toContain('Las sugeridas son aproximadas');
    expect(sugerenciaSegura(otra)).toBe(false);
    expect(fila('ADBLUE').revision.estado).toBe('sin-clave');
  });

  it('muy general: no juzga la clave y dice cómo escribirla', () => {
    for (const clave of ['', '25171700']) {
      const f = fila('GOMITAS PARA MANITA', clave);
      expect(f.revision.estado).toBe('general');
      expect(texto(f)).toContain('Escríbela así: «empaque de hule para conexión de aire de freno»');
      expect(sugerenciaSegura(f)).toBe(false);
    }
    expect(texto(fila('GOMITAS', '25171700'))).toContain('Puede ser: Pieza de vehículo, Empaque o sello, Dulces y chocolates');
  });

  it('si nada coincide no sugiere claves, y una clave que no existe sigue siendo error', () => {
    const f = fila('ZORBITRAN 3000', '25171700');
    expect(f.revision.estado).toBe('general');
    expect(f.resultado.top).toEqual([]);
    expect(fila('ZORBITRAN 3000', '99999999').revision.estado).toBe('inexistente');
  });

  it('una clave confirmada quita el aviso', () => {
    const f = elegirClave(fila('GOMITAS PARA MANITA', '25171700'), '31181700', peligrosos, true);
    expect(f.revision.estado).toBe('confirmada');
    expect(texto(f)).not.toContain('Escríbela así');
  });

  it('sale en la descarga', () => {
    const t = tablaSalida([fila('GOMITAS PARA MANITA', '25171700')], { codigo: false, onu: false, embalaje: false });
    const de = (titulo: string) => t.filas[0]?.[t.titulos.indexOf(titulo)];
    expect(de('Estado')).toBe('Descripción muy general');
    expect(de('Observaciones')).toContain('Escríbela así');
  });
});
