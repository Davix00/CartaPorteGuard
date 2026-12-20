/**
 * Clave de c_MaterialPeligroso (número ONU) que se sugiere para las claves de
 * combustibles de c_ClaveProdServCP. Solo orienta: la clave correcta es la de
 * la hoja de datos de seguridad del producto.
 *
 * Solo hay claves que c_ClaveProdServCP marca como material peligroso ("1"); los
 * aceites, grasas, lubricantes, anticongelantes, aditivos y el combustóleo
 * tienen "0" en el catálogo y no llevan número ONU. `npm run data` y las pruebas
 * verifican que todas existan en ambos catálogos.
 */
export const ONU_SUGERIDA: ReadonlyMap<string, readonly string[]> = new Map([
  // GASÓLEO o COMBUSTIBLE PARA MOTORES DIESEL (clase 3)
  ['15101505', ['1202']], // Combustible diesel
  ['15101513', ['1202']], // Combustible diesel para uso fuera de carretera
  ['15101509', ['1202']], // Combustible marítimo (diésel marino)
  // COMBUSTIBLE PARA MOTORES o GASOLINA (clase 3)
  ['15101514', ['1203']], // Gasolina regular menor a 91 octanos
  ['15101515', ['1203']], // Gasolina premium mayor o igual a 91 octanos
  // GASES DE PETRÓLEO, LICUADOS (2.1); PROPANO y BUTANO puros tienen su propia clave
  ['15111510', ['1075']], // Gas licuado de petróleo
  ['15111501', ['1978', '1075']], // Propano
  ['15111505', ['1011', '1075']], // Butano
  // QUEROSENO (clase 3)
  ['15101502', ['1223']], // Kerosene
  // COMBUSTIBLE PARA MOTORES DE TURBINA DE AVIACIÓN (clase 3)
  ['15101504', ['1863']], // Combustible de aviación (turbosina)
]);

/** Claves ONU sugeridas para una clave de c_ClaveProdServCP (vacío si no hay sugerencia). */
export function onuSugeridas(clave: string): readonly string[] {
  return ONU_SUGERIDA.get(clave) ?? [];
}
