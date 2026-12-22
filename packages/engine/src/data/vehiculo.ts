/**
 * Cuándo un texto habla de un camión, un remolque o una de sus partes.
 *
 * «Corbata», «puerta», «ventilador» o «disco» son otra cosa fuera de un camión.
 * Lo que decide es el resto del texto: la marca, el modelo, el tipo de vehículo
 * o el conjunto al que pertenece la pieza («de clutch», «para rin»). Lo usan
 * diccionario.ts (entradas `v`) y el motor (homónimos y tope del porcentaje).
 *
 * Los patrones corren sobre el texto en minúsculas y sin acentos.
 */

/** Marcas, modelos y motores de camión. «KW» solo si no es una potencia («15 KW»). */
const MARCAS =
  'kenworth|freightliner|freightlner|navistar|peterbilt|cascadia|prostar|durastar|cummins|paccar|meritor|bendix|wabco|haldex|hendrickson|fruehauf|' +
  'international|volvo|mack|hino|isuzu|scania|detroit|caterpillar|(?<!\\d ?)kw|t ?(?:3[78]0|440|6[068]0|800|880)|w9(?:00|90)|vn[lr]|' +
  'is[bclmx]\\d*|dd1[356]|maxxforce|horton';
/** El vehículo y los conjuntos en los que va una refacción. */
const PARTES =
  'camion(?:es|eta|etas)?|tracto(?:camion|camiones|r|res)?|trailers?|remolques?|semirremolques?|torton|rabon|gondola|volteo|caja seca|dolly|chasis|' +
  'cabina|camarote|clutch|embrague|llantas?|neumaticos?|rin|rines|rueda|quinta rueda|diferencial|parabrisas|automotriz|automotor|vehiculos?';
/** Con esto, «rueda», «cabina» o «camión» no son de un vehículo de carga. */
const OTRO_USO =
  /\b(?:juguetes?|juego de mesa|infantil|didactic[oa]s?|disfraz|miniatura|a escala|control remoto|lego|bicicletas?|carretillas?|carriolas?|patineta|bebes?|sillas? de ruedas|bano|regadera|ducha|telefonic[oa]|fotografic[oa]|bronceado|rueda de prensa)\b/;

const HABLA = new RegExp(`\\b(?:${MARCAS}|${PARTES})\\b`);
const COMPLEMENTO = new RegExp(`\\b(?:de|del|para|p)\\W+(?:el |la |los |las )?(?:${MARCAS}|${PARTES})\\b`);

/** ¿El texto habla de un camión, un remolque o sus partes? */
export const hablaDeVehiculo = (texto: string): boolean => HABLA.test(texto) && !OTRO_USO.test(texto);

/** ¿Dice que el artículo es DE un vehículo o PARA uno («corbata para llanta»)? */
export const esParaVehiculo = (texto: string): boolean => COMPLEMENTO.test(texto) && !OTRO_USO.test(texto);
