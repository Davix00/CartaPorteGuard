/**
 * Claves distintas con las que el SAT describe lo mismo, aunque no se llamen
 * igual. El revisor de XML no avisa si el XML trae una y el motor sugiere otra.
 *
 * Las que se llaman igual («Codos de tubos» y «Codos para tubos») no van aquí:
 * las reconoce comparar-claves.ts por su nombre. Los pares «A=B» de
 * mercancias.ts sí (lo vigila una prueba); no se importan de allá para que la
 * página no cargue esa tabla.
 */
const GRUPOS: readonly (readonly string[])[] = [
  // Winche, malacate y cabrestante son la misma máquina de arrastre.
  ['24101608', '24101651'],
  // La pintura vinílica es de agua y el SAT la describe también como de látex.
  ['31211502', '31211506'],
  // «Conexión recta 3/8 x 1/4»: conector o unión, según el lado que se mire.
  ['40172500', '40174900'],
  ['12164504', '50161510'],
  ['15101600', '15101800'],
  ['31162404', '44122107'],
  ['50181905', '50181909'],
  ['50192110', '50405500'],
  ['53141503', '53141506'],
];

export const clavesEquivalentes = (a: string, b: string): boolean => GRUPOS.some((g) => g.includes(a) && g.includes(b));
