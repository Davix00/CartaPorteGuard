/** «Lista completa», su descarga a Excel y «Validar XML» dicen lo mismo de la clave actual. */
import { entradasClasificacion, leerCartaPorte, LIMITE_CANDIDATAS_XML, validarCartaPorte, type DatosAutotransporte, type DatosPeligrosos, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ServicioCatalogo } from '../../worker/servicio.ts';
import type { Articulo } from './columnas.ts';
import { tablaSalida } from './exportar.ts';
import { crearFila, indexarPeligrosos } from './revisar.ts';
import { OPCIONES_LOTE } from './sesion.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const peligrosos = leer<DatosPeligrosos>('peligrosos.json');
const autotransporte = leer<DatosAutotransporte>('autotransporte.json');
const nuevo = () => new ServicioCatalogo(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));
const servicio = nuevo();

type Aviso = 'equivocada' | 'especifica' | 'general' | 'nada';

function enXml(s: ServicioCatalogo, descripcion: string, clave: string): Aviso {
  const texto = descripcion.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const lectura = leerCartaPorte(
    '<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" xmlns:cartaporte31="http://www.sat.gob.mx/CartaPorte31" Version="4.0"><cfdi:Complemento><cartaporte31:CartaPorte Version="3.1"><cartaporte31:Mercancias NumTotalMercancias="1">' +
      `<cartaporte31:Mercancia BienesTransp="${clave}" Descripcion="${texto}" Cantidad="1" ClaveUnidad="H87" PesoEnKg="10"/>` +
      '</cartaporte31:Mercancias></cartaporte31:CartaPorte></cfdi:Complemento></cfdi:Comprobante>',
  );
  if (!lectura.ok) throw new Error(lectura.error);
  const doc = lectura.documento;
  const clasificaciones = entradasClasificacion(doc).map((e) => s.clasificarArticulo(e, { limite: LIMITE_CANDIDATAS_XML, top: 3, forzarClave: false, conCabeza: true }));
  const reglas = validarCartaPorte(doc, { claves: s.lookup([clave]), peligrosos, autotransporte }, clasificaciones).hallazgos.map((h) => h.regla);
  return reglas.includes('mala-clasificacion') ? 'equivocada' : reglas.includes('clave-mas-especifica') ? 'especifica' : reglas.includes('descripcion-general') ? 'general' : 'nada';
}

function enLista(s: ServicioCatalogo, descripcion: string, clave: string): { aviso: Aviso; estado: string; compatibilidad: unknown } {
  const a: Articulo = { id: 0, fila: 2, codigo: '', descripcion, clave, claveTexto: clave, onu: '', embalaje: '' };
  const f = crearFila(a, s.clasificarArticulo({ descripcion, clave }, OPCIONES_LOTE), indexarPeligrosos(peligrosos));
  // Se lee de la descarga: es lo mismo que muestra la pantalla.
  const t = tablaSalida([f], { codigo: false, onu: false, embalaje: false });
  const de = (titulo: string) => t.filas[0]?.[t.titulos.indexOf(titulo)];
  const observaciones = String(de('Observaciones'));
  const estado = String(de('Estado'));
  const aviso = estado === 'Clave incorrecta' ? 'equivocada' : observaciones.includes('hay una más específica') ? 'especifica' : /Escríbela así|Escribe qué es/.test(observaciones) ? 'general' : 'nada';
  return { aviso, estado, compatibilidad: de('Compatibilidad actual') };
}

describe('la misma clave se juzga igual en las dos pantallas', () => {
  it('todo el banco de avisos', () => {
    const [, ...filas] = readFileSync(new URL('../../../../../packages/engine/test/avisos.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
    const distintos = filas.flatMap((linea) => {
      const [descripcion = '', clave = ''] = linea.split(';');
      const [x, l] = [enXml(servicio, descripcion, clave), enLista(servicio, descripcion, clave)];
      return l.aviso === x || l.estado === 'Servicio' ? [] : [`${descripcion} [${clave}]: XML ${x}, lista ${l.aviso}`];
    });
    expect(filas.length).toBeGreaterThan(200);
    expect(distintos).toEqual([]);
  });

  it('una clave que vale por ser la del sistema o la general no se marca ni muestra un porcentaje bajo', () => {
    expect(enLista(servicio, 'MANGUERA PARA CHAMBER', '25171700')).toEqual({ aviso: 'nada', estado: 'Clave correcta', compatibilidad: null });
    expect(enLista(servicio, 'TAMBOR DE FRENO', '25171700')).toEqual({ aviso: 'especifica', estado: 'Clave correcta', compatibilidad: null });
  });

  it('una clave confirmada manda en las dos', () => {
    const s = nuevo();
    s.confirmar([{ descripcion: 'TAMBOR DE FRENO', clave: '25171714' }]);
    for (const [clave, aviso] of [['25171714', 'nada'], ['25171700', 'equivocada']] as const) {
      expect(enXml(s, 'TAMBOR DE FRENO', clave)).toBe(aviso);
      expect(enLista(s, 'TAMBOR DE FRENO', clave).aviso).toBe(aviso);
    }
  });
});
