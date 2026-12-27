/** Aviso de datos personales: lo que debe señalar y lo que es normal en un reporte. Todo es inventado. */
import { describe, expect, it } from 'vitest';
import { CATALOGOS } from './catalogos.ts';
import { buscarPersonales, DATO_QUITADO, quitarPersonales } from './personales.ts';

const tipos = (t: string) => buscarPersonales(t).map((d) => `${d.tipo}:${d.texto}`);

describe('señala', () => {
  it.each([
    ['rfc de empresa', 'FILTRO para AAA010101AAA', 'rfc:AAA010101AAA'],
    ['rfc de persona', 'cliente XAXX010101000.', 'rfc:XAXX010101000'],
    ['rfc en minúsculas y con guiones', 'es xaxx-010101-000', 'rfc:xaxx-010101-000'],
    ['rfc sin homoclave', 'XAXX010101', 'rfc:XAXX010101'],
    ['rfc con ñ y &', 'Ñ&A010101AAA', 'rfc:Ñ&A010101AAA'],
    ['curp', 'XEXX010101HNEXXXA4', 'curp:XEXX010101HNEXXXA4'],
    ['correo', 'escribe a ventas.norte@ejemplo.com.mx, gracias', 'correo:ventas.norte@ejemplo.com.mx'],
    ['placa federal', 'camión 12AB3C', 'placa:12AB3C'],
    ['placa federal con guiones', 'camión 12-AB-3C', 'placa:12-AB-3C'],
    ['placa de remolque', 'caja 123AB4', 'placa:123AB4'],
    ['placa de auto', 'ABC-123-D', 'placa:ABC-123-D'],
    ['placa de camioneta', 'AB-12-345', 'placa:AB-12-345'],
    ['placa con espacios, si lo dice', 'Placas: ABC 123 D', 'placa:ABC 123 D'],
    ['teléfono de corrido', 'llama al 5500000000', 'telefono:5500000000'],
    ['teléfono con espacios', 'tel. 55 0000 0000', 'telefono:55 0000 0000'],
    ['teléfono con lada', '+52 (81) 0000-0000', 'telefono:+52 (81) 0000-0000'],
    ['teléfono de tres cifras de lada', '664-000-0000', 'telefono:664-000-0000'],
    ['teléfono en pares', '55 00 00 00 00', 'telefono:55 00 00 00 00'],
  ])('%s', (_, texto, esperado) => expect(tipos(texto)).toEqual([esperado]));

  it('varios a la vez, en orden y sin encimarse', () => {
    expect(tipos('AAA010101AAA, a@ejemplo.com, 12AB3C y 5500000000')).toEqual(['rfc:AAA010101AAA', 'correo:a@ejemplo.com', 'placa:12AB3C', 'telefono:5500000000']);
  });
});

describe('no señala', () => {
  it.each([
    ['claves', '25172003 25172011, 31211500 10 piezas'],
    ['catálogos y sus ejemplos', CATALOGOS.map((c) => `${c.id} ${c.nombre} ${c.ejemplo}`).join('\n')],
    ['artículos con modelos y medidas', 'COMPRESOR PWR PRO PARA KENWORTH T680\nBOLSA DE AIRE 1R14\nLLANTA 11R22.5\nTORNILLO 1/2 X 3\nFOCO LED 100 W\nLLANTA 295/80R22.5'],
    ['configuraciones', 'T3S2R4 C2R2 GPLUTA OTROEVGP'],
    ['palabras tras «placa»', 'PLACA DE ACERO CAL 14, porta placa, PLACA DE 14 MM, PLACA BASE 20 CM'],
    ['norma y regla', 'NOM-012-SCT-2-2017, regla 2.7.7.2.8, CP155'],
    ['enlaces del SAT', 'http://omawww.sat.gob.mx/tramitesyservicios/Paginas/documentos/CatalogosCartaPorte31.xls'],
    ['fechas', '17/06/2024 2026-12-20 20261220'],
  ])('%s', (_, texto) => expect(tipos(texto)).toEqual([]));
});

describe('quitar', () => {
  it('borra solo los datos y ya no queda nada que señalar', () => {
    const t = quitarPersonales('BALATA para AAA010101AAA\nTel. 5500000000, clave 25172003');
    expect(t).toBe(`BALATA para ${DATO_QUITADO}\nTel. ${DATO_QUITADO}, clave 25172003`);
    expect(buscarPersonales(t)).toEqual([]);
  });
});
