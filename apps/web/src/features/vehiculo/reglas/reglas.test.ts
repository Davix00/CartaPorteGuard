import { Clasificador, remolquesDeConfiguracion, validarTextoXml, type DatosAutotransporte, type DatosPeligrosos, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aNumero, avisos, CAMPOS_VACIOS, paraCopiar, pesoDesdeKilos, type Campos } from './campos.ts';
import { clave, permiso, posibles, SIN_PERMISO, sinClave, subTipos } from './configurar.ts';
import { leer } from './leer.ts';
import { CONSULTA, MODELOS } from './modelos.ts';
import { preguntasDe, type Caso, type IdPregunta, type Respuestas } from './preguntas.ts';
import { REMOLQUES } from './remolques.ts';

const datos = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const cat = datos<DatosAutotransporte>('autotransporte.json');
const conEjes = cat.configAutotransporte.filter((c) => c.ejes !== null);

const caso = (texto: string, respuestas: Respuestas = {}): Caso => ({ lectura: leer(texto), respuestas });
const faltan = (c: Caso): IdPregunta[] => preguntasDe(c).filter((p) => !p.valor).map((p) => p.id);
const siguiente = (c: Caso) => faltan(c)[0];

/** Recorre todas las respuestas posibles, incluida «otra cantidad». El tipo de remolque no cambia el camino: basta uno. */
function recorrer(inicio: Caso): Caso[] {
  const fin: Caso[] = [];
  const ir = (c: Caso) => {
    const p = preguntasDe(c).find((x) => !x.valor);
    if (!p) return void fin.push(c);
    const opciones = p.id === 'subTipo' ? p.opciones.slice(0, 1) : p.id === 'subTipo2' ? p.opciones.slice(0, 2) : p.opciones;
    for (const o of opciones) ir({ ...c, respuestas: { ...c.respuestas, [p.id]: o.valor } });
  };
  ir(inicio);
  return fin;
}
const FINALES = recorrer(caso(''));

describe('catálogos', () => {
  it('los tipos de remolque son los de c_SubTipoRem', () => {
    expect(REMOLQUES.map((r) => r.clave).sort()).toEqual(cat.subTipoRem.map((r) => r.clave).sort());
    const plano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    for (const r of REMOLQUES) expect(plano(r.nombre)).toBe(plano(cat.subTipoRem.find((x) => x.clave === r.clave)!.descripcion));
  });
});

describe('claves de configuración', () => {
  it('se llega a todas las claves del catálogo que tienen ejes, y a ninguna otra', () => {
    expect([...new Set(FINALES.map(clave).filter(Boolean))].sort()).toEqual(conEjes.map((c) => c.clave).sort());
    expect(posibles(caso(''))).toEqual(conEjes.map((c) => c.clave).sort());
  });

  it('ninguna combinación incumple la columna Remolque (CP184)', () => {
    for (const c of FINALES) {
      const k = clave(c);
      if (!k) {
        expect(sinClave(c)).toBe(true);
        continue;
      }
      const n = subTipos(c).length;
      const regla = conEjes.find((x) => x.clave === k)!.remolque;
      if (regla === '0') expect(n, k).toBe(0);
      if (regla === '1') expect(n, k).toBe(remolquesDeConfiguracion(k));
      if (regla === '0,1') expect(n, k).toBeLessThanOrEqual(1);
    }
  });

  it('VL se resuelve con remolque y sin él', () => {
    expect(new Set(FINALES.filter((c) => clave(c) === 'VL').map((c) => subTipos(c).length))).toEqual(new Set([0, 1]));
  });

  it('«otra cantidad de ejes» no da una clave parecida', () => {
    const c = caso('torton', { remolque: 'si', ejesRem: 'otro' });
    expect([clave(c), sinClave(c), faltan(c)]).toEqual([null, true, []]);
  });

  it('cada clave escrita tal cual se entiende', () => {
    for (const { clave: k } of conEjes) expect(posibles(caso(k)), k).toEqual([k]);
  });
});

