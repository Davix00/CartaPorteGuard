/**
 * Validación de XML de CFDI con complemento Carta Porte 3.1 (mercancías y autotransporte).
 * Sin DOM ni dependencias: usa `DOMParser` si existe y, si no, un lector propio.
 */
export { esGrua, esPermisoGrua, RANGO_PBV, tipoDeGrua, type PermisoGrua, type RangoPeso } from './datos-vehiculo.ts';
export { attr, buscar, clavesDelDocumento, documentoDesdeArbol, entradasClasificacion, hijo, hijos, leerCartaPorte, NS_CARTA_PORTE } from './leer.ts';
export { ErrorXml, parsearXml, parsearXmlSinDom, type LecturaXml, type OpcionesLectura } from './parser.ts';
export { ANIO_MINIMO_PLAUSIBLE, PBV_MAXIMO_T, problemaPlaca, remolquesDeConfiguracion } from './reglas-autotransporte.ts';
export { CANDIDATAS_COMPARADAS, compararClaves, juzgarClave, seContradicen, UMBRAL_SUGERIDA, VENTAJA_MINIMA, type Juicio, type RelacionClaves, type Veredicto } from './comparar-claves.ts';
export { clasificarMercancias, clavesDe, LIMITE_CANDIDATAS_XML, validarCartaPorte, validarTextoXml, type ResultadoTextoXml } from './validar.ts';
export type * from './tipos.ts';
