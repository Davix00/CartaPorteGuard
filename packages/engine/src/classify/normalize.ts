/**
 * Normalización de texto: minúsculas sin acentos, tokens, raíces y listas de
 * palabras que se ignoran. Port fiel del motor original: no cambiar sin
 * actualizar las pruebas de paridad.
 */

/** Palabras de relleno, colores, lados, medidas y materiales genéricos que no identifican la pieza. */
export const STOP: ReadonlySet<string> = new Set(
  (
    'de del la el los las para con sin y o en a al por un una tipo pza pzas pz pieza piezas mm cm in pulg plg lb kg mts mt m x no num n uso marca modelo color ' +
    'negro negra blanco blanca rojo roja gris azul lado izquierdo izquierda derecho derecha delantero delantera trasero trasera inferior superior std estandar standard nuevo nueva original oem ' +
    'universal heavy duty hd largo larga corto corta grande chico chica acero aluminio plastico juego jgo diametro longitud medida tamano incluye incl bolsa_ ' +
    'cada aprox ver solo pulgada pulgadas millar ciento docena recambio marca generico generica liso lisa acabado grueso gruesa interior exterior alta baja bote ce rm sb set rep repuesto respuesto refaccion refacciones pieza piezas parte partes componente kit kits nuevo'
  ).split(' '),
);

/** Marcas y modelos de vehículos y refacciones: se ignoran al leer el artículo. */
export const BRAND: ReadonlySet<string> = new Set(
  (
    'freightliner freightlner kenworth international navistar intl volvo mack peterbilt cascadia prostar durastar columbia century sterling dina mercedes benz ford chevrolet gm isuzu hino scania ' +
    'cummins detroit caterpillar cat paccar eaton fuller meritor rockwell bendix wabco haldex sealco gunite webb stemco timken skf fag ntn monroe gabriel grc hendrickson holland jost fontaine fleetguard ' +
    'donaldson baldwin fram wix luber finer gates dayco firestone goodyear contitech continental michelin bridgestone phillips grote truck lite pwr pro fruehauf frue gaff sudisa utility wabash ' +
    'trailmobile unimont nxt class sae iso ttr tr accuride dayton conmet haldex national spicer midland dana rockwell mty fontaine meritor minor major hutchens reyco watson neway ridewell'
  ).split(' '),
);

/**
 * Abreviaturas y faltas comunes → palabra completa.
 * Es un Map (no un objeto literal) para que palabras como "constructor" no
 * resuelvan a propiedades de Object.prototype.
 */
export const ABBR: ReadonlyMap<string, string> = new Map(
  Object.entries({
    valve: 'valvula',
    vavl: 'valvula',
    suspencion: 'suspension',
    cambina: 'cabina',
    doly: 'dolly',
    tamb: 'tambor',
    amort: 'amortiguador',
    valv: 'valvula',
    mang: 'manguera',
    direc: 'direccional',
    susp: 'suspension',
    compr: 'compresor',
    filt: 'filtro',
    rodam: 'rodamiento',
    ret: 'reten',
    winche: 'winche',
    chamber: 'camara',
    switch: 'switch',
    // La corrección ortográfica no la alcanza: una transposición cuenta como 2 errores.
    aciete: 'aceite',
    // En México se dice así; el catálogo usa la otra palabra.
    playera: 'camiseta',
    playeras: 'camiseta',
    computadora: 'computador',
    computadoras: 'computador',
    jitomate: 'tomate',
    jitomates: 'tomate',
    chamarra: 'chaqueta',
    chamarras: 'chaqueta',
    dama: 'mujer',
    damas: 'mujer',
    caballero: 'hombre',
    caballeros: 'hombre',
  }),
);

/** Palabras de contexto de autotransporte que cuentan para la cobertura. */
export const CTX: ReadonlySet<string> = new Set([
  'camion',
  'vehiculo',
  'automotor',
  'remolque',
  'trailer',
  'tractor',
  'motor',
  'autopart',
  'refaccion',
  'automotriz',
  'pesado',
]);

/** Minúsculas y sin acentos (NFD + quitar marcas diacríticas). */
export function fold(s: unknown): string {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Raíz simple: plurales y terminaciones -es / -ces. */
export function stem(token: string): string {
  let t = token;
  if (t.length > 4 && t.endsWith('ces')) return t.slice(0, -3) + 'z';
  if (t.length > 3 && t.endsWith('s')) t = t.slice(0, -1);
  if (t.length > 4 && t.endsWith('e') && 'rlnd'.includes(t[t.length - 2] ?? '')) t = t.slice(0, -1);
  return t;
}

/**
 * Tokens útiles de un texto: sin números, palabras de relleno ni (salvo
 * `keepBrands`) marcas; con abreviaturas expandidas y reducidas a su raíz.
 */
export function toks(s: unknown, keepBrands = false): string[] {
  const out: string[] = [];
  for (const raw of fold(s).split(/[^a-z0-9]+/)) {
    if (raw.length < 2 || /\d/.test(raw)) continue;
    const t = ABBR.get(raw) ?? raw;
    if (STOP.has(t) || (!keepBrands && BRAND.has(t))) continue;
    out.push(stem(t));
  }
  return out;
}