describe('XML armado con cada resultado', () => {
  const motor = new Clasificador(datos<FilaCatalogo[]>('catalogo.json'), datos<EntradaDiccionario[]>('diccionario.json'));
  const catalogos = { peligrosos: datos<DatosPeligrosos>('peligrosos.json'), autotransporte: cat };
  const base = readFileSync(new URL('../../../../../../packages/engine/src/xml/__fixtures__/correcto.xml', import.meta.url), 'utf8');
  const NODO = /<cartaporte31:Autotransporte[\s\S]*<\/cartaporte31:Autotransporte>/;

  function xml(c: Caso): string {
    const p = permiso(c)!;
    const campos: Campos = { ...CAMPOS_VACIOS, permiso: 'PERMISO0001', placa: 'aaa111b', anio: '2021', vacio: '1,480', carga: '820', placa1: 'BBB222C', placa2: 'CCC333D', aseguradora: 'ASEGURADORA DE PRUEBA', poliza: 'RC000123' };
    campos.peso = pesoDesdeKilos(campos)!;
    const st = subTipos(c);
    const a = avisos(campos, { remolques: st.length, sinNumero: p.frase !== null, anioActual: 2026 });
    expect(a).toEqual({});
    const v = (id: keyof Campos) => paraCopiar(campos, id, a[id])!;
    const rems = st.map((s, i) => `<cartaporte31:Remolque SubTipoRem="${s}" Placa="${v(i ? 'placa2' : 'placa1')}"/>`).join('');
    return base.replace(
      NODO,
      `<cartaporte31:Autotransporte PermSCT="${p.clave}" NumPermisoSCT="${p.frase ?? v('permiso')}">
        <cartaporte31:IdentificacionVehicular ConfigVehicular="${clave(c)}" PesoBrutoVehicular="${v('peso')}" PlacaVM="${v('placa')}" AnioModeloVM="${v('anio')}"/>
        <cartaporte31:Seguros AseguraRespCivil="${v('aseguradora')}" PolizaRespCivil="${v('poliza')}"/>
        ${rems ? `<cartaporte31:Remolques>${rems}</cartaporte31:Remolques>` : ''}
      </cartaporte31:Autotransporte>`,
    );
  }

  it('pasa el validador sin errores ni advertencias del vehículo', () => {
    // Un XML por cada dato distinto que llega al nodo: muchas respuestas llevan al mismo.
    const distintos = new Map<string, Caso>();
    for (const c of FINALES) if (clave(c) && permiso(c)?.clave) distintos.set([clave(c), subTipos(c), permiso(c)!.clave, permiso(c)!.frase].join('|'), c);
    expect(distintos.size).toBeGreaterThan(90);
    for (const [id, c] of distintos) {
      const r = validarTextoXml(xml(c), motor, catalogos, { usarDom: false });
      if (!r.ok) throw new Error(r.error);
      expect(r.validacion.hallazgos.filter((h) => h.seccion === 'vehiculo').map((h) => h.regla), id).toEqual([]);
    }
  });
});

describe('modelos', () => {
  it('hay 40 o más, sin alias repetidos', () => {
    expect(MODELOS.length).toBeGreaterThanOrEqual(40);
    const alias = MODELOS.flatMap((m) => m.alias);
    expect(alias.filter((a, i) => alias.indexOf(a) !== i)).toEqual([]);
    for (const a of alias) expect(a).toMatch(/^[a-z0-9]+$/);
  });

  it('lo confirmado trae fuente y versiones; lo demás no afirma ninguna', () => {
    expect(CONSULTA).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const m of MODELOS) {
      if (m.confirmado) expect(m.fuente?.url && m.atras.length, m.id).toBeTruthy();
      else expect(m.atras, m.id).toEqual([]);
      if (m.fuente) expect(m.fuente.url, m.id).toMatch(/^https:\/\//);
    }
  });

  it.each(MODELOS.map((m) => [m.nombre, m] as const))('%s: se reconoce por su nombre y solo se salta la pregunta si está confirmado', (_, m) => {
    for (const a of m.alias) expect(leer(a).modelo?.id, a).toBe(m.id);
    expect(leer(m.nombre).modelo?.id).toBe(m.id);
    const c = caso(m.nombre);
    if (m.clase === 'ambos') expect(siguiente(c)).toBe('tipo');
    else if (m.clase === 'tracto') expect(siguiente(c)).toBe('ejesTracto');
    else expect(siguiente(c)).toBe(m.confirmado && m.atras.length === 1 ? 'remolque' : 'atras');
  });
});

