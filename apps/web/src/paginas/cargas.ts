/**
 * Contenido de las páginas por tipo de mercancía (/claves/<slug>).
 *
 * Reglas:
 * - Aquí solo van claves; la descripción, las palabras similares y el valor de «Material
 *   peligroso» salen siempre de public/data/catalogo.json al generar la página.
 * - En los textos, `{30111601}` se escribe como «30111601 (Cemento)», `{=30111601}` deja solo
 *   la clave y `{mp:30111601}` pone su valor de material peligroso («0», «0,1» o «1»).
 *   Una clave que no está en el catálogo detiene el build.
 * - Lo que diga cómo llenar el complemento debe salir de un documento del SAT (`fuentes`).
 */
import type { IdFuente } from './fuentes.ts';
import type { SlugCarga } from './rutas.ts';

export interface Confusion {
  titulo: string;
  texto: string;
}

export interface Carga {
  titulo: string;
  descripcion: string;
  h1: string;
  intro: string;
  /** Claves de la tabla, por grupo. */
  grupos: { titulo: string; claves: string[] }[];
  confusiones: Confusion[];
  /** Nota propia sobre material peligroso (además del resumen que sale del catálogo). */
  notaPeligroso?: string;
  /** Regla del SAT que aplica a esta mercancía, con su fuente. */
  regla?: { titulo: string; texto: string; fuentes: IdFuente[] };
  /** Búsquedas para probar en la herramienta (una prueba verifica que devuelvan claves de la página). */
  ejemplos: string[];
  relacionadas: SlugCarga[];
}

