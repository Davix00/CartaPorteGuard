/** Permiso y peso bruto según el vehículo que declara el XML (datos inventados sobre correcto.xml). */
import { Clasificador, leerCartaPorte, RANGO_PBV, remolquesDeConfiguracion, validarCartaPorte, validarTextoXml, type DatosAutotransporte, type DatosPeligrosos, type EntradaDiccionario, type FilaCatalogo, type Hallazgo } from '@ccp/engine';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const datos = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const FIXTURES = new URL('../../../../../packages/engine/src/xml/__fixtures__/', import.meta.url);
const autotransporte = datos<DatosAutotransporte>('autotransporte.json');
const peligrosos = datos<DatosPeligrosos>('peligrosos.json');
const base = readFileSync(new URL('correcto.xml', FIXTURES), 'utf8');

const NUEVAS = ['perm-grua-sin-grua', 'grua-sin-perm-grua', 'perm-sin-peligrosos', 'pbv-mayor-que-maximo', 'pbv-menor-que-vacio'];
const PESO = ['pbv-en-kg', 'pbv-menor-que-carga', 'pbv-mayor-que-maximo', 'pbv-menor-que-vacio'];

interface Datos {
  permiso?: string;
  config?: string;
  pbv?: number | string;
  /** Kilos de la primera mercancía; las otras tres suman 46.5 kg. */
  kg?: number;
  peligroso?: boolean;
  descripcion?: string;
  asegura?: string;
  poliza?: string;
}

/** Hallazgos del vehículo, sin el motor: estas reglas solo leen lo que dice el XML. */
function hallazgos({ permiso = 'TPAF01', config = 'T3S2', pbv = 41.5, kg = 12.5, peligroso = false, descripcion, asegura, poliza }: Datos): Hallazgo[] {
  const l = leerCartaPorte(base, { usarDom: false });
  if (!l.ok) throw new Error(l.error);
  const d = l.documento;
  const at = d.autotransporte!;
  at.permSCT = permiso;
  at.identificacion!.configVehicular = config;
  at.identificacion!.pesoBrutoVehicular = String(pbv);
  const m = d.mercancias[0]!;
  m.pesoEnKg = String(kg);
  if (peligroso) m.materialPeligroso = 'Sí';
  if (descripcion) m.descripcion = descripcion;
  if (asegura) at.seguros!.aseguraMedAmbiente = asegura;
  if (poliza) at.seguros!.polizaMedAmbiente = poliza;
  return validarCartaPorte(d, { autotransporte, peligrosos, claves: {} }).hallazgos.filter((h) => h.seccion === 'vehiculo');
}
const nuevas = (d: Datos) => hallazgos(d).filter((h) => NUEVAS.includes(h.regla)).map((h) => h.regla);
const peso = (d: Datos) => hallazgos(d).filter((h) => PESO.includes(h.regla)).map((h) => h.regla);

describe('permiso y material peligroso', () => {
  it.each([
    ['TPAF01', 'TPAF03'],
    ['TPAF02', 'TPAF07'],
    ['TPAF08', 'TPAF09'],
    ['TPAF10', 'TPAF11'],
  ])('%s con MaterialPeligroso="Sí": duda y menciona %s', (permiso, otro) => {
    const h = hallazgos({ permiso, peligroso: true }).filter((x) => x.regla === 'perm-sin-peligrosos');
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ severidad: 'advertencia', donde: { nodo: 'Autotransporte', atributo: 'PermSCT' } });
    expect(h[0]!.codigoSat).toBeUndefined();
    expect(h[0]!.detalle).toContain('La mercancía 1 lleva');
    expect(h[0]!.correccion).toContain(otro);
  });

  it('no avisa sin material peligroso ni con los demás permisos', () => {
    for (const { clave } of autotransporte.tipoPermiso) {
      expect(nuevas({ permiso: clave }).filter((r) => r === 'perm-sin-peligrosos'), clave).toEqual([]);
      if (!['TPAF01', 'TPAF02', 'TPAF08', 'TPAF10'].includes(clave)) expect(nuevas({ permiso: clave, peligroso: true }).filter((r) => r === 'perm-sin-peligrosos'), clave).toEqual([]);
    }
  });

  it('no avisa si se declara la exención de la NOM-011-1, como pide el SAT', () => {
    expect(nuevas({ peligroso: true, asegura: 'Mercancías bajo amparo de la NOM-011-1-SCT-2-2022' })).toEqual([]);
    expect(nuevas({ peligroso: true, asegura: 'X', poliza: '011122022' })).toEqual([]);
    expect(nuevas({ peligroso: true, descripcion: 'AEROSOL. Se trasladan bajo el amparo de la NOM011-1-SCT-2-2022' })).toEqual([]);
    expect(nuevas({ peligroso: true, asegura: 'ASEGURADORA DE PRUEBA', poliza: 'MA0111' })).toEqual(['perm-sin-peligrosos']);
  });
});

