/** Con qué se abre un reporte desde un hallazgo: la clave señalada, la descripción y nada más del XML. */
import { readFileSync } from 'node:fs';
import { Clasificador, validarTextoXml, type DatosAutotransporte, type DatosPeligrosos, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { describe, expect, it } from 'vitest';
import { reporteDeHallazgo } from './reportable.ts';

const datos = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const motor = new Clasificador(datos<FilaCatalogo[]>('catalogo.json'), datos<EntradaDiccionario[]>('diccionario.json'));
const catalogos = { peligrosos: datos<DatosPeligrosos>('peligrosos.json'), autotransporte: datos<DatosAutotransporte>('autotransporte.json') };
const correcto = readFileSync(new URL('../../../../../packages/engine/src/xml/__fixtures__/correcto.xml', import.meta.url), 'utf8');

function reportes(xml: string) {
  const r = validarTextoXml(xml, motor, catalogos, { usarDom: false });
  if (!r.ok) throw new Error(r.error);
  const { documento, hallazgos } = r.validacion;
  return Object.fromEntries(hallazgos.map((h) => [h.regla, reporteDeHallazgo(h, documento)]));
}
const cambiar = (atributo: string, valor: string) => correcto.replace(new RegExp(`(\\s${atributo}=)"[^"]*"`), `$1"${valor}"`);

describe('reporte de un hallazgo', () => {
  it.each([
    ['BienesTransp', '99999999', 'clave-no-existe', 'c_ClaveProdServCP'],
    ['ConfigVehicular', 'Z9', 'config-no-existe', 'c_ConfigAutotransporte'],
    ['SubTipoRem', 'CTR999', 'subtipo-no-existe', 'c_SubTipoRem'],
    ['PermSCT', 'TPAF99', 'perm-no-existe', 'c_TipoPermiso'],
  ])('%s fuera del catálogo', (atributo, valor, regla, catalogo) => {
    expect(reportes(cambiar(atributo, valor))[regla]).toEqual({ tipo: 'catalogo', catalogo, valor, problema: 'falta' });
  });

  it('clave ONU y embalaje fuera del catálogo', () => {
    const r = reportes(correcto.replace('MaterialPeligroso="No"', 'MaterialPeligroso="Sí" CveMaterialPeligroso="9999" Embalaje="9Z"'));
    expect(r['cve-no-existe']).toMatchObject({ catalogo: 'c_MaterialPeligroso', valor: '9999' });
    expect(r['embalaje-no-existe']).toMatchObject({ catalogo: 'c_TipoEmbalaje', valor: '9Z' });
  });

  it('producto sin clave propia o descripción muy general: solo la descripción', () => {
    const xml = readFileSync(new URL('../../../../../packages/engine/src/xml/__fixtures__/claves-por-revisar.xml', import.meta.url), 'utf8');
    expect(reportes(xml)['producto-sin-clave']).toEqual({ tipo: 'clasificacion', descripcion: 'UREA ADBLUE PORRON 20 L', dada: '' });
    expect(reportes(xml)['descripcion-general']).toMatchObject({ tipo: 'clasificacion', dada: '' });
  });

  it('posible clave equivocada: la descripción y la clave sugerida', () => {
    const xml = cambiar('BienesTransp', '10101501').replace(/(<cartaporte31:Mercancia\s[^>]*?\sDescripcion=)"[^"]*"/, '$1"AMORTIGUADOR DELANTERO"');
    expect(reportes(xml)['mala-clasificacion']).toEqual({ tipo: 'clasificacion', descripcion: 'AMORTIGUADOR DELANTERO', dada: '25172003' });
  });

  it('lo que no es un error de la herramienta no se ofrece reportar', () => {
    expect(reportes(cambiar('NumTotalMercancias', '99'))['num-total']).toBeNull();
  });
});