export const CONTENIDO: Record<SlugCarga, Carga> = {
  cemento: {
    titulo: 'Clave SAT de cemento, concreto y block para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para cemento, mortero, cal, concreto premezclado, block, tabique y arena, y cómo distinguir las que se confunden.',
    h1: 'Clave SAT de cemento, concreto y block para Carta Porte',
    intro: 'El cemento en polvo o en saco es {30111601}. El mortero, la cal, el concreto premezclado y las piezas ya hechas, como el block, tienen cada uno su clave.',
    grupos: [
      { titulo: 'Cemento, cal y mezclas', claves: ['30111601', '30111504', '30111505', '30111604', '30111607', '30111701'] },
      { titulo: 'Block, tabique y piezas', claves: ['30131502', '30131603', '30131607', '30131703', '30103619', '30161509', '30161503'] },
      { titulo: 'Arena y yeso', claves: ['11111700', '11111701', '11111601'] },
    ],
    confusiones: [
      { titulo: 'Cemento o concreto', texto: 'Si transportas el polvo, es {30111601}. Si es la mezcla ya preparada que va en la olla, es {30111505}. El catálogo incluye «Cemento premezclado» como palabra similar de esta última, así que fíjate en qué producto sale de la planta.' },
      { titulo: 'Block, tabicón o tabique', texto: 'El block de concreto va en {30131502}. «Tabicón» y «tabique» son palabras similares de {30131603}, que es de concreto. Si la pieza es de barro, revisa {30131607}.' },
      { titulo: 'Yeso en piedra, en polvo o en tabla', texto: '{11111601} es el mineral; {30111701} es el yeso fino para enlucir, y {30161509} es el panel ya fabricado. «Tablaroca» es palabra similar de otra clave, {30161503}: si así se llama tu producto, esa lo nombra mejor.' },
    ],
    ejemplos: ['CONCRETO PREMEZCLADO', 'BLOQUES DE CONCRETO', 'LADRILLO DE ARCILLA'],
    relacionadas: ['varilla-y-acero', 'madera', 'tarimas-y-empaques'],
  },
  'varilla-y-acero': {
    titulo: 'Clave SAT de varilla y acero para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para varilla, malla, ángulo, viga, perfil, placa, lámina y alambre de acero, y cómo elegir entre las que se parecen.',
    h1: 'Clave SAT de varilla y acero para Carta Porte',
    intro: 'En el acero la clave depende de la forma de la pieza y del tipo de acero. La varilla de acero es {30102404}; la lámina, la viga, el ángulo y el perfil tienen claves aparte.',
    grupos: [
      { titulo: 'Varilla y refuerzo', claves: ['30102404', '30102403', '30102405', '30103623', '30111903'] },
      { titulo: 'Perfiles y placas', claves: ['30101504', '30101704', '30102304', '30102004', '30102005', '30102204', '30102205'] },
      { titulo: 'Barra, lámina y alambre por proceso', claves: ['30263605', '30264001', '30264013', '30264009', '30264304', '31152202'] },
    ],
    confusiones: [
      { titulo: 'Alambre recocido', texto: 'Es palabra similar de dos claves: {31152202} y {30264400}. La segunda reúne varios productos, entre ellos el alambrón. Compara las dos y usa siempre la misma.' },
      { titulo: 'Varilla o barra de refuerzo', texto: 'El catálogo tiene {30102404} y también {30103623}. La primera describe el producto por su forma y material; la segunda, por su uso como refuerzo, e incluye la malla. No existe una clave que diga «varilla corrugada».' },
      { titulo: 'Varilla de acero o varilla roscada', texto: '{31161618} está entre los tornillos y elementos de sujeción, no entre los materiales de construcción.' },
      { titulo: 'Lámina genérica o por serie SAE', texto: 'Si solo sabes que es lámina de acero, {30102004} la describe. Las claves que empiezan con 302640 piden conocer la serie SAE, si se enrolló en caliente o en frío y si es galvanizada: úsalas cuando el certificado o la factura del proveedor lo digan.' },
    ],
    ejemplos: ['LÁMINA DE ACERO', 'VARILLA DE ACERO INOXIDABLE', 'PLACA DE ACERO INOXIDABLE'],
    relacionadas: ['cemento', 'chatarra-y-reciclables', 'refacciones'],
  },
  madera: {
    titulo: 'Clave SAT de madera y triplay para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para madera de pino, tablones, vigas, triplay, aglomerado, MDF y aserrín, con sus diferencias.',
    h1: 'Clave SAT de madera y triplay para Carta Porte',
    intro: 'La madera se clasifica por especie cuando va como materia prima y por forma cuando ya es una pieza. El triplay está en el catálogo con otro nombre: {11122001}.',
    grupos: [
      { titulo: 'Madera como materia prima', claves: ['11121616', '11121617', '11121604', '11121610', '11121603', '11122006'] },
      { titulo: 'Tableros', claves: ['11122001', '11122002', '11122003', '11122004'] },
      { titulo: 'Piezas para construcción', claves: ['30103605', '30103601', '30103604', '30102904'] },
      { titulo: 'Subproductos', claves: ['11121701', '11121702', '11121707', '11121708'] },
    ],
    confusiones: [
      { titulo: 'Aserrín o viruta', texto: '{11121701} y {11121707} son claves distintas, aunque la primera también trae «viruta de madera» como palabra similar. Si llevas viruta, la segunda la nombra de forma directa.' },
      { titulo: 'Triplay, aglomerado y MDF', texto: 'El catálogo usa nombres poco comunes en México: el triplay es {11122001}, el tablero aglomerado es {11122002} y la fibra de densidad media (MDF) aparece como palabra similar de {11122003}.' },
      { titulo: 'Madera de pino o tablones', texto: '{11121616} dice qué madera es; {30103605} dice qué pieza es. Si vendes tablones ya cortados, la segunda describe mejor lo que va en el camión.' },
      { titulo: 'Viruta o desperdicio', texto: '{11121707} es un subproducto y su valor de material peligroso es {mp:11121707}. {11141606} es desperdicio y su valor es {mp:11141606}, así que ahí sí tienes que declarar Sí o No.' },
    ],
    ejemplos: ['TABLONES DE MADERA', 'VIGAS DE MADERA', 'VIRUTA DE MADERA'],
    relacionadas: ['tarimas-y-empaques', 'muebles', 'papel-y-carton'],
  },
  'tarimas-y-empaques': {
    titulo: 'Clave SAT de tarimas, cajas y empaques para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para tarimas de madera y plástico, cajas, bolsas, tambos y contenedores, y cuándo no hace falta Carta Porte.',
    h1: 'Clave SAT de tarimas, cajas y empaques para Carta Porte',
    intro: 'En el catálogo la tarima se llama «pallet»: la de madera es {24112701} y la de plástico es {24112702}. Usa estas claves cuando el empaque es la mercancía que trasladas.',
    grupos: [
      { titulo: 'Tarimas', claves: ['24112701', '24112702', '24112700'] },
      { titulo: 'Cajas y bolsas', claves: ['24121503', '24112404', '24121502', '24112501', '24112902', '24111503', '24141501', '24141517'] },
      { titulo: 'Tambos, cubetas y contenedores', claves: ['24112108', '24112109', '24112110', '24112204', '24112205', '24112801'] },
    ],
    confusiones: [
      { titulo: 'Tarima específica o estiba genérica', texto: '{24112701} y {24112702} tienen valor {mp:24112701} en material peligroso. La clave genérica {24112700} tiene {mp:24112700}: si la usas, el XML debe llevar el atributo MaterialPeligroso.' },
      { titulo: 'Caja de cartón', texto: '{24121503} describe la caja por su uso; {24112501} describe el cartón acanalado ranurado. {24112404}, sin más detalle, está entre los cofres y baúles de almacenaje y tiene valor {mp:24112404}, así que obliga a declarar material peligroso. Si trasladas hojas de cartón y no cajas, revisa la página de papel y cartón.' },
      { titulo: 'Película para emplayar', texto: 'La elástica está como {24141501}. «Película de polietileno» es palabra similar de {24141517}, también de empaque y con valor {mp:24141517}. En las materias primas hay otra, {13111201}, con valor {mp:13111201}.' },
    ],
    regla: {
      titulo: '¿Las tarimas vacías que regresan llevan Carta Porte?',
      texto: 'Según las preguntas frecuentes del SAT, no se emite el complemento por los accesorios que usas para poder trasladar tu mercancía, como racks, cajas, tambores, tarimas o contenedores vacíos. Hay dos excepciones: los embalajes en los que se trasladaron materiales o residuos peligrosos, y el caso en que te contratan precisamente para transportar esos accesorios.',
      fuentes: ['preguntas'],
    },
    ejemplos: ['TARIMAS DE MADERA', 'BOLSAS PARA EMPACAR', 'CONTENEDOR DE CARGA SECA'],
    relacionadas: ['madera', 'papel-y-carton', 'plasticos'],
  },
  plasticos: {
    titulo: 'Clave SAT de plásticos y resinas para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para polietileno, polipropileno, PET, PVC, resinas, bolsas, botellas y tubería de plástico.',
    h1: 'Clave SAT de plásticos y resinas para Carta Porte',
    intro: 'Primero decide si llevas materia prima o un producto terminado. El polipropileno a granel es {13102022}; una botella ya hecha es {24122002}.',
    grupos: [
      { titulo: 'Materia prima', claves: ['13102018', '13102017', '13102022', '13102020', '13102030', '13102026', '13111059'] },
      { titulo: 'Productos de plástico', claves: ['24111503', '24122002', '30102015', '40183002', '40171517', '40171617', '24112902', '24121807'] },
      { titulo: 'Desperdicio', claves: ['11141602'] },
    ],
    confusiones: [
      { titulo: 'Lámina de plástico', texto: 'Hay dos claves con la misma descripción: {30102015} y {30265802}. Las dos tienen valor {mp:30102015}. Elige una y úsala siempre.' },
      { titulo: 'Alta y baja densidad', texto: 'Lee la descripción completa y no solo la sigla: el catálogo escribe {13102018} y {13102017}, con las siglas HDPE y LDPE cruzadas respecto del nombre en español.' },
      { titulo: 'Polímero o resina', texto: 'El mismo plástico puede estar dos veces. {13102022} tiene valor {mp:13102022} en material peligroso, pero {13111019} tiene {mp:13111019} y obliga a declarar Sí o No. Lo mismo pasa con el PVC: {13102030} tiene {mp:13102030} y {13111025} tiene {mp:13111025}. Si tu factura dice «resina», revisa las dos.' },
      { titulo: 'Tubo de PVC', texto: 'Hay tres claves para el tubo: {40171517}, {40171617} y {40183002}. Las dos primeras separan el uso. {13102030} es el polímero con el que se fabrica.' },
    ],
    ejemplos: ['POLIPROPILENO', 'BOTELLA DE PLÁSTICO', 'TUBERÍA DE PLÁSTICO PVC'],
    relacionadas: ['tarimas-y-empaques', 'productos-quimicos', 'chatarra-y-reciclables'],
  },
  'papel-y-carton': {
    titulo: 'Clave SAT de papel y cartón para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para papel bond, papel higiénico, servilletas, cuadernos y cartón, y por qué el papel pide declarar material peligroso.',
    h1: 'Clave SAT de papel y cartón para Carta Porte',
    intro: 'El papel para impresora o fotocopiadora es {14111507} y el papel higiénico es {14111704}. La diferencia importa: en la primera el catálogo pide declarar si es material peligroso y en la segunda no.',
    grupos: [
      { titulo: 'Papel para oficina e impresión', claves: ['14111507', '14111525', '14111514', '14111519', '14111818'] },
      { titulo: 'Papel de uso personal', claves: ['14111704', '14111703', '14111705', '14111701'] },
      { titulo: 'Cartón y papel para empaque', claves: ['14121503', '14121504', '14121506', '24112501', '24112505', '24111502'] },
    ],
    confusiones: [
      { titulo: 'Papel de oficina o papel de uso personal', texto: 'Los dos son papel, pero {14111507} tiene valor {mp:14111507} en material peligroso y {14111704} tiene {mp:14111704}. En el primer caso falta un dato si no agregas el atributo MaterialPeligroso; en el segundo sobra si lo agregas.' },
      { titulo: 'Papel bond', texto: 'La clave que dice «papel bond», {60121104}, está entre los materiales para dibujo. Para paquetes de hojas de oficina describen mejor el producto {14111507} o {14111525}.' },
      { titulo: 'Cartón o cajas', texto: '{14121503} es el material. Si ya son cajas, compara {24121503} y {24112501}.' },
    ],
    ejemplos: ['CARTÓN', 'CUADERNOS DE PAPEL'],
    relacionadas: ['tarimas-y-empaques', 'chatarra-y-reciclables', 'productos-de-limpieza'],
  },
  'pinturas-y-solventes': {
    titulo: 'Clave SAT de pintura, thinner y solventes para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para pintura de agua, esmalte, aerosol, thinner, barniz y adhesivos, y qué declarar de material peligroso.',
    h1: 'Clave SAT de pintura, thinner y solventes para Carta Porte',
    intro: 'El thinner está en el catálogo como palabra similar de {31211803}, y la pintura en aerosol es {31211507}. Todas las claves de pintura de esta página piden declarar si el producto es material peligroso.',
    grupos: [
      { titulo: 'Pinturas', claves: ['31211502', '31211506', '31211508', '31211501', '31211505', '31211507', '31211518'] },
      { titulo: 'Thinner, removedores y barnices', claves: ['31211803', '31211801', '31211703', '31211707', '31211705', '12191501', '12191601'] },
      { titulo: 'Adhesivos', claves: ['31201610', '31201616', '31201623', '31201632'] },
    ],
    confusiones: [
      { titulo: 'Barniz o laca', texto: '«Barniz» es palabra similar de {31211707}, la clave general. {31211705} y {31211703} son para los productos a base de laca.' },
      { titulo: 'Pintura de agua, látex o acrílica', texto: 'Son tres claves: {31211502}, {31211506} y {31211508}. La etiqueta o la ficha técnica dice la base; si solo dice «pintura» y no puedes averiguarlo, la clave general es {31211500}.' },
      { titulo: 'Thinner o solvente', texto: '{31211803} es el diluyente para pinturas y barnices. Si trasladas un solvente que no es para pintura, revisa {12191501}, {12191502} y {12191601}.' },
      { titulo: 'Pinturas para dibujo', texto: '{60121001} pertenece a los materiales de arte y escolares y su valor es {mp:60121001}. No la uses para pintura de muros o de esmalte.' },
    ],
    notaPeligroso: 'Una pintura de agua y un esmalte con solvente pueden llevar respuestas distintas aunque el catálogo les ponga el mismo valor. El dato sale de la hoja de datos de seguridad del producto, donde también viene el número ONU.',
    ejemplos: ['THINNER', 'PINTURA EN AEROSOL'],
    relacionadas: ['productos-quimicos', 'productos-de-limpieza', 'combustibles-y-lubricantes'],
  },
  'productos-quimicos': {
    titulo: 'Clave SAT de productos químicos para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para ácidos, sosa cáustica, alcoholes, cloro, gases y otros químicos, con su valor de material peligroso.',
    h1: 'Clave SAT de productos químicos para Carta Porte',
    intro: 'Pocos químicos tienen clave con su nombre comercial. Unos sí, como {12352316} (la sosa cáustica); la mayoría se ubica por familia, por ejemplo {12352301} para los ácidos inorgánicos.',
    grupos: [
      { titulo: 'Ácidos y bases', claves: ['12352301', '47131831', '12352106', '12352316', '12352320', '12352319', '12352305'] },
      { titulo: 'Alcoholes, peróxidos y sales', claves: ['12352104', '12352115', '12352304', '12352120', '12352314'] },
      { titulo: 'Gases', claves: ['12141901', '12142103', '12141903', '12141904', '12142004', '12142109'] },
      { titulo: 'Otros', claves: ['12161902', '12163800', '12161600'] },
    ],
    confusiones: [
      { titulo: 'Ácido sulfúrico o «hidro sulfúrico»', texto: '{12142107} tiene «Ácido hidro sulfúrico» y «Gas de alcantarilla» como palabras similares. Está entre los gases: no la confundas con el ácido sulfúrico líquido.' },
      { titulo: 'Hidróxido de calcio o cal apagada', texto: 'También son el mismo producto, con dos claves y dos valores: {12352319} tiene {mp:12352319} y {30111604}, entre los materiales de construcción, tiene {mp:30111604}. Usa la que corresponda a cómo se vende tu producto.' },
      { titulo: 'Ácido clorhídrico o muriático', texto: 'Son el mismo producto y tiene clave propia: {47131831}, con valor {mp:47131831}. Está entre los productos de limpieza, no entre los químicos, y el catálogo no lo menciona como «clorhídrico».' },
      { titulo: 'Cloro gas o cloro para limpieza', texto: '{12141901} es el elemento y su valor de material peligroso es {mp:12141901}. El cloro doméstico (hipoclorito de sodio) aparece como palabra similar de {47131807}, con valor {mp:47131807}.' },
      { titulo: 'Ácido orgánico o inorgánico', texto: 'El sulfúrico y el nítrico no tienen clave con su nombre y son inorgánicos: {12352301}. El acético y el cítrico son orgánicos: {12352106}. El acético tiene además una clave como antiséptico, {51102706}.' },
      { titulo: 'Peróxido orgánico o inorgánico', texto: '{12352120} tiene valor {mp:12352120}, siempre peligroso. {12352304} tiene {mp:12352304}, y ahí decides según el producto. El peróxido de hidrógeno es inorgánico, pero «agua oxigenada» es palabra similar de {51102709}, el antiséptico, con valor {mp:51102709}.' },
    ],
    notaPeligroso: 'El número ONU y el tipo de embalaje vienen en la hoja de datos de seguridad que entrega el fabricante. Pídela antes de emitir el CFDI.',
    regla: {
      titulo: 'Datos del sector COFEPRIS',
      texto: 'El instructivo del SAT pide registrar los campos del sector COFEPRIS cuando la mercancía está relacionada con él. En el catálogo c_SectorCOFEPRIS están los precursores y químicos de uso dual, los psicotrópicos y estupefacientes y las sustancias tóxicas.',
      fuentes: ['instructivo', 'catalogos'],
    },
    ejemplos: ['HIDRÓXIDO DE SODIO', 'ÁCIDOS INORGÁNICOS', 'HIDRÓXIDO DE POTASIO'],
    relacionadas: ['pinturas-y-solventes', 'productos-de-limpieza', 'fertilizantes-y-plaguicidas'],
  },
  'productos-de-limpieza': {
    titulo: 'Clave SAT de productos de limpieza para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para detergente, cloro, desinfectante, limpiador de pisos, jabón, escobas y trapos.',
    h1: 'Clave SAT de productos de limpieza para Carta Porte',
    intro: 'El detergente para ropa es {47131811}, el lavatrastes es {47131810} y el cloro es {47131807}. El catálogo los nombra por su uso, no por la marca ni la presentación.',
    grupos: [
      { titulo: 'Limpiadores y desinfectantes', claves: ['47131811', '47131810', '47131807', '47131801', '47131803', '47131805', '47131821', '47131816'] },
      { titulo: 'Utensilios', claves: ['47131604', '47131618', '47131501', '47131502', '47131601'] },
      { titulo: 'Higiene personal', claves: ['53131608', '53131628', '53131626', '14111704'] },
    ],
    confusiones: [
      { titulo: 'Ácido muriático y limpiadores con 0,1', texto: 'El ácido muriático tiene clave propia, {47131831}, con valor {mp:47131831}. También piden declarar los limpiadores de vidrios, {=47131824}, y los de baños, {=47131829}.' },
      { titulo: 'Detergente de ropa, de trastes o industrial', texto: '{47131811} y {47131810} son los de uso común. {12161902} es la materia prima química, no el producto terminado.' },
      { titulo: 'Desinfectante de superficies, de manos o médico', texto: 'Para casa u oficina es {47131803}; el gel antibacterial es {53131626}, y el de hospital es {42281604}.' },
      { titulo: 'Limpiadores químicos', texto: '{12163800} suena parecido, pero su valor de material peligroso es {mp:12163800}, mientras que {47131805} tiene {mp:47131805}. Revisa cuál describe tu producto antes de elegir.' },
    ],
    notaPeligroso: 'Que el catálogo ponga 0 a los limpiadores de la tabla no cambia lo que diga la hoja de seguridad. El SAT señala que clasificar la sustancia es responsabilidad de quien la carga o la envía.',
    ejemplos: ['LIMPIADOR DE PISOS', 'CLORO BLANQUEADOR', 'DESINFECTANTES PARA USO DOMÉSTICO'],
    relacionadas: ['productos-quimicos', 'papel-y-carton', 'alimentos-y-abarrotes'],
  },
  'combustibles-y-lubricantes': {
    titulo: 'Clave SAT de diésel, gasolina, gas LP y aceites para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para diésel, gasolina, gas LP, turbosina, aceite de motor, grasa y anticongelante, con su valor de material peligroso.',
    h1: 'Clave SAT de diésel, gasolina, gas LP y aceites para Carta Porte',
    intro: 'El diésel es {15101505}, la gasolina se divide por octanaje y el gas LP es {15111510}. Los tres están marcados siempre como material peligroso; los aceites y las grasas, no.',
    grupos: [
      { titulo: 'Combustibles líquidos', claves: ['15101505', '15101513', '15101514', '15101515', '15101504', '15101502', '15101511', '15101702'] },
      { titulo: 'Gases', claves: ['15111510', '15111501', '15111505', '15111512'] },
      { titulo: 'Aceites, grasas y fluidos', claves: ['15121501', '15121508', '15121504', '15121509', '15121520', '15121902', '15121807'] },
    ],
    confusiones: [
      { titulo: 'Anticongelante o refrigerante', texto: '{15121807} tiene valor {mp:15121807} en material peligroso. {25174004}, entre las autopartes, tiene {mp:25174004}. Lee qué dice la etiqueta, porque cambia lo que debe llevar el XML.' },
      { titulo: 'Gasolina regular o premium', texto: 'El límite es de 91 octanos: menos es {15101514}; 91 o más es {15101515}.' },
      { titulo: 'Gas LP o gas natural', texto: 'El gas LP es {15111510}, con valor {mp:15111510}. El gas natural es {15111512}, con valor {mp:15111512}, y ahí el atributo se declara según el producto.' },
      { titulo: 'Diésel o combustóleo', texto: '{15101505} tiene valor {mp:15101505}. El combustóleo aparece junto a los aceites combustibles residuales, {15101702}, con valor {mp:15101702}.' },
      { titulo: 'Aceite nuevo o aceite usado', texto: '{15121501} es para el producto nuevo. El aceite de desecho va en {11141603}, que pide declarar material peligroso.' },
    ],
    regla: {
      titulo: 'Complemento de Hidrocarburos y Petrolíferos',
      texto: 'Para servicios de transporte o distribución de hidrocarburos o petrolíferos, el SAT indica que siempre se emite un CFDI de tipo ingreso con complemento Carta Porte y que además se incorpora el complemento de Hidrocarburos y Petrolíferos cuando resulte aplicable.',
      fuentes: ['preguntas'],
    },
    ejemplos: ['DIÉSEL', 'GAS LP', 'ACEITE PARA MOTOR'],
    relacionadas: ['refacciones', 'productos-quimicos', 'baterias-y-pilas'],
  },
  refacciones: {
    titulo: 'Clave SAT de refacciones y autopartes para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para amortiguadores, balatas, filtros, embragues, faros, espejos y otras refacciones de auto y camión.',
    h1: 'Clave SAT de refacciones y autopartes para Carta Porte',
    intro: 'No hay una sola clave para «refacciones»: cada pieza tiene la suya. Los amortiguadores de camión son {25172003} y «balatas» es palabra similar de {25171708}.',
    grupos: [
      { titulo: 'Frenos y suspensión', claves: ['25171708', '25171713', '25171707', '25171712', '25172003', '25172004', '25172009'] },
      { titulo: 'Motor y transmisión', claves: ['26111901', '26101732', '26101302', '25174002', '25173817'] },
      { titulo: 'Filtros', claves: ['40161504', '40161505', '40161513'] },
      { titulo: 'Carrocería y luces', claves: ['25172907', '25172908', '25172604', '25172301'] },
    ],
    confusiones: [
      { titulo: 'Balatas o pastillas', texto: '«Balatas» es palabra similar de {25171708}. «Pastillas de freno de disco» lo es de {25171713}, que describe mejor la pieza suelta. Para freno de tambor están las zapatas, {25171712}.' },
      { titulo: 'Pieza para camión o para automóvil', texto: 'Varias claves separan el vehículo: {25172003} y {25172004} son distintas. Si no sabes para qué unidad es, «amortiguadores» también es palabra similar de {25172011}.' },
      { titulo: 'Filtros', texto: 'Los de motor no están con las autopartes, sino con los filtros en general: {40161504}, {40161505} y {40161513}. Es fácil intercambiarlas porque solo cambian los últimos dígitos. «Filtros de aceite» aparece también como palabra similar de {26101726}, que es otra pieza.' },
      { titulo: 'Clave de grupo o clave de pieza', texto: '«Refacciones automotrices o autopartes» es palabra similar de muchas claves terminadas en 00, como {25171700} y {25172000}. Si conoces la pieza, busca su clave específica dentro del grupo.' },
    ],
    notaPeligroso: 'La mayoría de las piezas tiene 0, pero hay excepciones que se pasan por alto: los radiadores ({=25174002}) tienen {mp:25174002} y las baterías para vehículos ({=26111703}) tienen {mp:26111703}.',
    ejemplos: ['AMORTIGUADOR DELANTERO', 'BALATAS DE DISCO', 'FILTRO DE ACEITE'],
    relacionadas: ['llantas', 'baterias-y-pilas', 'combustibles-y-lubricantes'],
  },
  llantas: {
    titulo: 'Clave SAT de llantas y rines para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para llantas de camión, auto, moto y bicicleta, cámaras, rines y válvulas.',
    h1: 'Clave SAT de llantas y rines para Carta Porte',
    intro: 'Las llantas de camión son {25172503} y las de auto o camioneta son {25172504}. Los rines van aparte.',
    grupos: [
      { titulo: 'Llantas', claves: ['25172503', '25172504', '25172512', '25172505', '25202205'] },
      { titulo: 'Neumáticos y cámaras', claves: ['25172500', '25172509', '25172502', '25172506'] },
      { titulo: 'Rines y accesorios', claves: ['25171903', '25171901', '25171905', '25172511'] },
    ],
    confusiones: [
      { titulo: 'Llanta o neumático', texto: 'El catálogo separa {25172503} de {25172509}: la segunda habla del neumático «para llantas». Si vendes la llanta completa para camión, la primera la nombra de forma directa. Las cámaras solo se mencionan en la clave de grupo, {25172500}.' },
      { titulo: 'Camión o camioneta', texto: 'Las camionetas están junto con los automóviles en {25172504}. La clave de camión dice «camiones pesados».' },
      { titulo: 'Rin o llanta', texto: '{25171903} y {25171901} son los rines. Si trasladas la rueda armada, decide según el producto que facturas.' },
    ],
    ejemplos: ['LLANTA PARA CAMIÓN', 'LLANTA 11R22.5', 'LLANTA DE MOTOCICLETA'],
    relacionadas: ['refacciones', 'baterias-y-pilas', 'chatarra-y-reciclables'],
  },
  'baterias-y-pilas': {
    titulo: 'Clave SAT de baterías y pilas para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para baterías de auto y camión, de litio, de plomo-ácido, pilas alcalinas y cargadores.',
    h1: 'Clave SAT de baterías y pilas para Carta Porte',
    intro: 'La batería de auto o camión es {26111703}. En este grupo el catálogo pide siempre declarar si el producto es material peligroso, incluso en accesorios como los cargadores.',
    grupos: [
      { titulo: 'Baterías', claves: ['26111703', '26111707', '26111711', '26111709', '26111721', '26111701'] },
      { titulo: 'Pilas', claves: ['26111702', '26111705', '26111715'] },
      { titulo: 'Accesorios', claves: ['26111704', '26111720', '26111723'] },
    ],
    confusiones: [
      { titulo: 'Por uso o por composición', texto: 'Una batería de camión de plomo-ácido cabe en {26111703}, por su uso, y en {26111707}, por su composición. Elige la que coincida con la descripción de tu producto y usa siempre la misma para ese artículo.' },
      { titulo: 'Litio', texto: 'Las de litio tienen clave propia, {26111711}. No las registres como pilas alcalinas ni como baterías recargables genéricas si conoces la composición.' },
      { titulo: 'Metal litio', texto: '{12141803} es el elemento químico, con valor {mp:12141803}. No corresponde a una batería.' },
    ],
    notaPeligroso: 'El catálogo c_MaterialPeligroso tiene números distintos según el tipo de batería. Confirma el tuyo en la hoja de datos de seguridad.',
    ejemplos: ['BATERÍA PARA CAMIÓN', 'PILA ALCALINA', 'BATERÍA DE LITIO'],
    relacionadas: ['refacciones', 'electronicos', 'llantas'],
  },
  'alimentos-y-abarrotes': {
    titulo: 'Clave SAT de alimentos y abarrotes para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para azúcar, aceite, harina, pasta, galletas, frijol, café, salsas, botanas y otros abarrotes.',
    h1: 'Clave SAT de alimentos y abarrotes para Carta Porte',
    intro: 'Un camión de abarrotes lleva muchas claves, una por tipo de producto. El azúcar morena es {50161509}, el aceite comestible es {50151513} y la pasta es {50192901}.',
    grupos: [
      { titulo: 'Básicos', claves: ['50161509', '50161510', '50151513', '50221002', '50221303', '50221101', '50401800', '50171551', '50192901'] },
      { titulo: 'Panadería, dulces y botanas', claves: ['50181905', '50181903', '50181901', '50161511', '50192109'] },
      { titulo: 'Café, salsas y sopas', claves: ['50201706', '50201709', '50171830', '50191500'] },
      { titulo: 'Enlatados', claves: ['50121538', '50467007'] },
    ],
    confusiones: [
      { titulo: 'Harina', texto: '{50221002} es la clave general. La fécula de maíz (maicena) es palabra similar de {50221303}. Ninguna dice «harina de trigo».' },
      { titulo: 'Atún enlatado', texto: 'El catálogo lo ofrece como palabra similar de {50121538}, con valor {mp:50121538} en material peligroso, y también existe {50467007}, con valor {mp:50467007}, en el mismo grupo que los kimchis enlatados. Compara las dos antes de elegir y, si usas la primera, declara el atributo.' },
      { titulo: 'Azúcar o confitería', texto: 'La moscabada o morena es palabra similar de {50161509}. La refinada lo es de {50161510}, aunque la descripción hable de endulzantes artificiales. {50161814} es para productos de confitería.' },
      { titulo: 'Aceite comestible o lubricante', texto: 'El de cocina empieza con 5015. Los que empiezan con 1512, como {15121501}, son lubricantes.' },
    ],
    ejemplos: ['GALLETAS DE DULCE', 'ACEITE VEGETAL COMESTIBLE', 'SAL DE MESA'],
    relacionadas: ['frutas-y-verduras', 'carne-pescado-y-lacteos', 'bebidas'],
  },
  'frutas-y-verduras': {
    titulo: 'Clave SAT de frutas y verduras para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para aguacate, jitomate, limón, plátano, cebolla, papa, chile, mango y más, frescos u orgánicos.',
    h1: 'Clave SAT de frutas y verduras para Carta Porte',
    intro: 'El catálogo tiene miles de claves de frutas y verduras, muchas por variedad. Si no conoces la variedad, cada producto tiene una clave general: {50401700}, {50406500} (jitomate) o {50304100}, por ejemplo.',
    grupos: [
      { titulo: 'Frutas', claves: ['50401700', '50304100', '50304200', '50301700', '50304500', '50305000', '50301500', '50305100', '50305600', '50306700', '50304600'] },
      { titulo: 'Verduras', claves: ['50406500', '50405104', '50405300', '50405700', '50405600', '50405625', '50402500', '50404600', '50403900', '50402000', '50403800', '50403200', '50407000'] },
    ],
    confusiones: [
      { titulo: 'Jitomate y tomate verde', texto: 'El catálogo dice «tomate» y pone «jitomate» como palabra similar en {50406500}. Para el tomate verde de cáscara, el de las salsas, hay clave propia: {50405104}. {50406511} está dentro del grupo del jitomate, aunque su palabra similar sea «tomate verde».' },
      { titulo: 'Limón o lima', texto: '{50304100} y {50304200} son grupos distintos. Revisa las variedades de cada uno si tu producto no es claro.' },
      { titulo: 'Plátano o plátano macho', texto: 'El plátano común está en {50301700}, que lo tiene como palabra similar. {50307025} se refiere al plátano macho.' },
      { titulo: 'Fresco, orgánico, seco, congelado o enlatado', texto: 'Cada presentación cambia los dígitos. Las fresas frescas son {50306700}, las orgánicas {50316700} y las congeladas {50346700}.' },
      { titulo: 'Chile fresco o seco', texto: 'El jalapeño es {50405625}. El chipotle o morita aparece como palabra similar de {50425525}.' },
    ],
    ejemplos: ['TOMATES', 'ZANAHORIAS'],
    relacionadas: ['alimentos-y-abarrotes', 'carne-pescado-y-lacteos', 'fertilizantes-y-plaguicidas'],
  },
  'carne-pescado-y-lacteos': {
    titulo: 'Clave SAT de carne, pollo, pescado y lácteos para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para carne, pollo, cerdo, pescado, mariscos, leche, queso y huevo, y cómo elegir entre procesado y sin procesar.',
    h1: 'Clave SAT de carne, pollo, pescado y lácteos para Carta Porte',
    intro: 'En carnes el catálogo pregunta dos cosas: si está procesada y si lleva aditivos. El pollo sin aditivos y con proceso mínimo es {50111515}.',
    grupos: [
      { titulo: 'Carne y aves', claves: ['50111513', '50111516', '50111514', '50111515', '50111520', '50112005', '50112009'] },
      { titulo: 'Pescado y mariscos', claves: ['50121539', '50121537', '50121538', '50121611', '50121612'] },
      { titulo: 'Lácteos y huevo', claves: ['50131706', '50131701', '50131702', '50131704', '50131801', '50131802', '50131612'] },
    ],
    confusiones: [
      { titulo: 'Mínimamente procesada o procesada', texto: '{50111513} y {50112004} se parecen, pero la segunda es carne procesada. Después revisa si lleva aditivos, porque eso cambia de nuevo la clave.' },
      { titulo: 'Leche fresca, de anaquel o en polvo', texto: 'La leche fresca está en una clave con un nombre raro: {50131706}. Aunque la descripción diga «Lactosa», sus palabras similares son leche fresca, leche de vaca y leche cruda. {50131701} es para crema, yogurt y suero de mantequilla. La condensada, la evaporada y la saborizada están en {50131702}, y la de polvo en {50131704}.' },
      { titulo: 'Pollo vivo o en canal', texto: 'El pollo vivo es {10101601}, en el segmento de animales, no en el de alimentos.' },
    ],
    notaPeligroso: 'Aunque parezca raro, las claves de pescado de esta tabla tienen el valor {mp:50121539}. Si el producto no es peligroso, el atributo va con No, pero tiene que ir. Los mariscos tienen {mp:50121611} y no lo llevan.',
    ejemplos: ['QUESO PROCESADO', 'MARISCOS CONGELADOS', 'HUEVO DE GALLINA'],
    relacionadas: ['alimentos-y-abarrotes', 'ganado-y-alimento-para-animales', 'bebidas'],
  },
  bebidas: {
    titulo: 'Clave SAT de refrescos, agua, cerveza y licores para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para agua embotellada, refrescos, jugos, cerveza, vino y licores, y qué pasa con el material peligroso.',
    h1: 'Clave SAT de refrescos, agua, cerveza y licores para Carta Porte',
    intro: 'Los refrescos son {50202306}, el agua es {50202301} y la cerveza es {50202201}. La diferencia principal está en el alcohol: con él, el catálogo pide declarar material peligroso.',
    grupos: [
      { titulo: 'Sin alcohol', claves: ['50202301', '50202310', '50202306', '50202304', '50202305', '50202309', '50202302'] },
      { titulo: 'Con alcohol', claves: ['50202201', '50202203', '50202205', '50202206', '50202207'] },
      { titulo: 'Café y té preparados', claves: ['50201708', '50201712'] },
    ],
    confusiones: [
      { titulo: 'Agua natural o mineral', texto: '{50202301} y {50202310} son claves separadas.' },
      { titulo: 'Jugo fresco o de anaquel', texto: 'El que se conserva sin refrigerar es {50202304}; el fresco es {50202305}.' },
      { titulo: 'Cerveza y licor', texto: 'El tequila, el mezcal y el ron son destilados: {50202206}. La cerveza va en {50202201}. Las dos tienen el valor {mp:50202201}.' },
    ],
    notaPeligroso: 'El valor {mp:50202206} no quiere decir que toda bebida alcohólica sea peligrosa: quiere decir que tú declaras Sí o No. La graduación y la presentación son lo que hay que revisar contra la norma.',
    ejemplos: ['REFRESCOS', 'CERVEZA', 'JUGO FRESCO'],
    relacionadas: ['alimentos-y-abarrotes', 'carne-pescado-y-lacteos', 'tarimas-y-empaques'],
  },
  'ganado-y-alimento-para-animales': {
    titulo: 'Clave SAT de ganado y alimento para animales en Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para ganado vacuno, cerdos, borregos, pollos vivos, croquetas, forraje y alimento balanceado.',
    h1: 'Clave SAT de ganado y alimento para animales en Carta Porte',
    intro: 'Las reses vivas son {10101516}, sin importar si son vacas, toros o becerros. El alimento para el ganado tiene sus propias claves.',
    grupos: [
      { titulo: 'Animales vivos', claves: ['10101516', '10101511', '10101507', '10101508', '10101506', '10101601', '10101603'] },
      { titulo: 'Alimento y forraje', claves: ['10121500', '10121503', '10121504', '10121507', '10122101', '10121604'] },
      { titulo: 'Mascotas', claves: ['10121801', '10121802', '10121804'] },
    ],
    confusiones: [
      { titulo: 'Animal vivo o carne', texto: 'Las claves que empiezan con 1010 son de animales vivos. La carne está en el segmento 50, por ejemplo {50111513}.' },
      { titulo: 'Maíz para forraje o para consumo', texto: '{10121503} es alimento para animales. El maíz como verdura es {50403200} y el de palomitas es {50192112}.' },
      { titulo: 'Borregos y cabras', texto: 'Borregos y carneros son palabras similares de {10101507}; los chivos lo son de {10101508}.' },
    ],
    ejemplos: ['POLLOS VIVOS', 'COMIDA SECA PARA PERROS'],
    relacionadas: ['carne-pescado-y-lacteos', 'fertilizantes-y-plaguicidas', 'alimentos-y-abarrotes'],
  },
  muebles: {
    titulo: 'Clave SAT de muebles y colchones para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para salas, comedores, camas, colchones, roperos, escritorios y sillas, y cuándo usar una clave general.',
    h1: 'Clave SAT de muebles y colchones para Carta Porte',
    intro: 'Hay clave para casi cada mueble: {56101502} para salas y sillones, {56101508} para colchones y {56101509} para roperos y clósets. Si van en juego, existe {56101532}.',
    grupos: [
      { titulo: 'Casa', claves: ['56101502', '56101515', '56101508', '56101543', '56101519', '56101509', '56101516', '56101530', '56101532'] },
      { titulo: 'Oficina', claves: ['56101703', '56101702', '56112104', '56112103', '56112102'] },
    ],
    confusiones: [
      { titulo: 'Vitrina o alacena', texto: 'Las dos son palabras similares de {56101530}, pero la vitrina tiene además clave propia: {56101705}.' },
      { titulo: 'Clóset o ropero', texto: '«Clóset» y «roperos» son palabras similares de {56101509}, entre los muebles. También existe {30161806}, en el grupo de ebanistería de los materiales de construcción.' },
      { titulo: 'Muebles en general', texto: '{56101500} es la clave general. Úsala cuando ninguna específica describa el mueble; para un colchón o una cama hay claves más precisas.' },
      { titulo: 'Colchón, colchón inflable o funda', texto: '{56101508} es el colchón para dormir, {49121507} es el de aire para acampar y {52121504} es la funda.' },
      { titulo: 'Mesa de comedor o mueble de comedor', texto: '{56101543} es la mesa. {56101538} incluye el bufete y el mueble auxiliar.' },
    ],
    ejemplos: ['SOFÁS', 'MESA DE COMEDOR'],
    relacionadas: ['madera', 'electrodomesticos', 'ropa-y-calzado'],
  },
  'ropa-y-calzado': {
    titulo: 'Clave SAT de ropa, telas y calzado para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para pantalones, playeras, camisas, chamarras, zapatos, tenis, uniformes y telas.',
    h1: 'Clave SAT de ropa, telas y calzado para Carta Porte',
    intro: 'La ropa se separa por prenda y por quién la usa: hombre, mujer, niño, niña o bebé. Los pantalones de hombre son {53101502} y los zapatos de mujer son {53111602}.',
    grupos: [
      { titulo: 'Prendas', claves: ['53101502', '53101504', '53101602', '53101604', '53103001', '53101802', '53101804', '53102700'] },
      { titulo: 'Calzado', claves: ['53111601', '53111602', '53111603', '53111901', '53111902', '46181605'] },
      { titulo: 'Telas', claves: ['11161700', '11161800', '11161600'] },
    ],
    confusiones: [
      { titulo: 'Playera, camisa o camiseta', texto: 'El catálogo pone «playeras para hombre» como palabra similar de {53101602}, y aparte tiene {53103001}. Las dos describen una playera; elige una y sé constante.' },
      { titulo: 'Zapato común o de seguridad', texto: 'El calzado con protección es {46181605} y las botas de trabajo son {46181604}, en el segmento de seguridad y no en el de ropa.' },
      { titulo: 'Tela normal o especial', texto: '{11161700} y {11161800} tienen valor {mp:11161700}. Las telas especiales, {11162100}, tienen {mp:11162100} y piden declarar.' },
    ],
    ejemplos: ['CAMISAS PARA HOMBRE', 'ZAPATOS PARA MUJER', 'ZAPATOS DE SEGURIDAD'],
    relacionadas: ['muebles', 'papel-y-carton', 'electronicos'],
  },
  electrodomesticos: {
    titulo: 'Clave SAT de refrigeradores y electrodomésticos para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para refrigerador, lavadora, estufa, microondas, licuadora y refrigeración comercial, y cuál pide declarar material peligroso.',
    h1: 'Clave SAT de refrigeradores y electrodomésticos para Carta Porte',
    intro: 'El refrigerador de casa aparece como «nevera»: {52141501}. La lavadora es {52141601} y el microondas es {52141502}.',
    grupos: [
      { titulo: 'Cocina', claves: ['52141501', '52141509', '52141502', '52141525', '52141504', '52141519', '52141524', '52141506'] },
      { titulo: 'Lavado y clima', claves: ['52141601', '52141602', '52141603', '52141510'] },
      { titulo: 'Refrigeración comercial', claves: ['24131500', '24131501', '24131509', '24131510', '24131600', '24131601', '24131602'] },
    ],
    confusiones: [
      { titulo: 'Refrigerador doméstico o comercial', texto: '{52141501} tiene valor {mp:52141501} en material peligroso. {24131510} tiene {mp:24131510}: si trasladas refrigeradores de mostrador, el atributo MaterialPeligroso es obligatorio. Es el ejemplo que usa el instructivo del SAT.' },
      { titulo: 'Refrigerador o congelador industrial', texto: 'Los refrigeradores industriales ({=24131500}) tienen {mp:24131500}, pero los congeladores industriales ({=24131600}) tienen {mp:24131600}.' },
      { titulo: 'Estufa, parrilla u horno', texto: '«Estufa» es palabra similar de {52141525}. También existen {52141504} y {52141519}. Compara las tres si el aparato combina parrilla y horno.' },
      { titulo: 'Lavadora de ropa o de platos', texto: '{52141601} y {52141505} están en grupos distintos.' },
    ],
    ejemplos: ['NEVERA DOMÉSTICA', 'LAVADORAS DE ROPA PARA USO DOMÉSTICO', 'REFRIGERADOR DE MOSTRADOR'],
    relacionadas: ['electronicos', 'muebles', 'baterias-y-pilas'],
  },
  electronicos: {
    titulo: 'Clave SAT de computadoras, celulares y televisores para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para laptop, computadora de escritorio, tableta, celular, televisor, monitor, impresora y bocinas.',
    h1: 'Clave SAT de computadoras, celulares y televisores para Carta Porte',
    intro: 'El celular es {43191501}, el televisor es {52161505} y la computadora de escritorio es {43211507}. El catálogo dice «computador» en casi todas las descripciones.',
    grupos: [
      { titulo: 'Cómputo', claves: ['43211507', '43211508', '43211503', '43211509', '43211501', '43211902', '43212105', '43212110'] },
      { titulo: 'Telefonía', claves: ['43191501', '43191504', '43191511', '43191600'] },
      { titulo: 'Audio y video', claves: ['52161505', '52161512', '43211607', '52161514', '52161525'] },
    ],
    confusiones: [
      { titulo: 'Bocina o bocina de computadora', texto: '«Bocina para computadora» es palabra similar de {43211607}. Para las demás está {52161512}.' },
      { titulo: 'Laptop: dos claves posibles', texto: '«Laptop» es palabra similar de {43211508}, y también existe {43211503}. Las dos tienen valor {mp:43211508} en material peligroso. Elige una y úsala siempre para el mismo artículo.' },
      { titulo: 'Televisor o monitor', texto: 'El televisor está en aparatos para el hogar, {52161505}; el monitor de computadora es {43211902}.' },
      { titulo: 'Equipo o batería suelta', texto: 'Si trasladas baterías de repuesto por separado, son {26111711} u otra clave de baterías, con valor {mp:26111711}.' },
    ],
    ejemplos: ['TELÉFONO MÓVIL', 'COMPUTADORA DE ESCRITORIO', 'TELEVISOR'],
    relacionadas: ['electrodomesticos', 'baterias-y-pilas', 'muebles'],
  },
  medicamentos: {
    titulo: 'Clave SAT de medicamentos para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para paracetamol, ibuprofeno, antibióticos, insulina, vacunas y material de curación, y los datos de COFEPRIS.',
    h1: 'Clave SAT de medicamentos para Carta Porte',
    intro: 'Los medicamentos se buscan por la sustancia activa, no por la marca. El paracetamol está como {51142001} y el ibuprofeno como {51142106}.',
    grupos: [
      { titulo: 'Medicamentos comunes', claves: ['51142001', '51142106', '51142002', '51101511', '51171909', '51181506', '51181517', '51191905'] },
      { titulo: 'Por grupo', claves: ['51101500', '51161800', '51201600', '51102700'] },
      { titulo: 'Material de curación', claves: ['42311505', '42311511', '42132203', '42132205'] },
      { titulo: 'Veterinarios', claves: ['42121600', '51102600'] },
    ],
    confusiones: [
      { titulo: 'Paracetamol solo o combinado', texto: '{51142001} es la sustancia sola. Con ácido acetilsalicílico es {51142405}, y con clorfeniramina es {51161812}.' },
      { titulo: 'La misma sustancia con otra sal', texto: 'El catálogo separa algunas sales y su valor de material peligroso puede cambiar: {51101603} tiene {mp:51101603} y {51101624} tiene {mp:51101624}. Lee la denominación genérica completa.' },
      { titulo: 'Guantes de examen o de cirugía', texto: '{42132203} y {42132205} son claves distintas.' },
    ],
    regla: {
      titulo: 'Datos del sector COFEPRIS',
      texto: 'Además de la clave, el instructivo del SAT pide registrar los campos del sector COFEPRIS cuando el producto está relacionado con él. «Medicamento» es la clave 01 del catálogo c_SectorCOFEPRIS. Entre los campos que enumera el instructivo están la denominación genérica y la distintiva, el fabricante, la fecha de caducidad, el lote y la forma farmacéutica.',
      fuentes: ['instructivo', 'catalogos'],
    },
    ejemplos: ['IBUPROFENO', 'AMOXICILINA', 'INSULINA'],
    relacionadas: ['productos-quimicos', 'productos-de-limpieza', 'ganado-y-alimento-para-animales'],
  },
  'fertilizantes-y-plaguicidas': {
    titulo: 'Clave SAT de fertilizantes y plaguicidas para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para fertilizante nitrogenado, NPK, abono orgánico, herbicida, insecticida, fungicida y semillas.',
    h1: 'Clave SAT de fertilizantes y plaguicidas para Carta Porte',
    intro: 'El fertilizante se ubica por su nutriente principal: {10171601} o {10171605}, por ejemplo. Herbicidas, fungicidas e insecticidas van aparte, y todos piden declarar material peligroso.',
    grupos: [
      { titulo: 'Fertilizantes', claves: ['10171601', '10171602', '10171603', '10171605', '10171608', '10171600'] },
      { titulo: 'Abonos orgánicos', claves: ['10171501', '10171504', '10171506', '10171505'] },
      { titulo: 'Plaguicidas', claves: ['10171700', '10171701', '10171702', '10191509', '10191506'] },
      { titulo: 'Semillas', claves: ['10151600', '10151500', '10151700'] },
    ],
    confusiones: [
      { titulo: 'Urea', texto: 'Buscar «urea» lleva a claves de plástico, como {13101904}, y de resina, como {13111027}. Como fertilizante, la urea aporta nitrógeno: revisa {10171601}.' },
      { titulo: 'Orgánico o químico', texto: 'El humus, {10171506}, tiene valor {mp:10171506}. Los químicos, como {10171601}, tienen {mp:10171601}. El abono genérico, {10171504}, también tiene {mp:10171504}. «Abono orgánico para tierra» es palabra similar de {11131603}, con valor {mp:11131603}; el estiércol y el guano son {10171501}.' },
      { titulo: 'Herbicida, fungicida o insecticida', texto: 'Los dos primeros empiezan con 101717; el insecticida, {10191509}, está con los repelentes de plagas.' },
    ],
    regla: {
      titulo: 'Datos del sector COFEPRIS',
      texto: '«Plaguicidas y fertilizantes» es la clave 05 del catálogo c_SectorCOFEPRIS. El instructivo del SAT pide registrar los campos de ese sector cuando la mercancía está relacionada con él; uno de los que enumera es el número de registro sanitario para plaguicidas o fertilizantes.',
      fuentes: ['instructivo', 'catalogos'],
    },
    ejemplos: ['FERTILIZANTE NITROGENADO', 'HERBICIDA', 'INSECTICIDAS'],
    relacionadas: ['productos-quimicos', 'frutas-y-verduras', 'ganado-y-alimento-para-animales'],
  },
  'chatarra-y-reciclables': {
    titulo: 'Clave SAT de chatarra, cartón y plástico reciclable para Carta Porte',
    descripcion: 'Claves c_ClaveProdServCP para chatarra de acero, cobre y aluminio, desperdicio de papel, plástico, vidrio y aceite usado.',
    h1: 'Clave SAT de chatarra y reciclables para Carta Porte',
    intro: 'La chatarra se clasifica por metal y el desperdicio por material. La de acero es {11191602} y el desecho de papel es {11141604}.',
    grupos: [
      { titulo: 'Metales', claves: ['11191602', '11191603', '11191607', '11191610', '11191608', '11191604', '11191606'] },
      { titulo: 'Otros materiales', claves: ['11141604', '11141602', '11141605', '11141606', '11141607', '11141601'] },
      { titulo: 'Requieren más cuidado', claves: ['11141603', '11141608'] },
    ],
    confusiones: [
      { titulo: 'Acero básico u otra aleación', texto: '{11191602} tiene valor {mp:11191602} en material peligroso. {11191603} tiene {mp:11191603}. Cambiar de una a otra también cambia lo que debe llevar el XML.' },
      { titulo: 'Material nuevo o desperdicio', texto: 'El cartón nuevo es {14121503}. El que va a reciclaje es desperdicio de papel, {11141604}.' },
      { titulo: 'Autos para desguace', texto: 'Tienen su clave, {11191606}, distinta de la chatarra de acero suelta.' },
    ],
    ejemplos: ['CHATARRA DE COBRE', 'CHATARRA DE PLOMO'],
    relacionadas: ['varilla-y-acero', 'papel-y-carton', 'plasticos'],
  },
};