describe('permiso y grúas', () => {
  const GRUAS = autotransporte.configAutotransporte.map((c) => c.clave).filter((k) => /^GPL|^OTROSG$/.test(k));

  it('permiso de arrastre con una configuración que no es de grúa', () => {
    for (const permiso of ['TPAF12', 'TPAF13'])
      for (const config of ['VL', 'C2', 'C3', 'T3S2']) expect(nuevas({ permiso, config, pbv: 9 }), `${permiso} ${config}`).toEqual(['perm-grua-sin-grua']);
    expect(nuevas({ permiso: 'TPAF12', config: 'OTROEVGP' })).toEqual([]);
    expect(nuevas({ permiso: 'TPAF12', config: 'T9S9' })).toEqual([]);
  });

  it('grúa con los permisos de arrastre: sin aviso, sea cual sea de los dos', () => {
    expect(GRUAS).toHaveLength(9);
    for (const config of GRUAS) for (const permiso of ['TPAF12', 'TPAF13']) expect(nuevas({ permiso, config, pbv: 9 }), config).toEqual([]);
  });

  it('grúa con un permiso de otro servicio; los dudosos no avisan', () => {
    const avisan = autotransporte.tipoPermiso.map((p) => p.clave).filter((permiso) => nuevas({ permiso, config: 'GPLUTB', pbv: 9 }).includes('grua-sin-perm-grua'));
    expect(avisan).toEqual(['TPAF01', 'TPAF03', 'TPAF04', 'TPAF08', 'TPAF09', 'TPAF10', 'TPAF14', 'TPAF20']);
    expect(hallazgos({ config: 'GPLUTB', pbv: 9 }).find((h) => h.regla === 'grua-sin-perm-grua')?.severidad).toBe('advertencia');
  });

  it('una grúa con carga peligrosa y TPAF01 da un solo aviso de permiso', () => {
    expect(nuevas({ config: 'GPLATA', pbv: 9, peligroso: true })).toEqual(['grua-sin-perm-grua']);
  });

  it('un full no avisa por TPAF19 ni por no llevarlo', () => {
    for (const permiso of ['TPAF01', 'TPAF02', 'TPAF19']) expect(nuevas({ permiso, config: 'T3S2R4', pbv: 66.5 })).toEqual([]);
  });
});

