/**
 * @ccp/engine — motor de clasificación c_ClaveProdServCP (Carta Porte 3.1).
 * TypeScript puro: sin React ni DOM; corre igual en Node, en un Web Worker o en el hilo principal.
 */
export { Clasificador } from './classify/engine.ts';
export type { Candidato, Clave, Componentes, ConfirmacionCandidato, ProductoReconocido, Resultado } from './classify/engine.ts';
export { EJEMPLO_DE_OTRO, consejoGeneral, fraseGeneral, GUIA_DESCRIPCION, PLANTILLA_DESCRIPCION } from './classify/general.ts';
export type { DescripcionGeneral, UsoPosible } from './classify/general.ts';
export { empatadas, PUNTOS_EMPATE, sumaPuntos } from './classify/calibracion.ts';
export { BONO_EXACTA, BONO_PARECIDA, IndiceConfirmaciones, UMBRAL_PARECIDA, llaveConfirmacion } from './classify/confirmaciones.ts';
export type { ConfirmacionExacta, ConfirmacionGuardada, ConfirmacionParecida, LectorDescripciones } from './classify/confirmaciones.ts';
export { ABBR, BRAND, CTX, STOP, fold, stem, toks } from './classify/normalize.ts';
export { KNOWN, lev } from './classify/spelling.ts';
export { atributosXml, confianza, mpInfo } from './classify/material-peligroso.ts';
export type { InfoMaterialPeligroso, TonoSemaforo } from './classify/material-peligroso.ts';
export { DICCIONARIO } from './data/diccionario.ts';
export { ONU_SUGERIDA, onuSugeridas } from './data/onu.ts';
export type * from './types.ts';
export * from './xml/index.ts';