describe('texto libre', () => {
  it.each([
    ['np 300', 'np300'], ['Nissan NP-300 estacas', 'np300'], ['nissan np300 doble cabina', 'np300'], ['frontier', 'frontier'], ['t 680', 't680'], ['m2 106', 'm2'], ['urvan', 'urvan'], ['urban panel', 'urvan'],
    ['ford transit 250 van', 'transit'], ['Transit Courier', 'courier'], ['Hino 816', 'hino816'], ['hino serie 500 1018', 'hino1018'], ['Freightliner FL 1217 R', 'fl1217'], ['fl360 915', 'fl360-915'],
    ['F 350 con redilas', 'f350'], ['ford 350', 'f350'], ['saveriro', 'saveiro'], ['frontir', 'frontier'], ['ram 4000 chasis cabina con caja seca', 'ram4000'], ['kenwort t680', 't680'],
  ])('«%s»', (texto, id) => expect(leer(texto).modelo?.id).toBe(id));

  it.each([
    ['trailer', 'tracto'], ['tráiler caja seca', 'tracto'], ['thorton', 'torton'], ['torton', 'torton'], ['camion rabon', 'rabon'], ['pick up', 'camioneta'], ['camioneta de 3 1/2', 'camioneta'], ['full', 'full'],
    ['camión', 'camion'], ['auto sedán', 'camioneta'], ['Freightliner M2 rabón', 'rabon'], ['m2 torton 6x4', 'torton'], ['doble semirremolque', 'full'], ['hilux con trailer', 'camioneta'],
  ])('«%s» es %s', (texto, tipo) => expect(leer(texto).dados.tipo?.valor).toBe(tipo));

  it.each(['asdf', 'zzz 999', '', '   ', '¿?', '20 m2 de piso', 'lorem ipsum', '<script>'])('«%s» pasa al camino guiado, sin clave', (texto) => {
    const c = caso(texto);
    expect([c.lectura.desconocido, siguiente(c), clave(c)]).toEqual([true, 'tipo', null]);
  });

  it('un T680 no se confunde con un T880 ni una marca sola con un modelo', () => {
    expect(leer('t880').modelo?.id).toBe('t880');
    expect(leer('t780').modelo).toBeNull();
    expect(leer('kenworth')).toMatchObject({ modelo: null, marca: 'Kenworth' });
    expect(siguiente(caso('kenworth'))).toBe('tipo');
  });

  it.each([['plataforma de 40 pies', 'CTR021'], ['portacontenedor', 'CTR010'], ['porta contenedor 40', 'CTR010'], ['caja seca 53', 'CTR007'], ['tolva', 'CTR029'], ['cama baja', 'CTR009']])(
    '«%s» es solo el remolque: pregunta qué lo mueve',
    (texto, st) => {
      const c = caso(texto);
      expect([c.lectura.soloRemolque, siguiente(c), c.lectura.dados.subTipo?.valor]).toEqual([true, 'tipo', st]);
      expect(subTipos(caso(texto, { tipo: 'tracto', ejesTracto: '3', ejesSemi: '2' }))).toEqual([st]);
    },
  );

  it('una plataforma montada en el chasis no se toma como remolque: se pregunta', () => {
    for (const t of ['ram 4000 plataforma', 'torton con plataforma', 'np300 con caja', 'rabon caja seca']) {
      expect(faltan(caso(t))[0], t).toBe('remolque');
      expect(leer(t).dados.subTipo, t).toBeUndefined();
    }
    const c = caso('kenworth con plataforma', { tipo: 'torton', remolque: 'si', ejesRem: '2' });
    expect(siguiente(c)).toBe('subTipo');
  });

  it('camioneta o torton con remolque aparte', () => {
    const vl = caso('np300 con remolque plataforma');
    expect([clave(vl), subTipos(vl)]).toEqual(['VL', ['CTR021']]);
    expect(posibles(caso('torton con remolque'))).toEqual(['C3R2', 'C3R3']);
    expect(posibles(caso('rabón con remolque'))).toEqual(['C2R2', 'C2R3']);
  });

  it('las motos no tienen clave ni preguntas', () => {
    for (const t of ['moto', 'motocicleta italika', 'moto carro', 'bicicleta']) {
      const c = caso(t);
      expect([c.lectura.moto, sinClave(c), clave(c), preguntasDe(c)]).toEqual([true, true, null, []]);
    }
  });
});