describe('peso bruto según la configuración', () => {
  it('hay rango para todas las claves con ejes y para ninguna otra', () => {
    const conEjes = autotransporte.configAutotransporte.map((c) => c.clave).filter((k) => remolquesDeConfiguracion(k) !== null);
    expect([...RANGO_PBV.keys()].sort()).toEqual(conEjes.sort());
  });

  it('topes de la NOM-012: tabla B-2 en ET y A; revolvedora en C3 y aumento por eje en los fulls', () => {
    expect(Object.fromEntries([...RANGO_PBV].map(([k, r]) => [k, r.max]))).toEqual({
      C2: 19, C3: 31, C2R2: 37.5, C2R3: 44.5, C3R2: 44.5, C3R3: 51.5,
      T2S1: 30, T2S2: 38, T2S3: 45.5, T3S1: 38.5, T3S2: 46.5, T3S3: 54,
      T2S1R2: 52, T2S1R3: 60, T2S2R2: 60, T3S1R2: 60.5, T3S1R3: 67.5, T3S2R2: 67.5, T3S2R3: 71, T3S2R4: 75.5,
      T2S2S2: 57, T3S2S2: 65.5, T3S3S2: 68,
    });
  });

  it.each([...RANGO_PBV])('límites de %s', (config, { min, max }) => {
    // Las cuatro mercancías pesan 59 kg: el mínimo es el vehículo vacío más esa carga.
    expect(peso({ config, pbv: max })).toEqual([]);
    expect(peso({ config, pbv: (max + 0.01).toFixed(2) })).toEqual(['pbv-mayor-que-maximo']);
    expect(peso({ config, pbv: (min + 0.06).toFixed(2) })).toEqual([]);
    expect(peso({ config, pbv: (min + 0.05).toFixed(2) })).toEqual(['pbv-menor-que-vacio']);
  });

  it('PesoBrutoVehicular con solo la carga: avisa que falta el vehículo', () => {
    const h = hallazgos({ pbv: 25, kg: 24953.5 }).filter((x) => PESO.includes(x.regla));
    expect(h.map((x) => x.regla)).toEqual(['pbv-menor-que-vacio']);
    expect(h[0]).toMatchObject({ severidad: 'advertencia', titulo: 'PesoBrutoVehicular = 25 t parece no incluir el peso del vehículo' });
    expect(h[0]!.detalle).toContain('solo quedan 0 kg');
    expect(peso({ pbv: 33, kg: 24953.5 })).toEqual([]);
    expect(peso({ pbv: 32.99, kg: 24953.5 })).toEqual(['pbv-menor-que-vacio']);
  });

  it('un solo aviso de peso por causa', () => {
    expect(peso({ pbv: 41500 })).toEqual(['pbv-en-kg']);
    expect(peso({ config: 'C2', pbv: 80.01 })).toEqual(['pbv-en-kg']);
    expect(peso({ config: 'C2', pbv: 80 })).toEqual(['pbv-mayor-que-maximo']);
    expect(peso({ pbv: 20, kg: 30000 })).toEqual(['pbv-menor-que-carga']);
    expect(peso({ config: 'C2', pbv: 25, kg: 30000 })).toEqual(['pbv-menor-que-carga']);
    expect(peso({ pbv: 0.05 })).toEqual(['pbv-menor-que-carga']);
  });

  it('VL, grúas y especializados no tienen rango', () => {
    for (const config of ['VL', 'OTROEVGP', 'OTROSG', 'GPLUTA', 'GPLATD']) for (const pbv of [0.5, 60]) expect(peso({ config, pbv }), `${config} ${pbv}`).toEqual([]);
  });

  it('gran peso y grúas industriales no usan el tope de la NOM-012; las de arrastre, ni tope ni mínimo', () => {
    for (const permiso of ['TPAF05', 'TPAF06', 'TPAF11', 'TPAF15']) {
      expect(peso({ permiso, config: 'T3S3', pbv: 70 })).toEqual([]);
      expect(peso({ permiso, config: 'T3S3', pbv: 5 })).toEqual(['pbv-menor-que-vacio']);
    }
    for (const pbv of [1, 25]) expect(peso({ permiso: 'TPAF12', config: 'C2', pbv })).toEqual([]);
  });
});

it('los XML de prueba que ya existían no ganan avisos', () => {
  const motor = new Clasificador(datos<FilaCatalogo[]>('catalogo.json'), datos<EntradaDiccionario[]>('diccionario.json'));
  for (const f of readdirSync(FIXTURES)) {
    const r = validarTextoXml(readFileSync(new URL(f, FIXTURES), 'utf8'), motor, { autotransporte, peligrosos }, { usarDom: false });
    if (r.ok) expect(r.validacion.hallazgos.map((h) => h.regla).filter((x) => NUEVAS.includes(x)), f).toEqual([]);
  }
});
