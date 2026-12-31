/**
 * Productos que se leían como otra cosa por una palabra compartida. Cada grupo
 * fija la causa, no un texto: por eso trae el caso, sus variantes y el
 * homónimo que no debe cambiar.
 */
import { describe, expect, it } from 'vitest';
import { cargarClasificador } from './helpers.ts';

const motor = cargarClasificador();
const primera = (t: string) => motor.classify(t, 3).list[0];
const da = (casos: Record<string, readonly string[]>) => {
  for (const [clave, textos] of Object.entries(casos)) it.each(textos)(`%s → ${clave}`, (t) => expect(primera(t)?.code).toBe(clave));
};

describe('la urea de los motores diésel no es fertilizante', () => {
  da({
    '10171601': ['UREA AGRICOLA 46%', 'UREA GRANULADA COSTAL 50 KG', 'UREA'],
  });
  it.each(['UREA ADBLUE', 'ADBLUE UREA', 'PORRON 20 L UREA ADBLUE', 'ADBLUE UREA TOTE 1000 L', 'UREA ADBLUE A GRANEL', 'UREA AUTOMOTRIZ', 'UREA 32.5% PARA MOTOR DIESEL', 'FLUIDO DEF 2.5 GAL', 'ARLA 32', 'AD BLUE 10 L'])('%s', (t) => {
    const p = primera(t);
    expect(p?.code).not.toMatch(/^1017/);
    expect(p?.score).toBeLessThanOrEqual(60);
  });
});

describe('perno rey: el de la quinta rueda y el de dirección', () => {
  da({
    '25181708': ['PERNO REY DE QUINTA RUEDA', 'PERNO REY DE SEMIRREMOLQUE', 'PERNO REY 2 PULG', 'KING PIN 2"', 'PERNO REY 3 1/2" SAE', 'PERNO REY JOST', 'PERNO REY HOLLAND 3.5 PULG', 'KING PIN FONTAINE'],
    '25173804': ['PERNO REY', 'PERNO REY PARA EJE DELANTERO', 'PERNO REY DE DIRECCION CAMION', 'KIT PERNO REY EJE DELANTERO 2 PULG'],
  });
});

describe('tapón: depende de qué tapa', () => {
  da({
    '25174003': ['TAPON DE RADIADOR', 'TAPON P/RADIADOR 16 LBS', 'TAPON DEPOSITO DE ANTICONGELANTE'],
    '25172408': ['TAPON DE TANQUE DE DIESEL', 'TAPON DE ACEITE', 'TAPON DE CARTER'],
    '26101763': ['TAPON DE MONOBLOCK'],
    '40173500': ['TAPON MACHO 1/2 NPT', 'TAPON GALVANIZADO 3/4', 'TAPON ROSCADO'],
    '40173508': ['TAPON PVC 2 PULG'],
  });
});

describe('conexiones con rosca', () => {
  da({
    '40172800': ['CODO 3/8 X 1/4', 'CODO CON ROSCA', 'CODO DE LATON 1/4 NPT', 'CODO 1/2 PULG MACHO'],
    '25173704': ['CODO DE ESCAPE 5 PULG', 'CODO DE ESCAPE 3 1/2 PULG', 'CODO'],
    '40172500': ['CONEXION RECTA 3/8 X 1/4', 'CONEXION MACHO 1/4 NPT', 'CONEXION DE LATON 1/2'],
    '40183100': ['BARRIL 3/8', 'BARRIL PARA CONEXION 1/4', 'BARRIL DE CONEXION DE LATON'],
    '24112102': ['BARRIL DE MADERA 200 L', 'BARRIL METALICO', 'BARRIL 200 L'],
  });
});

describe('lo que sigue al envase dice para qué es', () => {
  da({
    '24112401': ['CAJA DE HERRAMIENTAS', 'CAJA METALICA P/HERRAMIENTA', 'CAJA DE HERRAMIENTAS TRUPER 19 PULG', 'CAJON DE HERRAMIENTAS'],
    '24111507': ['BOLSA DE HERRAMIENTA'],
    '25174808': ['CAJA DE HERRAMIENTAS PARA TRACTOCAMION'],
    '42142609': ['CAJA DE JERINGAS'],
  });
});

describe('la marca tras el envase dice qué trae', () => {
  da({
    '31211506': ['CUBETA COMEX VINIMEX', 'CUBETA VINIMEX 19 L BLANCO', 'VINIMEX'],
    '50201709': ['CAJA NESCAFE'],
  });
});

describe('piezas de camión', () => {
  da({
    '40142002': ['MANGUERA DE INFLADOR AUTOMATICO DE LLANTAS', 'MANGUERA P/INFLADOR MTIS'],
    // «Tracto» en el catálogo solo sale en «tracto urinario».
    '25171714': ['TAMBOR DE FRENO P/TRACTO', 'TAMBOR FRENO TRASERO TRACTO'],
    '26101779': ['ARNES PARA LUCES DE REMOLQUE'],
    '46182306': ['ARNES DE SEGURIDAD'],
  });
});