describe('nada se da por hecho', () => {
  it('flete, carga útil y permiso siempre se preguntan, aunque el modelo esté confirmado', () => {
    for (const m of MODELOS) {
      const l = leer(`${m.nombre} con flete y permiso`);
      for (const id of ['flete', 'carga', 'persona', 'permiso'] as const) expect(l.dados[id], m.id).toBeUndefined();
    }
    expect(faltan(caso('np300 sin remolque'))).toEqual(['flete']);
    expect(faltan(caso('np300 sin remolque', { flete: 'propio' }))).toEqual(['carga']);
  });

  it('la respuesta manda sobre la ficha y se puede cambiar el tipo', () => {
    expect(clave(caso('ram 4000', { atras: 'sencilla', remolque: 'no' }))).toBe('VL');
    expect(clave(caso('ram 4000', { tipo: 'torton', remolque: 'no' }))).toBe('C3');
  });
});

describe('permiso', () => {
  const p = (r: Respuestas, texto = 'np300 sin remolque') => permiso(caso(texto, r));
  it('la excepción es solo para transporte privado: menos de 4 t, u 8 t si es empresa', () => {
    expect(p({ flete: 'propio', carga: 'menos4', permiso: 'no' })).toMatchObject({ clave: 'TPXX00', frase: SIN_PERMISO });
    expect(p({ flete: 'propio', carga: 'de4a8', permiso: 'no' })).toBeNull();
    expect(p({ flete: 'propio', carga: 'de4a8', persona: 'moral', permiso: 'no' })).toMatchObject({ clave: 'TPXX00', frase: SIN_PERMISO });
    expect(p({ flete: 'propio', carga: 'de4a8', persona: 'fisica', permiso: 'no' })).toMatchObject({ clave: null, frase: null });
    expect(p({ flete: 'propio', carga: 'mas8', permiso: 'no' })).toMatchObject({ clave: null });
  });
  it('si cobra y no tiene permiso no hay clave', () => expect(p({ flete: 'cobro', permiso: 'no' })).toMatchObject({ clave: null, frase: null }));
  it('con permiso', () => {
    expect(p({ flete: 'cobro', permiso: 'sict' })).toMatchObject({ clave: 'TPAF01', frase: null });
    expect(p({ flete: 'propio', carga: 'mas8', permiso: 'sict' })).toMatchObject({ clave: 'TPAF02', frase: null });
    expect(p({ flete: 'cobro', permiso: 'local' })).toMatchObject({ clave: 'TPXX00', frase: null });
  });
  it('TPAF19 solo aparece como duda, y solo en full', () => {
    for (const c of FINALES) {
      const x = permiso(c);
      if (x?.duda) expect([c.respuestas.tipo, x.clave === 'TPAF01' || x.clave === 'TPAF02']).toEqual(['full', true]);
      expect(x?.clave).not.toBe('TPAF19');
    }
    expect(p({ flete: 'cobro', permiso: 'sict' }, 'full')?.duda).toContain('TPAF19');
  });
  it('todas las claves existen en el catálogo', () => {
    for (const c of FINALES) {
      const k = permiso(c)?.clave;
      if (k) expect(cat.tipoPermiso.some((t) => t.clave === k)).toBe(true);
    }
  });
});

