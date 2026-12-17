/**
 * @ccp/engine — motor de clasificación c_ClaveProdServCP (Carta Porte 3.1).
 * TypeScript puro: sin React ni DOM; corre igual en Node, en un Web Worker o en el hilo principal.
 */
export { Clasificador } from './classify/engine.ts';
export type { Candidato, Clave, Componentes, Resultado } from './classify/engine.ts';
export { ABBR, BRAND, CTX, STOP, fold, stem, toks } from './classify/normalize.ts';
export { KNOWN, lev } from './classify/spelling.ts';
export { atributosXml, confianza, mpInfo } from './classify/material-peligroso.ts';
export type { InfoMaterialPeligroso, TonoSemaforo } from './classify/material-peligroso.ts';
export { DICCIONARIO } from './data/diccionario.ts';
export type * from './types.ts';
export * from './xml/index.ts';
