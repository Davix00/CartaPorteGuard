/**
 * Reglas de la sección «XML» (packages/engine/src/xml) con los XML sintéticos de
 * packages/engine/src/xml/__fixtures__ y los catálogos reales de public/data.
 *
 * Viven aquí porque Vitest del motor solo busca en packages/engine/test y su
 * tsconfig de src no tiene tipos de Node (ver reporte de la fase 2C).
 */
import {
  Clasificador,
  clasificarMercancias,
  clavesDe,
  clavesDelDocumento,
  entradasClasificacion,
  leerCartaPorte,
  PBV_MAXIMO_T,
  problemaPlaca,
  remolquesDeConfiguracion,
  UMBRAL_SUGERIDA,
  validarCartaPorte,
  validarTextoXml,
  VENTAJA_MINIMA,
  type DatosAutotransporte,
  type DatosPeligrosos,
  type EntradaDiccionario,
  type FilaCatalogo,
  type Hallazgo,
  type ValidacionXml,
} from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const datos = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const fixture = (f: string): string => readFileSync(new URL(`../../../../../packages/engine/src/xml/__fixtures__/${f}`, import.meta.url), 'utf8');

const motor = new Clasificador(datos<FilaCatalogo[]>('catalogo.json'), datos<EntradaDiccionario[]>('diccionario.json'));
const catalogos = { peligrosos: datos<DatosPeligrosos>('peligrosos.json'), autotransporte: datos<DatosAutotransporte>('autotransporte.json') };

function validar(texto: string): ValidacionXml {
  const r = validarTextoXml(texto, motor, catalogos, { usarDom: false });
  if (!r.ok) throw new Error(`No se leyó: ${r.error}`);
  return r.validacion;
}

