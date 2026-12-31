/**
 * Productos que la gente nombra por su marca o su apodo de taller y que el
 * catálogo del SAT no trae con ese nombre: qué es cada uno y qué claves le
 * quedan. La app muestra la explicación junto al resultado.
 *
 * Es la misma tabla de nombres que mercancias.ts, con más datos: el motor la
 * compila igual (los nombres van separados por «|» y «*» marca una marca) y las
 * reglas de mercancias.ts pueden apuntar aquí con «@id».
 *
 * Para agregar uno:
 * - Solo si hoy falla o sale otra cosa, y si una fuente confirma qué es. La
 *   fuente es para comprobarlo: el texto se escribe con palabras propias.
 * - `exacta` si una clave del catálogo nombra ese producto; `aproximada` si
 *   ninguna lo nombra. Con `aproximada` el porcentaje se queda bajo, cada clave
 *   dice por qué se propone y la persona confirma.
 * - `vago` si el nombre no alcanza ni conociéndolo: se pide más información y
 *   `ejemplo` dice cómo escribirlo.
 *
 * Las claves deben existir en el catálogo (lo revisa test/productos-conocidos.test.ts).
 */
export interface ProductoConocido {
  id: string;
  nombres: string;
  /** Qué es, en una frase. */
  que: string;
  tipo: 'exacta' | 'aproximada';
  claves: readonly { clave: string; porque?: string }[];
  vago?: boolean;
  /** Cómo escribirlo para que se entienda. */
  ejemplo?: string;
  /** Dónde se comprobó qué es. */
  fuente: { nombre: string; url: string };
}

/** Fecha de la última revisión de la tabla. */
export const VERSION_PRODUCTOS = '2026-12-31';

const wikidata = (id: string) => ({ nombre: `Wikidata ${id} (CC0)`, url: `https://www.wikidata.org/wiki/${id}` });

