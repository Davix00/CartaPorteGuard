/**
 * Páginas estáticas del sitio: ruta y nombre corto. Es lo único de estas páginas que
 * viaja en el JavaScript de la app (la portada las enlaza); el contenido solo se usa en el build.
 */
export interface Enlace {
  /** Ruta sin barra final ('/claves/cemento'): así se enlaza y así va en canonical y sitemap. */
  ruta: string;
  nombre: string;
  /** Una línea para las listas de enlaces. */
  resumen: string;
}

export const RUTA_CLAVES = '/claves';
export const rutaCarga = (slug: string) => `${RUTA_CLAVES}/${slug}`;

export const GUIAS = {
  clave: {
    ruta: '/clave-sat-carta-porte',
    nombre: 'Cómo elegir la clave SAT',
    resumen: 'Qué va en BienesTransp y en qué se distingue c_ClaveProdServCP de c_ClaveProdServ.',
  },
  catalogo: {
    ruta: '/catalogo-claveprodservcp',
    nombre: 'Catálogo c_ClaveProdServCP 3.1',
    resumen: 'Cómo está organizado el catálogo, segmento por segmento.',
  },
  xml: {
    ruta: '/validar-xml-carta-porte',
    nombre: 'Validar XML de Carta Porte',
    resumen: 'Qué revisa la herramienta en tu XML antes de timbrar.',
  },
  peligroso: {
    ruta: '/material-peligroso-carta-porte',
    nombre: 'Material peligroso',
    resumen: 'Qué significan 0, 1 y 0,1 en el catálogo y qué pide el XML.',
  },
} as const satisfies Record<string, Enlace>;

export const LISTA_GUIAS: readonly Enlace[] = Object.values(GUIAS);

/** Páginas por tipo de mercancía, en el orden en que se listan: [slug, nombre]. */
export const CARGAS = [
  ['cemento', 'Cemento, concreto y block'],
  ['varilla-y-acero', 'Varilla y acero'],
  ['madera', 'Madera y triplay'],
  ['tarimas-y-empaques', 'Tarimas, cajas y empaques'],
  ['plasticos', 'Plásticos'],
  ['papel-y-carton', 'Papel y cartón'],
  ['pinturas-y-solventes', 'Pinturas y solventes'],
  ['productos-quimicos', 'Productos químicos'],
  ['productos-de-limpieza', 'Productos de limpieza'],
  ['combustibles-y-lubricantes', 'Combustibles y lubricantes'],
  ['refacciones', 'Refacciones automotrices'],
  ['llantas', 'Llantas y rines'],
  ['baterias-y-pilas', 'Baterías y pilas'],
  ['alimentos-y-abarrotes', 'Alimentos y abarrotes'],
  ['frutas-y-verduras', 'Frutas y verduras'],
  ['carne-pescado-y-lacteos', 'Carne, pescado y lácteos'],
  ['bebidas', 'Bebidas'],
  ['ganado-y-alimento-para-animales', 'Ganado y alimento para animales'],
  ['muebles', 'Muebles y colchones'],
  ['ropa-y-calzado', 'Ropa y calzado'],
  ['electrodomesticos', 'Electrodomésticos y refrigeración'],
  ['electronicos', 'Computadoras, celulares y televisores'],
  ['medicamentos', 'Medicamentos y material de curación'],
  ['fertilizantes-y-plaguicidas', 'Fertilizantes y plaguicidas'],
  ['chatarra-y-reciclables', 'Chatarra y reciclables'],
] as const satisfies readonly (readonly [string, string])[];

export type SlugCarga = (typeof CARGAS)[number][0];
