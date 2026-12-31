/** `npm run aportes`: leer correos pegados y decir qué se repite, qué clave no existe y qué da hoy el motor. */
import { describe, expect, it } from 'vitest';
import { agrupar, informe, leerAportes } from '../scripts/aportes.ts';
import { cargarClasificador } from './helpers.ts';

const aporte = (descripcion: string, clave: string, motivo = 'no reconocido') =>
  `Aporte de clave: formato 1\nDescripción: ${descripcion}\nClave elegida: ${clave}\nClave que sugería: ninguna\nMotivo: ${motivo}\nVersión del motor: 0.1.0\nVersión de los catálogos: v1`;

describe('leer', () => {
  it('varios correos pegados, con encabezados, citas, renglones partidos y saltos de Windows', () => {
    const texto = `\uFEFFAsunto: [CartaPorteGuard] Aporte\n\n${aporte('ZORBITRAN PARA\nBOMBA', '40151500')}\n\n-- \nfirma\n${aporte('OTRO', '40161505')
      .split('\n')
      .map((l) => `> ${l}`)
      .join('\n')}`.replaceAll('\n', '\r\n');
    const { aportes, incompletos } = leerAportes(texto);
    expect(aportes.map((a) => [a.descripcion, a.clave, a.motivo])).toEqual([
      ['ZORBITRAN PARA BOMBA', '40151500', 'no reconocido'],
      ['OTRO', '40161505', 'no reconocido'],
    ]);
    expect(incompletos).toEqual([]);
  });

  it('dice qué bloque no se pudo leer y sigue con los demás', () => {
    const texto = [aporte('', '40151500'), aporte('A', ''), aporte('A', '123'), aporte('A', '40151500').replace('formato 1', 'formato 9'), aporte('B', '40151500')].join('\n');
    const r = leerAportes(texto);
    expect(r.aportes).toHaveLength(1);
    expect(r.incompletos).toEqual([
      { renglon: 1, porque: 'sin descripción' },
      { renglon: 8, porque: 'sin clave' },
      { renglon: 15, porque: 'la clave no tiene 8 dígitos' },
      { renglon: 22, porque: 'formato «9» desconocido' },
    ]);
  });

  it('nada que leer', () => expect(leerAportes('Hola')).toEqual({ aportes: [], incompletos: [] }));
});

describe('informe', () => {
  const lectura = leerAportes(
    [
      aporte('ZORBITRÁN 3000', '40151500'),
      aporte('zorbitran  3000', '40151500'),
      aporte('GOMITAS', '31181700', 'muy general'),
      aporte('GOMITAS', '50161800', 'muy general'),
      aporte('BALATA', '99999999'),
      aporte('FILTRO DE AIRE', '40161505'),
      aporte('X\u001b[31mROJO', '40151500'),
    ].join('\n'),
  );
  const grupos = agrupar(lectura.aportes, cargarClasificador());
  const de = (d: string) => grupos.find((g) => g.descripcion === d)!;

  it('junta los repetidos aunque se escriban distinto', () => {
    expect(grupos).toHaveLength(5);
    expect(de('ZORBITRÁN 3000')).toMatchObject({ veces: 2, claves: [{ clave: '40151500', veces: 2 }], hoy: 'no reconocido' });
  });

  it('separa claves distintas, las que no existen y lo que el motor ya da', () => {
    expect(de('GOMITAS').claves).toHaveLength(2);
    expect(de('GOMITAS').hoy).toBe('muy general');
    expect(de('BALATA').claves[0]?.desc).toBeNull();
    const texto = informe(lectura, grupos);
    for (const t of ['7 aportes, 5 descripciones distintas (2 se repiten)', '99999999  NO EXISTE', 'con claves distintas (1)', 'El motor ya da esa clave (1)', 'Por revisar (2)']) expect(texto).toContain(t);
  });

  it('no deja pasar códigos de terminal', () => expect(informe(lectura, grupos)).not.toContain('\u001b'));
});