export const PRODUCTOS_CONOCIDOS: readonly ProductoConocido[] = [
  // Transporte
  {
    id: 'adblue',
    nombres: '*adblue|*ad blue|*arla|*def|urea automotriz|urea adblue|solucion urea|liquido urea|aditivo urea|fluido def|liquido def|fluido escape diesel|liquido escape diesel|fluido exhaust diesel',
    que: 'Solución de urea al 32.5 % que reduce las emisiones de los motores diésel.',
    tipo: 'aproximada',
    claves: [
      { clave: '12352123', porque: 'Por lo que contiene: la urea es de esta familia química, pero la clave no dice que sea para motores.' },
      { clave: '25173700', porque: 'Por su uso: controla las emisiones del escape, pero la clave es de las piezas, no del líquido.' },
    ],
    fuente: wikidata('Q345372'),
  },
  {
    id: 'gomita-manita',
    nombres: 'gomita manita|goma manita|empaque manita|hule manita|sello manita|gomita gladhand|goma gladhand|gomita manita aire|gomita mano aire',
    que: 'Empaque de hule que sella la conexión de aire de los frenos («manita») entre el tractor y el remolque.',
    tipo: 'aproximada',
    claves: [
      { clave: '31181700', porque: 'Es un empaque: sella la unión para que no se escape el aire.' },
      { clave: '25171700', porque: 'Va en el sistema de frenos de aire del remolque.' },
      { clave: '25174900', porque: 'Es una pieza de hule para vehículo, pero esta clave es de las que quitan vibración.' },
    ],
    vago: true,
    ejemplo: 'empaque de hule para conexión de aire de freno',
    fuente: wikidata('Q16935371'),
  },
  {
    id: 'tumbaburros',
    nombres: 'tumbaburros|tumba burros|tumbaburro|burrera',
    que: 'Defensa de tubo que va al frente del vehículo para proteger el cofre y los faros.',
    tipo: 'aproximada',
    claves: [{ clave: '25172603', porque: 'Es la clave de las defensas del vehículo; el tumbaburros va montado delante de la defensa original.' }],
    fuente: wikidata('Q13705'),
  },
  {
    id: 'chicote',
    nombres: 'chicote|chicote acelerador|chicote freno|chicote velocimetro|chicote cofre',
    que: 'Cable de acero dentro de una funda que transmite un movimiento, como el del acelerador o el freno de mano.',
    tipo: 'exacta',
    claves: [{ clave: '31151702' }],
    fuente: wikidata('Q895398'),
  },
  {
    id: 'pulpo-elastico',
    nombres: 'pulpo elastico|pulpo amarre|pulpo carga|pulpo sujecion|pulpo portaequipaje|pulpo gancho|red pulpo|pulpo hule',
    que: 'Cuerda elástica con ganchos en las puntas para sujetar carga ligera.',
    tipo: 'aproximada',
    claves: [
      { clave: '31151905', porque: 'Son correas de caucho; el pulpo es una cuerda elástica forrada.' },
      { clave: '31151900', porque: 'Es la clave general de las correas para sujetar.' },
    ],
    fuente: wikidata('Q4413188'),
  },
  {
    id: 'gata-hidraulica',
    nombres: 'gata hidraulica|gata botella|gata patin|gata mecanica',
    que: 'Gato para levantar vehículos o cargas pesadas.',
    tipo: 'exacta',
    claves: [{ clave: '24101612' }, { clave: '25174810' }],
    fuente: wikidata('Q272882'),
  },

  // Taller
  {
    id: 'aflojatodo',
    nombres: 'aflojatodo|afloja todo|aceite aflojatodo|liquido aflojatodo',
    que: 'Aceite muy delgado que penetra en las roscas oxidadas para aflojarlas.',
    tipo: 'exacta',
    claves: [{ clave: '15121806' }, { clave: '15121520' }],
    fuente: wikidata('Q379333'),
  },
  {
    id: 'wd-40',
    nombres: 'wd 40',
    que: 'Lubricante en aerosol que desplaza la humedad y afloja piezas oxidadas.',
    tipo: 'exacta',
    claves: [{ clave: '15121520' }, { clave: '15121806' }],
    fuente: wikidata('Q898762'),
  },
  {
    id: 'opresor',
    nombres: 'opresor|tornillo opresor|prisionero|tornillo prisionero|perno prisionero|opresor allen|prisionero allen',
    que: 'Tornillo sin cabeza que fija una pieza sobre una flecha, como una polea.',
    tipo: 'exacta',
    claves: [{ clave: '31161619' }],
    fuente: wikidata('Q3373767'),
  },
  {
    id: 'chaveta',
    nombres: 'chaveta|chaveta partida|chaveta dos patas',
    que: 'Pasador de metal que se atraviesa en un perno y se dobla para que la tuerca no se salga.',
    tipo: 'aproximada',
    claves: [
      { clave: '31162409', porque: 'Es un pasador parecido, pero de horquilla.' },
      { clave: '31163200', porque: 'Es la clave general de las piezas que evitan que otra se salga.' },
    ],
    fuente: wikidata('Q1412569'),
  },
  {
    id: 'cuna-flecha',
    nombres: 'cuna flecha|cuna eje|cuna cuadrada|cuna woodruff|cunero|chaveta woodruff|cuna media luna',
    que: 'Pieza de metal que va en la ranura de una flecha para que gire junto con la polea o el engrane.',
    tipo: 'aproximada',
    claves: [
      { clave: '31163200', porque: 'Es la clave general de las piezas que fijan una sobre otra.' },
      { clave: '27112504', porque: 'Se llama «Cuñas», pero es de las herramientas para calzar o separar.' },
    ],
    fuente: wikidata('Q1424692'),
  },
  {
    id: 'anillo-seguro',
    nombres: 'seguro truarc|seguro seger|anillo seger|anillo truarc|circlip|seguro flecha|seguro omega',
    que: 'Anillo abierto de acero que entra en una ranura y evita que un balero o una flecha se recorra.',
    tipo: 'exacta',
    claves: [{ clave: '31163202' }, { clave: '31162411' }],
    fuente: wikidata('Q2144243'),
  },
  {
    id: 'pasta-carroceria',
    nombres: '*bondo|pasta automotriz|pasta carroceria|pasta hojalateria|pasta plastica automotriz|resanador carroceria',
    que: 'Masilla que rellena golpes y rayones de la carrocería antes de pintar.',
    tipo: 'exacta',
    claves: [{ clave: '31201605' }],
    fuente: wikidata('Q4941428'),
  },
  {
    id: 'primer',
    nombres: 'primer automotriz|primer gris|primer blanco|primer universal|primer relleno|primer metal|primer uretano|primer laca|primer pintura',
    que: 'Recubrimiento que se aplica antes de la pintura para que agarre mejor.',
    tipo: 'aproximada',
    claves: [
      { clave: '31211500', porque: 'Es la clave general de pinturas y tapaporos; no hay una de primer.' },
      { clave: '31211504', porque: 'Es un recubrimiento, pero la clave es de la capa de acabado.' },
    ],
    fuente: wikidata('Q380866'),
  },
  {
    id: 'disco-laminado',
    nombres: 'disco flap|disco laminado|disco laminado esmeriladora|flap disc|disco traslapado',
    que: 'Disco para esmeriladora hecho de hojas de lija encimadas.',
    tipo: 'exacta',
    claves: [{ clave: '31191506' }],
    fuente: { nombre: 'Milwaukee Tool, discos flap', url: 'https://www.milwaukeetool.com/es/products/48-80-8000' },
  },

  // Ferretería y plomería
  {
    id: 'stilson',
    nombres: 'stilson|stillson|llave stillson|llave stilson',
    que: 'Llave ajustable con dientes para girar tubos.',
    tipo: 'exacta',
    claves: [{ clave: '27111708' }, { clave: '27111723' }],
    fuente: wikidata('Q9654942'),
  },
  {
    id: 'niple',
    nombres: 'niple|niple galvanizado|niple acero|niple negro|niple laton|niple bronce',
    que: 'Tramo corto de tubo con rosca en las dos puntas para unir conexiones.',
    tipo: 'exacta',
    claves: [{ clave: '40172900' }],
    fuente: wikidata('Q1472390'),
  },
  {
    id: 'cespol',
    nombres: 'cespol|cespol lavabo|cespol fregadero|cespol bote|cespol tarja',
    que: 'Sifón del desagüe: guarda agua para que no regresen los olores.',
    tipo: 'exacta',
    claves: [{ clave: '40142513' }, { clave: '40142515' }, { clave: '40142514' }],
    fuente: wikidata('Q665580'),
  },
  {
    id: 'rotoplas',
    nombres: '*rotoplas',
    que: 'Marca de tinacos y cisternas de plástico para guardar agua.',
    tipo: 'exacta',
    claves: [{ clave: '24111810' }],
    fuente: wikidata('Q109619977'),
  },
  {
    id: 'tie-wrap',
    nombres: 'tie wrap|tiewrap|ty rap',
    que: 'Cincho de plástico para amarrar cables.',
    tipo: 'exacta',
    claves: [{ clave: '39121703' }],
    fuente: wikidata('Q1500589'),
  },
  {
    id: 'perro-cable',
    nombres: 'perro cable|perro cable acero|nudo cable|nudo cable acero|grapa crosby|abrazadera crosby|nudo crosby|perro crosby',
    que: 'Abrazadera en forma de U para hacer un ojo o unir las puntas de un cable de acero.',
    tipo: 'exacta',
    claves: [{ clave: '31162904' }],
    fuente: { nombre: 'Truper, ficha técnica', url: 'https://www.truper.com/ficha_tecnica_pdf/views/ficha-print.php?id=9984' },
  },
  {
    id: 'concertina',
    nombres: 'concertina|concertina navaja|concertina galvanizada',
    que: 'Alambre con navajas, en espiral, para proteger bardas.',
    tipo: 'exacta',
    claves: [{ clave: '31152001' }, { clave: '31152002' }],
    fuente: wikidata('Q89556'),
  },

  // Construcción
  {
    id: 'fester',
    nombres: '*fester',
    que: 'Marca de impermeabilizantes para techos y muros.',
    tipo: 'exacta',
    claves: [{ clave: '12164905' }],
    fuente: { nombre: 'Henkel, catálogo de productos Fester', url: 'https://dm.henkel-dam.com/is/content/henkel/Catalogo-productos-Fester-mx' },
  },
  {
    id: 'sikaflex',
    nombres: '*sikaflex',
    que: 'Sellador y adhesivo de poliuretano para juntas, vidrios y carrocerías.',
    tipo: 'exacta',
    claves: [{ clave: '31133711' }, { clave: '31201635' }],
    fuente: { nombre: 'Sika México, ficha de Sikaflex-221', url: 'https://mex.sika.com/dms/getdocument.get/85b68b3b-dc40-4762-b936-397ab886b237/sikaflex_-221.pdf' },
  },
  {
    id: 'sonotubo',
    nombres: 'sonotubo|sonotube|tubo cimbra|tubo carton cimbra',
    que: 'Tubo de cartón que sirve de molde para colar columnas redondas de concreto.',
    tipo: 'exacta',
    claves: [{ clave: '30161603' }],
    fuente: { nombre: 'Sonoco, Sonotube Concrete Forms', url: 'https://www.sonoco.com/markets/construction' },
  },
  {
    id: 'cimbraplay',
    nombres: 'cimbraplay|cimbra play|triplay cimbra',
    que: 'Triplay resistente a la humedad para hacer moldes de concreto.',
    tipo: 'exacta',
    claves: [{ clave: '11122001' }, { clave: '30161603' }],
    fuente: { nombre: 'APA, tableros para encofrado de concreto', url: 'https://www.apawood.org/Data/Sites/1/documents/americalatina/ex-m361-la.pdf' },
  },
  {
    id: 'redimix',
    nombres: 'redimix|ready mix|concreto redimix',
    que: 'Concreto que ya viene mezclado de la planta.',
    tipo: 'exacta',
    claves: [{ clave: '30111505' }],
    fuente: wikidata('Q1058822'),
  },
  {
    id: 'falso-plafon',
    nombres: 'falso plafon|plafon armstrong|plafon reticular|plafon suspendido|plafon registrable|plafon yeso|plafon acustico|plafon tablaroca',
    que: 'Techo ligero que cuelga debajo del techo real y tapa tuberías y cables.',
    tipo: 'exacta',
    claves: [{ clave: '30161604' }],
    fuente: wikidata('Q687155'),
  },
  {
    id: 'tyvek',
    nombres: '*tyvek',
    que: 'Lámina muy delgada de fibras de polietileno que resiste el agua; se usa en muros, sobres y overoles.',
    tipo: 'aproximada',
    claves: [
      { clave: '13111201', porque: 'Es del mismo plástico, pero esta clave es de película, no de fibras.' },
      { clave: '30151505', porque: 'Solo si es la membrana para techos o muros.' },
    ],
    fuente: wikidata('Q1283225'),
  },
];