/** "regla[#renglón][ CPxxx]" de los errores y advertencias (sin notas), en orden. */
const firmas = (v: ValidacionXml, conNotas = false) =>
  v.hallazgos.filter((h) => conNotas || h.severidad !== 'info').map((h) => `${h.regla}${h.donde.renglon ? `#${h.donde.renglon}` : ''}${h.codigoSat ? ` ${h.codigoSat}` : ''}`);
const severidad = (v: ValidacionXml, regla: string) => v.hallazgos.find((h) => h.regla === regla)?.severidad;
const buscar = (v: ValidacionXml, regla: string): Hallazgo => {
  const h = v.hallazgos.find((x) => x.regla === regla);
  if (!h) throw new Error(`No apareció ${regla}: ${firmas(v, true).join(', ')}`);
  return h;
};

const base = fixture('correcto.xml');
/** Variante de correcto.xml: reemplaza texto exacto (falla si no existe). */
function variante(...cambios: [string, string][]): string {
  return cambios.reduce((s, [a, b]) => {
    if (!s.includes(a)) throw new Error(`No existe en correcto.xml: ${a}`);
    return s.replace(a, b);
  }, base);
}
const IV = 'ConfigVehicular="T3S2" PesoBrutoVehicular="41.5" PlacaVM="71AB2C" AnioModeloVM="2021"';
const REMOLQUES = /\s*<cartaporte31:Remolques>[\s\S]*?<\/cartaporte31:Remolques>/;

describe('umbrales del original', () => {
  it('se conservan: ≥ 75 % con ≥ 8 puntos y 80 t', () => {
    expect([UMBRAL_SUGERIDA, VENTAJA_MINIMA, PBV_MAXIMO_T]).toEqual([75, 8, 80]);
  });
});

describe('XML correcto', () => {
  const v = validar(base);
  it('no tiene errores, advertencias ni notas', () => {
    expect(firmas(v, true)).toEqual([]);
    expect(v.resumen).toEqual({ errores: 0, advertencias: 0, notas: 0, mercancias: 4, mercanciasSinObservaciones: 4, pesoMercanciasKg: 59, estado: 'ok' });
  });
  it('lee encabezado, ruta, vehículo y operador', () => {
    const d = v.documento;
    expect(d.comprobante).toMatchObject({ serie: 'CP', folio: '1001', tipo: 'T', emisor: { rfc: 'EKU9003173C9', nombre: 'TRANSPORTES DE PRUEBA' } });
    expect(d.cartaPorte.version).toBe('3.1');
    expect(d.ubicaciones.map((u) => [u.tipo, u.codigoPostal])).toEqual([
      ['Origen', '64000'],
      ['Destino', '06000'],
    ]);
    expect(d.autotransporte?.identificacion).toEqual({ configVehicular: 'T3S2', pesoBrutoVehicular: '41.5', placaVM: '71AB2C', anioModeloVM: '2021' });
    expect(d.autotransporte?.remolques).toEqual([{ renglon: 1, subTipoRem: 'CTR004', placa: '56XY8Z' }]);
    expect(d.figuras?.[0]).toMatchObject({ tipo: '01', licencia: 'LIC0000001' });
  });
});

describe('fixtures con errores', () => {
  it('CP155: falta MaterialPeligroso en clave "0,1" y sobra en clave "0"', () => {
    const v = validar(fixture('cp155-material-peligroso.xml'));
    expect(firmas(v)).toEqual(['mp-sobra#1 CP155', 'mp-falta#2 CP155']);
    expect(buscar(v, 'mp-falta').correccion).toContain('MaterialPeligroso="No"');
    expect(v.resumen).toMatchObject({ errores: 2, mercanciasSinObservaciones: 2, estado: 'error' });
  });

  it('CP184: T3S2 sin remolque', () => {
    const v = validar(fixture('t3s2-sin-remolque.xml'));
    expect(firmas(v)).toEqual(['remolques-falta CP184']);
    expect(buscar(v, 'remolques-falta').detalle).toContain('Lleva 1 remolque');
  });

  it('CP184: C2 con remolque', () => {
    expect(firmas(validar(fixture('c2-con-remolque.xml')))).toEqual(['remolques-sobra CP184']);
  });

  it('T3S2R4 con un solo remolque: advertencia de cantidad', () => {
    const v = validar(fixture('t3s2r4-un-remolque.xml'));
    expect(firmas(v)).toEqual(['remolques-cantidad']);
    expect(severidad(v, 'remolques-cantidad')).toBe('advertencia');
  });

  it('PesoBrutoVehicular en kg', () => {
    const v = validar(fixture('peso-vehicular-en-kg.xml'));
    expect(firmas(v)).toEqual(['pbv-en-kg']);
    expect(buscar(v, 'pbv-en-kg').correccion).toContain('41.5 en lugar de 41500');
    expect(v.resumen.estado).toBe('advertencia');
  });

  it('CP182: material peligroso sin seguro de medio ambiente', () => {
    const v = validar(fixture('peligroso-sin-seguro-ambiental.xml'));
    expect(firmas(v)).toEqual(['med-ambiente-falta CP182']);
    expect(buscar(v, 'med-ambiente-falta').detalle).toContain('La mercancía 5');
    expect(firmas(v, true)).toContain('onu-info#5'); // nota con la descripción del número ONU
  });

  it('CP182: seguro de medio ambiente sin material peligroso', () => {
    expect(firmas(validar(fixture('seguro-ambiental-sobra.xml')))).toEqual(['med-ambiente-sobra CP182']);
  });

  it('CP154: NumTotalMercancias incorrecto', () => {
    const v = validar(fixture('num-total-incorrecto.xml'));
    expect(firmas(v)).toEqual(['num-total CP154']);
    expect(buscar(v, 'num-total').correccion).toBe('Cambia NumTotalMercancias a 4.');
  });

  it('CP149 y pesos de 0 o 1 kg', () => {
    const v = validar(fixture('pesos-incorrectos.xml'));
    expect(firmas(v)).toEqual(['peso-total CP149', 'peso-relleno#3', 'peso-cero#4']);
    expect(buscar(v, 'peso-total').correccion).toContain('31.5');
    expect(severidad(v, 'peso-relleno')).toBe('advertencia');
  });

  it('vehículo: permiso, placas, año, remolque, seguro y operador', () => {
    const v = validar(fixture('vehiculo-datos-invalidos.xml'));
    expect(firmas(v)).toEqual([
      'perm-no-autotransporte',
      'num-perm-falta',
      'placa-formato',
      'anio-futuro',
      'subtipo-no-existe#1',
      'placa-remolque-formato#1',
      'resp-civil-falta',
      'licencia-falta CP196',
    ]);
    expect(buscar(v, 'placa-formato').correccion).toBe('Escríbela así: 71AB2C.');
    expect(buscar(v, 'placa-remolque-formato').correccion).toBe('Escríbela así: 56XY8Z.');
    expect(severidad(v, 'perm-no-autotransporte')).toBe('advertencia');
    expect(severidad(v, 'anio-futuro')).toBe('advertencia');
  });

  it('material peligroso: valor sin acento, ONU de explosivo, ONU y embalaje inexistentes, ONU que sobra', () => {
    const v = validar(fixture('material-peligroso-invalido.xml'));
    expect(firmas(v)).toEqual(['mp-valor#2 CP155', 'cve-sobra#3 CP156', 'onu-explosivo#5', 'cve-no-existe#6 CP156', 'embalaje-no-existe#6 CP157']);
    expect(buscar(v, 'mp-valor').correccion).toContain('con acento');
    expect(buscar(v, 'onu-explosivo').detalle).toContain('clase 1.4S');
  });

  it('producto sin clave propia, descripción que no alcanza y clave más específica: notas, no advertencias', () => {
    const v = validar(fixture('claves-por-revisar.xml'));
    expect(firmas(v)).toEqual(['mala-clasificacion#5']);
    expect(firmas(v, true)).toEqual(['producto-sin-clave#1', 'descripcion-general#2', 'descripcion-general#3', 'clave-mas-especifica#4', 'mala-clasificacion#5']);
    expect(buscar(v, 'producto-sin-clave').detalle).toContain('Solución de urea al 32.5 %');
    expect(buscar(v, 'descripcion-general').correccion).toContain('empaque de hule para conexión de aire de freno');
  });

  it('sin clave vigente y sin saber qué es, no propone ninguna', () => {
    const v = validar(fixture('claves-por-revisar.xml').replace('BienesTransp="24112501"', 'BienesTransp="99999999"').replace('BienesTransp="12352123"', 'BienesTransp="99999998"'));
    const h = v.hallazgos.filter((x) => x.regla === 'clave-no-existe').map((x) => x.correccion);
    expect(h[0]).toContain('la más cercana es 12352123');
    expect(h[1]).toContain('no alcanza para sugerir una');
    expect(h[1]).not.toMatch(/\d{8}/);
  });

  it('mala clasificación, misma pieza con claves distintas y clave inexistente', () => {
    const v = validar(fixture('mala-clasificacion.xml'));
    expect(firmas(v)).toEqual(['mala-clasificacion#1', 'misma-pieza#1', 'misma-pieza#2', 'misma-pieza#3', 'clave-no-existe#4']);
    expect(buscar(v, 'mala-clasificacion').detalle).toContain('25172003');
    expect(buscar(v, 'misma-pieza').detalle).toContain('25172504, 25172003, 25172011');
    // 25172011 da 93 % y la sugerida 99 %: 6 puntos < 8, no es "mala clasificación".
    expect(firmas(v)).not.toContain('mala-clasificacion#3');
    expect(buscar(v, 'clave-no-existe').correccion).toContain('25172002');
  });

  it('CFDI sin complemento Carta Porte', () => {
    const r = leerCartaPorte(fixture('sin-carta-porte.xml'), { usarDom: false });
    expect(r).toMatchObject({ ok: false, error: 'Este CFDI no trae complemento Carta Porte.' });
  });

  it('texto que no es XML o no es CFDI', () => {
    expect(leerCartaPorte('hola', { usarDom: false })).toMatchObject({ ok: false });
    expect(leerCartaPorte('<a><b></a>', { usarDom: false })).toMatchObject({ ok: false });
    expect(leerCartaPorte('<Factura/>', { usarDom: false })).toMatchObject({ ok: false, error: 'Este XML no es un CFDI.' });
  });
});

describe('variantes: documento', () => {
  it('Carta Porte 3.0 → advertencia de versión', () => {
    const v = validar(variante(['CartaPorte Version="3.1"', 'CartaPorte Version="3.0"']));
    expect(firmas(v)).toEqual(['version-carta-porte']);
  });
  it('sin ningún medio de transporte → CP148', () => {
    const v = validar(base.replace(/\s*<cartaporte31:Autotransporte[\s\S]*?<\/cartaporte31:Autotransporte>/, ''));
    expect(firmas(v)).toEqual(['sin-transporte CP148']);
  });
  it('solo transporte marítimo → nota y sin CP149', () => {
    const v = validar(
      base
        .replace(/\s*<cartaporte31:Autotransporte[\s\S]*?<\/cartaporte31:Autotransporte>/, '<cartaporte31:TransporteMaritimo NumAutorizacionNaviera="X"/>')
        .replace('PesoBrutoTotal="59"', 'PesoBrutoTotal="1"'),
    );
    expect(firmas(v, true)).toEqual(['no-es-autotransporte']);
  });
  it('sin clasificaciones se omiten las reglas del motor', () => {
    const lectura = leerCartaPorte(fixture('mala-clasificacion.xml'), { usarDom: false });
    if (!lectura.ok) throw new Error(lectura.error);
    const doc = lectura.documento;
    const v = validarCartaPorte(doc, { ...catalogos, claves: clavesDe(motor, clavesDelDocumento(doc)) });
    expect(firmas(v)).toEqual(['clave-no-existe#4']);
    // y con ellas, igual que validarTextoXml
    const con = validarCartaPorte(doc, { ...catalogos, claves: clavesDe(motor, clavesDelDocumento(doc)) }, clasificarMercancias(motor, entradasClasificacion(doc)));
    expect(firmas(con)).toEqual(firmas(validar(fixture('mala-clasificacion.xml'))));
  });
});

describe('variantes: mercancías', () => {
  const M2 = 'BienesTransp="25174002" Descripcion="RADIADOR DE MOTOR" Cantidad="1" ClaveUnidad="H87" MaterialPeligroso="No" PesoEnKg="18"';
  it('clave "1" (siempre peligrosa) con MaterialPeligroso="No"', () => {
    const v = validar(variante([M2, 'BienesTransp="12131501" Descripcion="DINAMITA" Cantidad="1" ClaveUnidad="H87" MaterialPeligroso="No" PesoEnKg="18"']));
    expect(firmas(v)).toContain('mp-obligatorio#2');
    expect(buscar(v, 'mp-obligatorio').codigoSat).toBeUndefined();
  });
  it('"Sí" sin clave ONU → CP156; embalaje sin clave ONU → CP157', () => {
    const v = validar(variante([M2, M2.replace('MaterialPeligroso="No"', 'MaterialPeligroso="Sí" Embalaje="4G"')], ['TPAF01', 'TPAF03']));
    expect(firmas(v)).toEqual(['cve-falta#2 CP156', 'embalaje-sobra#2 CP157', 'med-ambiente-falta CP182']);
  });
  it('clave ONU sin embalaje → CP157', () => {
    const v = validar(
      variante(
        [M2, M2.replace('MaterialPeligroso="No"', 'MaterialPeligroso="Sí" CveMaterialPeligroso="2794"')],
        ['TPAF01', 'TPAF03'],
        ['PolizaRespCivil="RC000123"', 'PolizaRespCivil="RC000123" AseguraMedAmbiente="AMBIENTAL DE PRUEBA" PolizaMedAmbiente="MA0001"'],
      ),
    );
    expect(firmas(v)).toEqual(['embalaje-falta#2 CP157']);
  });
  it('falta BienesTransp, peso no numérico y peso con 4 decimales', () => {
    const v = validar(variante(['BienesTransp="40161505" ', ''], ['PesoEnKg="22.3"', 'PesoEnKg="22.3001"'], ['PesoEnKg="18"', 'PesoEnKg="dieciocho"']));
    expect(firmas(v)).toEqual(expect.arrayContaining(['peso-falta#2', 'clave-falta#3', 'peso-decimales#4']));
    expect(buscar(v, 'clave-falta').correccion).toContain('40161505');
  });
  it('NumTotalMercancias y PesoBrutoTotal que faltan', () => {
    const v = validar(variante(['PesoBrutoTotal="59" UnidadPeso="KGM" NumTotalMercancias="4"', 'UnidadPeso="KGM"']));
    expect(firmas(v)).toEqual(['num-total-falta CP154', 'peso-total-falta CP149']);
  });
});

describe('variantes: autotransporte', () => {
  it('VL admite remolque o no (columna "0,1")', () => {
    expect(firmas(validar(variante([IV, IV.replace('T3S2', 'VL').replace('41.5', '3.5')]))) ).toEqual([]);
    expect(firmas(validar(variante([IV, IV.replace('T3S2', 'VL').replace('41.5', '3.5')]).replace(REMOLQUES, '')))).toEqual([]);
  });
  it('configuración inexistente: error y no se evalúan remolques', () => {
    expect(firmas(validar(variante([IV, IV.replace('T3S2', 'T9S9')])))).toEqual(['config-no-existe']);
  });
  it('más de 2 remolques', () => {
    const r = '<cartaporte31:Remolque SubTipoRem="CTR004" Placa="56XY8Z"/>';
    const v = validar(variante([IV, IV.replace('T3S2', 'T3S2R4')], [r, `${r}${r}${r}`]));
    expect(firmas(v)).toEqual(['remolques-maximo']);
  });
  it('peso bruto vehicular menor que la carga, cero, con 3 decimales; "41.500" es válido', () => {
    expect(firmas(validar(variante([IV, IV.replace('41.5', '0.05')])))).toEqual(['pbv-menor-que-carga']);
    expect(firmas(validar(variante([IV, IV.replace('41.5', '0')])))).toEqual(['pbv-cero']);
    expect(firmas(validar(variante([IV, IV.replace('41.5', '41.505')])))).toEqual(['pbv-decimales']);
    expect(firmas(validar(variante([IV, IV.replace('41.5', '41.500')])))).toEqual([]);
    expect(firmas(validar(variante([IV, IV.replace(' PesoBrutoVehicular="41.5"', '')])))).toEqual(['pbv-falta']);
  });
  it('año modelo: formato, muy antiguo y el siguiente año es válido', () => {
    expect(firmas(validar(variante([IV, IV.replace('2021', '21')])))).toEqual(['anio-formato']);
    expect(firmas(validar(variante([IV, IV.replace('2021', '1955')])))).toEqual(['anio-antiguo']);
    expect(firmas(validar(variante([IV, IV.replace('2021', '2027')])))).toEqual([]);
  });
  it('placas: longitud y caracteres no permitidos', () => {
    expect(firmas(validar(variante([IV, IV.replace('71AB2C', '71AB')])))).toEqual(['placa-formato']);
    expect(problemaPlaca('71AB')).toBe('tiene 4 caracteres (deben ser de 5 a 7)');
    expect(problemaPlaca('71.AB2C')).toBe('lleva caracteres no permitidos ( ? ! . * )');
    expect(problemaPlaca('501&&')).toBeNull(); // ejemplo del instructivo del SAT
    expect(problemaPlaca(' 71AB2C ')).toBeNull();
  });
  it('permiso: falta o no existe', () => {
    expect(firmas(validar(variante(['PermSCT="TPAF01" ', ''])))).toEqual(['perm-falta']);
    expect(firmas(validar(variante(['PermSCT="TPAF01"', 'PermSCT="TPAF99"'])))).toEqual(['perm-no-existe']);
  });
  it('seguros: nodo faltante, póliza de medio ambiente faltante, seguro de carga incompleto, longitud', () => {
    expect(firmas(validar(base.replace(/\s*<cartaporte31:Seguros [^>]*\/>/, '')))).toEqual(['seguros-falta']);
    expect(firmas(validar(variante([' PolizaCarga="CG000456"', ''])))).toEqual(['seguro-carga-incompleto']);
    expect(firmas(validar(variante(['PolizaRespCivil="RC000123"', 'PolizaRespCivil="RC"'])))).toEqual(['seguro-formato']);
    const peligrosa = 'BienesTransp="31211507" Descripcion="PINTURA EN AEROSOL COLOR NEGRO" Cantidad="1" ClaveUnidad="H87" MaterialPeligroso="Sí" CveMaterialPeligroso="1950" Embalaje="4G" PesoEnKg="18"';
    const v = validar(
      variante(
        ['BienesTransp="25174002" Descripcion="RADIADOR DE MOTOR" Cantidad="1" ClaveUnidad="H87" MaterialPeligroso="No" PesoEnKg="18"', peligrosa],
        ['TPAF01', 'TPAF03'],
        ['PolizaRespCivil="RC000123"', 'PolizaRespCivil="RC000123" AseguraMedAmbiente="AMBIENTAL DE PRUEBA"'],
      ),
    );
    expect(firmas(v)).toEqual(['poliza-med-ambiente-falta CP183']);
  });
  it('operador: sin FiguraTransporte (CP193) o sin figura 01 (CP194)', () => {
    expect(firmas(validar(base.replace(/\s*<cartaporte31:FiguraTransporte>[\s\S]*?<\/cartaporte31:FiguraTransporte>/, '')))).toEqual(['operador-falta CP193']);
    expect(firmas(validar(variante(['TipoFigura="01"', 'TipoFigura="02"'])))).toEqual(['operador-falta CP194']);
  });
});

describe('remolquesDeConfiguracion', () => {
  it('cuenta las unidades de arrastre (S o R) de la clave', () => {
    expect(['C2', 'C3', 'C2R2', 'T3S2', 'T3S2R4', 'T3S2S2', 'T2S1R3', 'VL', 'GPLUTA', 'OTROEVGP'].map(remolquesDeConfiguracion)).toEqual([
      0, 0, 1, 1, 2, 2, 2, null, null, null,
    ]);
  });
  it('coincide con la columna Remolque y la descripción de todo c_ConfigAutotransporte', () => {
    for (const c of catalogos.autotransporte.configAutotransporte) {
      const n = remolquesDeConfiguracion(c.clave);
      if (c.remolque === '1') {
        expect(n, c.clave).not.toBeNull();
        // "Semirremolque-Remolque" y "Semirremolque-Semirremolque" son dobles; el resto, sencillos.
        expect(n, c.clave).toBe(/Semirremolque-/.test(c.descripcion) ? 2 : 1);
      } else if (c.remolque === '0') {
        expect(n === null || n === 0, c.clave).toBe(true);
      } else {
        expect(n, c.clave).toBeNull();
      }
    }
  });
});
