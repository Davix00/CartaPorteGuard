/**
 * Nombres de todos los días que el catálogo no trae ni en la descripción ni en
 * sus palabras similares: el SAT dice «Hidróxido de sodio» y la gente escribe
 * «sosa cáustica». El motor los lee como si fueran palabras similares de la
 * clave, pero no se muestran como texto del SAT.
 *
 * Solo va aquí el mismo producto con otro nombre, o un producto que la clave
 * abarca y que no tiene una propia. Cada clave debe existir en el catálogo
 * (lo revisa test/carga-general.test.ts).
 */
export const NOMBRES_COMUNES: readonly (readonly [clave: string, nombres: readonly string[]])[] = [
  ['50221101', ['Arroz', 'Trigo', 'Cebada', 'Avena en grano', 'Centeno']],
  ['12352301', ['Ácido sulfúrico', 'Ácido nítrico', 'Ácido fosfórico']],
  ['47131831', ['Ácido clorhídrico']],
  ['12352316', ['Sosa', 'Sosa cáustica', 'Soda cáustica']],
  ['11122003', ['MDF']],
  ['50111513', ['Carne de res']],
  ['30111604', ['Cal hidratada']],
  ['52141501', ['Refrigerador']],
  ['52141601', ['Lavadora']],
  ['47131811', ['Detergente']],
  ['56101508', ['Colchón']],
  ['24112701', ['Tarima']],
];