describe('datos que escribe la persona', () => {
  const ctx = { remolques: 1, sinNumero: false, anioActual: 2026 };
  const rev = (c: Partial<Campos>, x = {}) => avisos({ ...CAMPOS_VACIOS, ...c }, { ...ctx, ...x });

  it('vacío no avisa ni se copia', () => {
    expect(rev({})).toEqual({});
    expect(paraCopiar(CAMPOS_VACIOS, 'placa', undefined)).toBeNull();
  });
  it('compara placas y permiso, con guiones o sin ellos', () => {
    expect(rev({ placa: 'AAA111B', permiso: 'aaa-111-b' }).permiso?.texto).toContain('placa del vehículo');
    expect(rev({ placa1: 'AAA111B', permiso: 'AAA111B' }).permiso?.texto).toContain('placa del remolque');
    expect(rev({ placa: 'AAA111B', placa1: 'aaa111b' }).placa1?.tono).toBe('advertencia');
    expect(rev({ placa: 'AAA111B', placa1: 'AAA111B' }, { remolques: 0 }).placa1).toBeUndefined();
    expect(rev({ placa1: 'AAA111B', placa2: 'AAA111B' }, { remolques: 2 }).placa2?.texto).toContain('primer remolque');
    expect(rev({ placa: 'AAA111B', permiso: 'AAA111B' }, { sinNumero: true }).permiso).toBeUndefined();
  });
  it('placas de 5 a 7 caracteres, sin guiones', () => {
    expect(rev({ placa: 'AAA-11-1B' }).placa).toMatchObject({ tono: 'error', sugerencia: 'AAA111B' });
    expect(rev({ placa: 'ABC1' }).placa?.sugerencia).toBeUndefined();
    expect(rev({ placa: 'ABCD12345' }).placa?.tono).toBe('error');
    expect(rev({ placa: 'ABC12' }).placa).toBeUndefined();
  });
  it('peso en toneladas: avisa si parece venir en kilos', () => {
    expect(rev({ peso: '2,300' }).peso).toMatchObject({ tono: 'error', sugerencia: '2.30' });
    expect(rev({ peso: '2300' }).peso?.sugerencia).toBe('2.30');
    expect(rev({ peso: '2.345' }).peso?.sugerencia).toBe('2.35');
    expect(rev({ peso: '41.5' }).peso).toBeUndefined();
    expect(rev({ peso: '0' }).peso?.tono).toBe('error');
    expect(rev({ peso: 'dos' }).peso?.tono).toBe('error');
    expect(rev({ vacio: '1.5' }).vacio?.sugerencia).toBe('1500');
    expect(rev({ peso: '1', carga: '2000' }).peso?.tono).toBe('advertencia');
    expect(paraCopiar({ ...CAMPOS_VACIOS, peso: '41.5' }, 'peso', undefined)).toBe('41.50');
    expect(pesoDesdeKilos({ ...CAMPOS_VACIOS, vacio: '15,500', carga: '20 000' })).toBe('35.50');
    expect([aNumero('1,480'), aNumero('2,30'), aNumero('1.480'), aNumero(''), aNumero('.5')]).toEqual([1480, 2.3, 1.48, null, 0.5]);
  });
  it('año modelo', () => {
    expect(rev({ anio: '21' }).anio?.tono).toBe('error');
    expect(rev({ anio: '2030' }).anio?.tono).toBe('error');
    expect(rev({ anio: '1950' }).anio?.tono).toBe('advertencia');
    expect(rev({ anio: '2027' }).anio).toBeUndefined();
  });
});
