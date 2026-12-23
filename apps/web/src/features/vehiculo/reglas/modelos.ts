/**
 * Modelos de vehículo que se venden o circulan en México y cómo son sus ruedas de atrás.
 *
 * `confirmado` solo es `true` si la ficha o el catálogo citado lo dice con palabras o lo deja ver en sus
 * medidas, fotos o dibujos (`dice` explica cuál). Todo lo demás va en `false`: la página pregunta y no da
 * nada por hecho. La clave de configuración depende de ejes y llantas, no de la marca.
 */

/** Ruedas de atrás de un vehículo sin semirremolque: un eje sencillo (VL), un eje doble (C2) o dos ejes (C3). */
export type Atras = 'sencilla' | 'doble' | 'dos-ejes';
export type Clase = 'camioneta' | 'camion' | 'tracto' | 'ambos';
/** Silueta con que se dibuja; `chasis` lleva la carrocería que diga el texto. */
export type Forma = 'auto' | 'van' | 'pickup' | 'chasis';

export interface Fuente {
  titulo: string;
  url: string;
}

export interface Modelo {
  id: string;
  nombre: string;
  marca: string;
  /** Como lo escribe la gente, sin espacios ni guiones. */
  alias: readonly string[];
  /** Número de modelo que solo cuenta si el texto también trae la marca. */
  numeros?: readonly string[];
  clase: Clase;
  /** Nombre de una serie o familia con varios modelos: cede ante un modelo concreto y nunca lo sustituye. */
  serie?: true;
  forma?: Forma;
  /** Versiones que existen según la fuente. Vacío: no se pudo comprobar. */
  atras: readonly Atras[];
  confirmado: boolean;
  /** Qué dice la fuente, o por qué hay que preguntar. */
  dice: string;
  fuente?: Fuente;
}

/** Día en que se consultaron todas las fuentes de este archivo. */
export const CONSULTA = '2026-12-23';

const MYCAR = 'https://s3-us-west-2.amazonaws.com/my-car-mexico/modelos';
const NISSAN = 'https://www.nissan.com.mx/content/dam/Nissan/mexico';
const RAM = 'https://www.ram.com/content/dam/cross-regional/nafta/ramtrucks/es_mx/archivos-descargables';
const ISUZU = 'https://www.isuzumex.com.mx/assets/Fichas_tecnicas';
const FL = 'https://admin.freightliner.com.mx/files';
const VOLVO = 'https://www.volvotrucks.mx/media/vtna/files/shared';

const SIN_FICHA = 'No encontré una ficha que diga cómo son sus ruedas de atrás.';
const SENCILLA: readonly Atras[] = ['sencilla'];
const DOBLE: readonly Atras[] = ['doble'];

const si = (id: string, marca: string, nombre: string, alias: readonly string[], clase: Clase, forma: Forma, atras: readonly Atras[], dice: string, titulo: string, url: string, numeros?: readonly string[]): Modelo => ({
  id, marca, nombre, alias, clase, forma, atras, confirmado: true, dice, fuente: { titulo, url }, ...(numeros ? { numeros } : {}),
});
const pregunta = (id: string, marca: string, nombre: string, alias: readonly string[], clase: Clase, forma: Forma, dice = SIN_FICHA, fuente?: Fuente, numeros?: readonly string[]): Modelo => ({
  id, marca, nombre, alias, clase, forma, atras: [], confirmado: false, dice, ...(fuente ? { fuente } : {}), ...(numeros ? { numeros } : {}),
});

const serie = (id: string, marca: string, nombre: string, alias: readonly string[], clase: Clase, forma: Forma, dice: string, fuente?: Fuente, numeros?: readonly string[]): Modelo => ({
  ...pregunta(id, marca, nombre, alias, clase, forma, dice, fuente, numeros), serie: true,
});
/** Auto cuyas fotos (de lado o de atrás) dejan ver una sola llanta por lado en el eje trasero. */
const auto = (id: string, marca: string, nombre: string, anio: number, alias: readonly string[], numeros?: readonly string[]): Modelo =>
  si(id, marca, nombre, alias, 'camioneta', 'auto', ['sencilla'], 'Las fotos muestran una llanta por lado atrás.', `Fotos del ${nombre} ${anio} en My Car México`, `https://my-car.mx/auto/${id}`, numeros);

/** Autos cuyo nombre no es también una palabra común; los demás solo cuentan junto a su marca. */
const INCONFUNDIBLES = new Set(['yaris', 'civic', 'tiida', 'aprio', 'platina']);

const FORD_SD: Fuente = { titulo: 'Ford México, catálogo Super Duty Chasis 2026', url: `${MYCAR}/afb1cdbd/ford-super-duty-chasis-2026-catalogo-descargable.pdf` };
const FORD_SD_DICE = 'El catálogo da dos anchos de rueda (interiores y exteriores), pero no dice «doble rodada».';
const ELF_456: Fuente = { titulo: 'Isuzu México, ficha técnica ELF 400, 500 y 600', url: `${ISUZU}/ELF/ficha-tecnica-ELF-400-500-600%202026.pdf` };

export const MODELOS: readonly Modelo[] = [
  /* ---------- Autos, camionetas y vans con rueda trasera sencilla comprobada ---------- */
  si('np300', 'Nissan', 'Nissan NP300', ['np300', 'np300chasis', 'np300estacas', 'np300doblecabina', 'estaquitas'], 'camioneta', 'chasis', SENCILLA, 'Las fotos del chasis cabina y de la pick up muestran una llanta por lado atrás.', 'Nissan México, catálogo NP300 2021', `${NISSAN}/brochures/np300/MY21/CAT%20NP300%20MY21_PACE.pdf`),
  si('frontier', 'Nissan', 'Nissan Frontier', ['frontier', 'nissanfrontier'], 'camioneta', 'pickup', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Nissan México, catálogo de comerciales 2023', `${NISSAN}/compra-un-nissan/fleet-solutions/catalogos/nissan-2023-fleet_solutions-catalogo_comerciales.pdf`),
  si('urvan', 'Nissan', 'Nissan NV350 Urvan', ['urvan', 'nv350', 'nv350urvan', 'urvanpanel'], 'camioneta', 'van', SENCILLA, 'Las fotos de la versión panel muestran una llanta por lado atrás.', 'Nissan México, catálogo de comerciales 2023', `${NISSAN}/compra-un-nissan/fleet-solutions/catalogos/nissan-2023-fleet_solutions-catalogo_comerciales.pdf`),
  si('hilux', 'Toyota', 'Toyota Hilux', ['hilux', 'hiluxchasis', 'hiluxchasiscabina'], 'camioneta', 'chasis', SENCILLA, 'En el chasis cabina la entrevía trasera es igual a la delantera (1,510 mm) y el ancho total es de 1,800 mm: no cabe rueda doble.', 'Toyota México, ficha técnica Hilux 2026', `${MYCAR}/fb62e32e/Hilux-2026.pdf`),
  si('hiace', 'Toyota', 'Toyota Hiace', ['hiace'], 'camioneta', 'van', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Toyota México, ficha técnica Hiace 2026', `${MYCAR}/f688f53a/Hiace-2026.pdf`),
  si('saveiro', 'Volkswagen', 'Volkswagen Saveiro', ['saveiro'], 'camioneta', 'pickup', SENCILLA, 'La foto trasera muestra una llanta por lado.', 'Volkswagen México, catálogo Saveiro 2024', 'https://www.vw.com.mx/idhub/content/dam/onehub_pkw/importers/mx/catalogos/2024/catalogo_volkswagen_saveiro_mexico.pdf'),
  si('gol', 'Volkswagen', 'Volkswagen Gol', ['gol', 'golsedan'], 'camioneta', 'auto', SENCILLA, 'La foto trasera muestra una llanta por lado.', 'Volkswagen México, catálogo Gol Sedán 2018 (copia de archivo)', 'https://www.thesamba.com/vw/archives/lit/2018_gol_sedan_mexico/2018_Gol_Sedan_Catalog_Mexico.pdf'),
  si('tsuru', 'Nissan', 'Nissan Tsuru', ['tsuru'], 'camioneta', 'auto', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Nissan, historia del Tsuru (2017)', 'https://usa.nissannews.com/media_storage/downloads/N1161_Tsuru.pdf'),
  si('vento', 'Volkswagen', 'Volkswagen Vento', ['vento'], 'camioneta', 'auto', SENCILLA, 'Las fotos de lado y de atrás muestran una llanta por lado.', 'Volkswagen México, catálogo Vento 2018 (copia de archivo)', 'https://www.thesamba.com/vw/archives/lit/2018_vento_mexico/2018_Vento_Catalog_Mexico.pdf'),
  auto('nissan-versa', 'Nissan', 'Nissan Versa', 2026, ['versa']),
  auto('nissan-march', 'Nissan', 'Nissan March', 2026, ['march']),
  auto('nissan-sentra', 'Nissan', 'Nissan Sentra', 2026, ['sentra']),
  auto('nissan-v-drive', 'Nissan', 'Nissan V-Drive', 2026, ['vdrive']),
  auto('chevrolet-aveo', 'Chevrolet', 'Chevrolet Aveo', 2026, ['aveo']),
  auto('chevrolet-onix', 'Chevrolet', 'Chevrolet Onix', 2026, ['onix']),
  auto('volkswagen-jetta', 'Volkswagen', 'Volkswagen Jetta', 2027, ['jetta']),
  auto('volkswagen-virtus', 'Volkswagen', 'Volkswagen Virtus', 2027, ['virtus']),
  auto('volkswagen-polo', 'Volkswagen', 'Volkswagen Polo', 2026, ['vwpolo', 'volkswagenpolo'], ['polo']),
  auto('toyota-corolla', 'Toyota', 'Toyota Corolla', 2027, ['corolla']),
  auto('hyundai-grand-i10', 'Hyundai', 'Hyundai Grand i10', 2027, ['grandi10', 'i10']),
  auto('honda-city', 'Honda', 'Honda City', 2026, ['hondacity'], ['city']),
  auto('mazda-2-sedan', 'Mazda', 'Mazda 2', 2026, ['mazda2']),
  auto('mazda-3-sedan', 'Mazda', 'Mazda 3', 2027, ['mazda3']),
  auto('dodge-attitude', 'Ram', 'Dodge Attitude', 2026, ['attitude']),
  auto('renault-kwid', 'Renault', 'Renault Kwid', 2026, ['kwid']),
  auto('seat-ibiza', 'Seat', 'Seat Ibiza', 2027, ['ibiza']),
  si('tornado-van', 'Chevrolet', 'Chevrolet Tornado Van', ['tornado', 'tornadovan'], 'camioneta', 'van', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Chevrolet México, ficha Tornado Van 2026', `${MYCAR}/9e6380d9/Tornado-Van-2026.pdf`),
  si('s10', 'Chevrolet', 'Chevrolet S10 Max', ['s10', 's10max'], 'camioneta', 'chasis', SENCILLA, 'La foto del chasis cabina muestra una llanta por lado atrás.', 'Chevrolet México, fotos de la S10 Max 2027 en My Car México', 'https://my-car.mx/auto/chevrolet-s10-max'),
  si('silverado', 'Chevrolet', 'Chevrolet Silverado 1500', ['silverado1500'], 'camioneta', 'pickup', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Chevrolet México, ficha Silverado 2026', `${MYCAR}/bdb26dd4/Silverado-2026.pdf`),
  si('ram700', 'Ram', 'Ram 700', ['ram700'], 'camioneta', 'pickup', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Ram México, ficha Ram 700 2024', `${RAM}/ram-700-2024/2024%20RAM%20700.pdf`, ['700']),
  si('ram1500', 'Ram', 'Ram 1500', ['ram1500'], 'camioneta', 'pickup', SENCILLA, 'La foto muestra una llanta por lado atrás.', 'Ram México, ficha Ram 1500 2026', `${RAM}/ram-1500-2026/FT_RAM-1500-2026_13NOV2025.pdf`, ['1500']),
  si('f150', 'Ford', 'Ford F-150', ['f150'], 'camioneta', 'pickup', SENCILLA, 'Las fotos de lado y de atrás muestran una llanta por lado.', 'Ford México, catálogo F-150 2026', `${MYCAR}/35ae343c/ford-f-150-2026-catalogo-descargable.pdf`, ['150']),
  si('l200', 'Mitsubishi', 'Mitsubishi L200', ['l200'], 'camioneta', 'pickup', SENCILLA, 'La foto trasera muestra una llanta por lado.', 'Mitsubishi México, fotos de la L200 2027 en My Car México', 'https://my-car.mx/auto/mitsubishi-l200'),
  si('kangoo', 'Renault', 'Renault Kangoo', ['kangoo'], 'camioneta', 'van', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Renault México, catálogo Kangoo 2023', 'https://cdn.group.renault.com/ren/mx/pdf/catalogos_2023/Catalogo-%20Kangoo-2023.pdf.asset.pdf/f13c2c5e19.pdf'),
  si('oroch', 'Renault', 'Renault Oroch', ['oroch', 'dusteroroch'], 'camioneta', 'pickup', SENCILLA, 'Las fotos muestran una llanta por lado atrás.', 'Renault México, catálogo Oroch 2026', `${MYCAR}/32340f0a/Oroch-2026.pdf`),
  si('partner', 'Peugeot', 'Peugeot Partner Rapid', ['partner', 'partnerrapid'], 'camioneta', 'van', SENCILLA, 'El dibujo de atrás con medidas muestra una llanta por lado.', 'Peugeot México, ficha Partner Rapid 2026', `${MYCAR}/b79be050/FT_PARTNER_RAPID_FIREFLY_MY26_ENE26.pdf`),
  si('manager', 'Peugeot', 'Peugeot Manager', ['manager', 'peugeotmanager'], 'camioneta', 'van', SENCILLA, 'Las fotos y los dibujos con medidas muestran una llanta por lado atrás.', 'Peugeot México, ficha Manager 2027', `${MYCAR}/9aa89f65/ficha-tecnica-13jul26-peugeot-manager-2027-l2h2-l4h2-'digital'.pdf`),

  /* ---------- Camiones con ruedas traseras comprobadas ---------- */
  si('elf100', 'Isuzu', 'Isuzu ELF 100', ['elf100'], 'camion', 'chasis', SENCILLA, 'Dice «Rodado Trasero Sencillo».', 'Isuzu México, ficha ELF 100 2026', `${ISUZU}/ELF/ficha-tecnica-ELF-100_2026.pdf`),
  si('elf200', 'Isuzu', 'Isuzu ELF 200', ['elf200'], 'camion', 'chasis', SENCILLA, 'Dice «Rodado sencillo».', 'Isuzu México, ficha ELF 200 y 300 2026', `${ISUZU}/ELF/ficha-tecnica-ELF-200-300%202026.pdf`),
  si('elf300', 'Isuzu', 'Isuzu ELF 300', ['elf300'], 'camion', 'chasis', DOBLE, 'Dice «Rodado doble».', 'Isuzu México, ficha ELF 200 y 300 2026', `${ISUZU}/ELF/ficha-tecnica-ELF-200-300%202026.pdf`),
  si('forward800', 'Isuzu', 'Isuzu Forward 800', ['forward800'], 'camion', 'chasis', DOBLE, 'Dice «Rodado Trasero Doble».', 'Isuzu México, ficha Forward 800 2026', `${ISUZU}/FORWARD/ficha-tecnica-FORWARD-800%202026.pdf`),
  si('forward1100', 'Isuzu', 'Isuzu Forward 1100', ['forward1100'], 'camion', 'chasis', DOBLE, 'Dice «Rodado Trasero Doble».', 'Isuzu México, ficha Forward 1100 2026', `${ISUZU}/FORWARD/ficha-tecnica-FORWARD-1100%202026.pdf`),
  si('ram4000', 'Ram', 'Ram 4000', ['ram4000', 'dodge4000', 'dodgeram4000'], 'camioneta', 'chasis', DOBLE, 'Dice «eje sólido de doble rodada».', 'Ram México, ficha Ram 4000 2026', `${RAM}/ram-4000-2026/FT-RAM-4000-2026.pdf`, ['4000']),
  si('x350', 'JAC', 'JAC X350', ['x350', 'jacx350'], 'camion', 'chasis', DOBLE, 'Dice «doble rodado trasero».', 'Autocosmos México, presentación de la JAC X350 2026', 'https://noticias.autocosmos.com.mx/2025/08/25/jac-x350-2026-llega-a-mexico-ahora-con-nuevo-motor-euro-6-conoce-su-precio'),
  si('fl360-715', 'Freightliner', 'Freightliner FL360 715', ['fl360715', 'fl715', '360715'], 'camion', 'chasis', DOBLE, 'El eje trasero lleva cuatro rines con llanta de tracción y es 4x2.', 'Freightliner México, folleto FL360 715 y 915', `${FL}/Brochure-360-915-715-28112025-compressed-6DmEAmUQ4LJp-mGazgswotCtk.pdf`, ['715']),
  si('fl360-915', 'Freightliner', 'Freightliner FL360 915', ['fl360915', 'fl915', '360915'], 'camion', 'chasis', DOBLE, 'El eje trasero lleva cuatro rines con llanta de tracción y es 4x2.', 'Freightliner México, folleto FL360 715 y 915', `${FL}/Brochure-360-915-715-28112025-compressed-6DmEAmUQ4LJp-mGazgswotCtk.pdf`, ['915']),
  si('fl360-2832', 'Freightliner', 'Freightliner FL360 2832', ['fl3602832', 'fl2832', '3602832', 'fl2832r', '2832r'], 'camion', 'chasis', ['dos-ejes'], 'Es 6x2 y la ficha lista dos ejes traseros.', 'Freightliner México, ficha FL360 2832', `${FL}/FT2832-skfQM_mlIfEg.pdf`, ['2832']),

  /* ---------- Existen en dos versiones ---------- */
  { id: 'transit', marca: 'Ford', nombre: 'Ford Transit', alias: ['transit', 'transitvan', 'transit250', 'transit350', 'transitchasis'], clase: 'camioneta', forma: 'van', atras: ['sencilla', 'doble'], confirmado: true, dice: 'Se vende con rueda trasera sencilla y con doble, según la versión.', fuente: { titulo: 'Ford México, catálogo Transit 2026', url: `${MYCAR}/df7b0e4e/ford-transit-van-chasis-pasajeros-2026-gasolina-catalogo-descargable-v2.pdf` } },
  { id: 'sprinter', marca: 'Mercedes-Benz', nombre: 'Mercedes-Benz Sprinter', alias: ['sprinter'], clase: 'camioneta', forma: 'van', atras: ['sencilla', 'doble'], confirmado: true, dice: 'Hay una versión «doble rodado» junto a otras que no lo son.', fuente: { titulo: 'Autocosmos México, Sprinter Cargo 516 Mediana Doble Rodado', url: 'https://www.autocosmos.com.mx/catalogo/2021/mercedes/sprinter-van/cargo-516-mediana-doble-rodado/168216' } },

  /* ---------- Sin confirmar: se pregunta ---------- */
  pregunta('cabstar', 'Nissan', 'Nissan Cabstar', ['cabstar'], 'camion', 'chasis'),
  pregunta('courier', 'Ford', 'Ford Transit Courier', ['courier', 'transitcourier'], 'camioneta', 'van'),
  ...([
    ['yaris', 'Toyota', 'Toyota Yaris'], ['fiesta', 'Ford', 'Ford Fiesta'], ['focus', 'Ford', 'Ford Focus'], ['figo', 'Ford', 'Ford Figo'], ['spark', 'Chevrolet', 'Chevrolet Spark'], ['beat', 'Chevrolet', 'Chevrolet Beat'],
    ['platina', 'Nissan', 'Nissan Platina'], ['aprio', 'Nissan', 'Nissan Aprio'], ['tiida', 'Nissan', 'Nissan Tiida'], ['bora', 'Volkswagen', 'Volkswagen Bora'], ['golf', 'Volkswagen', 'Volkswagen Golf'],
    ['civic', 'Honda', 'Honda Civic'], ['swift', 'Suzuki', 'Suzuki Swift'], ['logan', 'Renault', 'Renault Logan'], ['rio', 'Kia', 'Kia Rio'],
  ] as const).map(([id, marca, nombre]) => pregunta(id, marca, nombre, [`${marca.toLowerCase()}${id}`, ...(INCONFUNDIBLES.has(id) ? [id] : [])], 'camioneta', 'auto', SIN_FICHA, undefined, [id])),
  pregunta('lobo', 'Ford', 'Ford Lobo', ['lobo', 'fordlobo'], 'camioneta', 'pickup'),
  pregunta('cheyenne', 'Chevrolet', 'Chevrolet Cheyenne', ['cheyenne'], 'camioneta', 'pickup'),
  pregunta('f350', 'Ford', 'Ford F-350', ['f350', 'f350superduty'], 'camioneta', 'chasis', FORD_SD_DICE, FORD_SD, ['350']),
  pregunta('f450', 'Ford', 'Ford F-450', ['f450', 'f450superduty'], 'camioneta', 'chasis', FORD_SD_DICE, FORD_SD, ['450']),
  pregunta('f550', 'Ford', 'Ford F-550', ['f550', 'f550superduty'], 'camioneta', 'chasis', FORD_SD_DICE, FORD_SD, ['550']),
  serie('silverado-serie', 'Chevrolet', 'Chevrolet Silverado', ['silverado'], 'camioneta', 'pickup', 'Hay Silverado 1500, 2500 y 3500. La 1500 lleva rueda sencilla; de las otras no encontré ficha. Falta saber cuál es la tuya.'),
  pregunta('silverado3500', 'Chevrolet', 'Chevrolet Silverado 2500 o 3500', ['silverado2500', 'silverado3500', 'silveradohd'], 'camioneta', 'chasis', SIN_FICHA, undefined, ['3500']),
  pregunta('ram2500', 'Ram', 'Ram 2500', ['ram2500'], 'camioneta', 'pickup', SIN_FICHA, undefined, ['2500']),
  pregunta('promaster', 'Ram', 'Ram ProMaster', ['promaster'], 'camioneta', 'van'),
  pregunta('promaster-rapid', 'Ram', 'Ram ProMaster Rapid', ['promasterrapid'], 'camioneta', 'van'),
  pregunta('crafter', 'Volkswagen', 'Volkswagen Crafter', ['crafter'], 'camioneta', 'van', 'La ficha lista llanta trasera «Super Single» y también otras medidas, según la versión.', { titulo: 'Volkswagen México, ficha Crafter Cargo Van 2026', url: `${MYCAR}/84f30a32/Crafter-Cargo-Van-2026.pdf` }),
  pregunta('transporter', 'Volkswagen', 'Volkswagen Transporter', ['transporter'], 'camioneta', 'van'),
  serie('elf', 'Isuzu', 'Isuzu ELF', ['elf'], 'camion', 'chasis', 'La ELF 100 y la 200 llevan rueda sencilla y la 300, doble. Falta saber cuál es la tuya.', { titulo: 'Isuzu México, ficha ELF 200 y 300 2026', url: `${ISUZU}/ELF/ficha-tecnica-ELF-200-300%202026.pdf` }),
  pregunta('elf400', 'Isuzu', 'Isuzu ELF 400, 500 o 600', ['elf400', 'elf500', 'elf600'], 'camion', 'chasis', 'La ficha da la medida de la llanta, pero no cuántas lleva atrás.', ELF_456),
  pregunta('forward1400', 'Isuzu', 'Isuzu Forward 1400', ['forward1400'], 'camion', 'chasis'),
  serie('forward', 'Isuzu', 'Isuzu Forward', ['forward'], 'camion', 'chasis', 'La Forward 800 y la 1100 llevan rueda doble; de la 1400 no encontré ficha. Falta saber cuál es la tuya.', { titulo: 'Isuzu México, ficha Forward 800 2026', url: `${ISUZU}/FORWARD/ficha-tecnica-FORWARD-800%202026.pdf` }),
  pregunta('hino816', 'Hino', 'Hino 816 (serie 300)', ['hino816', 'hino816hv'], 'camion', 'chasis', SIN_FICHA, undefined, ['816']),
  pregunta('hino1018', 'Hino', 'Hino 1018 (serie 500)', ['hino1018'], 'camion', 'chasis', SIN_FICHA, undefined, ['1018']),
  serie('hino300', 'Hino', 'Hino serie 300', ['hino300', 'hinoserie300'], 'camion', 'chasis', 'Serie 300 es una familia, no un modelo. Falta saber cuál es el tuyo.'),
  serie('hino500', 'Hino', 'Hino serie 500', ['hino500', 'hinoserie500'], 'camion', 'chasis', 'Serie 500 es una familia, no un modelo. Falta saber cuál es el tuyo.'),
  pregunta('fl1217', 'Freightliner', 'Freightliner FL 1217 R', ['fl1217', 'fl1217r', 'fl3601217', '1217r'], 'camion', 'chasis', SIN_FICHA, undefined, ['1217']),
  pregunta('fl1828', 'Freightliner', 'Freightliner FL 1828 R', ['fl1828', 'fl1828r', 'fl3601828', '1828r'], 'camion', 'chasis', SIN_FICHA, undefined, ['1828']),
  pregunta('fl1832', 'Freightliner', 'Freightliner FL360 1832', ['fl1832', 'fl3601832', '1832r', 'fl1832r'], 'camion', 'chasis', 'La ficha dice 4x2, un solo eje atrás, pero no si la rueda es doble.', { titulo: 'Freightliner México, ficha FL360 1832', url: `${FL}/1832-O_aBVdP-EazO.pdf` }, ['1832']),
  serie('fl360', 'Freightliner', 'Freightliner FL360', ['fl360'], 'camion', 'chasis', 'El 715 y el 915 llevan rueda doble; el 2832, dos ejes atrás. Falta saber cuál es el tuyo.', { titulo: 'Freightliner México, folleto FL360 715 y 915', url: `${FL}/Brochure-360-915-715-28112025-compressed-6DmEAmUQ4LJp-mGazgswotCtk.pdf` }, ['360']),
  pregunta('jacx200', 'JAC', 'JAC X200', ['x200', 'jacx200'], 'camion', 'chasis', 'Una reseña menciona doble rodada, pero no encontré la ficha.', { titulo: 'Autocosmos México, JAC X200', url: 'https://www.autocosmos.com.mx/catalogo/vigente/jac/x200' }),
  pregunta('sunray', 'JAC', 'JAC Sunray', ['sunray'], 'camioneta', 'van'),
  pregunta('miler', 'Foton', 'Foton Miler', ['miler', 'fotonmiler', 'miller', 'fotonmiller'], 'camion', 'chasis'),
  pregunta('fotons3', 'Foton', 'Foton Aumark S3, S5 o S6', ['fotons3', 'fotons5', 'fotons6', 'fotonaumark', 'aumark'], 'camion', 'chasis'),
  pregunta('canter', 'Fuso', 'Fuso Canter', ['canter', 'fusocanter'], 'camion', 'chasis'),

  /* ---------- Camión o tractocamión, según cómo venga armado ---------- */
  pregunta('m2', 'Freightliner', 'Freightliner M2', ['m2', 'm2106', 'm2112', 'm2106plus', 'freightlinerm2'], 'ambos', 'chasis', 'Se vende en 4x2, 6x2 y 6x4, con carrocería o con quinta rueda.', { titulo: 'Freightliner México, ficha M2 106 Plus', url: `${FL}/FICHA-M2-PLUS-CORTA-25112025-compressed-compressed--1--FK7ELdGXu7vx.pdf` }),
  pregunta('t370', 'Kenworth', 'Kenworth T370', ['t370'], 'ambos', 'chasis', 'Se vende en 4x2, 6x2 y 6x4, como camión o como tractocamión.', { titulo: 'Portal Automotriz, Kenworth T370', url: 'https://portalautomotriz.com/print/camiones/medianos/t370' }),
  pregunta('t880', 'Kenworth', 'Kenworth T880', ['t880'], 'ambos', 'chasis'),
  pregunta('t800', 'Kenworth', 'Kenworth T800', ['t800'], 'ambos', 'chasis'),
  pregunta('mv', 'International', 'International MV', ['internationalmv', 'mv607'], 'ambos', 'chasis', SIN_FICHA, undefined, ['mv']),
  pregunta('hv', 'International', 'International HV', ['internationalhv', 'hv607'], 'ambos', 'chasis', SIN_FICHA, undefined, ['hv']),
  pregunta('durastar', 'International', 'International Durastar', ['durastar'], 'ambos', 'chasis', SIN_FICHA, undefined, ['4300', '4400']),
  pregunta('ct', 'International', 'International CT', ['internationalct', 'ct4'], 'ambos', 'chasis', SIN_FICHA, undefined, ['ct']),
  pregunta('p567', 'Peterbilt', 'Peterbilt 567', ['peterbilt567'], 'ambos', 'chasis', 'Se vende con uno, dos o tres ejes motrices.', { titulo: 'Peterbilt, folleto 567', url: 'https://www.peterbilt.com/static-assets/documents/resources/peterbilt567_brochure.pdf' }, ['567']),
  pregunta('volvovm', 'Volvo', 'Volvo VM', ['volvovm'], 'ambos', 'chasis', 'Se vende en 4x2 y 6x2.', { titulo: 'Volvo Trucks México, ficha VM 6x2', url: `${VOLVO}/vm-6x2r-ficha-tecnica.pdf` }, ['vm']),

  /* ---------- Tractocamiones: siempre se preguntan los ejes ---------- */
  pregunta('t680', 'Kenworth', 'Kenworth T680', ['t680'], 'tracto', 'chasis'),
  pregunta('t660', 'Kenworth', 'Kenworth T660', ['t660'], 'tracto', 'chasis'),
  pregunta('w900', 'Kenworth', 'Kenworth W900', ['w900'], 'tracto', 'chasis'),
  pregunta('cascadia', 'Freightliner', 'Freightliner Cascadia', ['cascadia'], 'tracto', 'chasis', 'Se vende en 4x2, 6x2 y 6x4.', { titulo: 'Freightliner, folleto Cascadia', url: 'https://dtnacontent-dtna.prd.freightliner.com/content/dam/enterprise/documents/15598-cascadia-overview-brochure.pdf' }),
  pregunta('columbia', 'Freightliner', 'Freightliner Columbia', ['columbia'], 'tracto', 'chasis'),
  pregunta('vnl', 'Volvo', 'Volvo VNL', ['vnl', 'volvovnl'], 'tracto', 'chasis', 'Se vende en 4x2, 6x2 y 6x4.', { titulo: 'Volvo Trucks, especificaciones VNL', url: 'https://www.volvotrucks.us/trucks/vnl/specifications/' }),
  pregunta('fh', 'Volvo', 'Volvo FH', ['volvofh', 'fh16'], 'tracto', 'chasis', 'Se vende en 4x2 y 6x4.', { titulo: 'Volvo Trucks México, ficha FH 6x4', url: `${VOLVO}/fh-6x4t-mixto-ficha-tecnica.pdf` }, ['fh']),
  pregunta('lt', 'International', 'International LT', ['internationallt', 'lt625'], 'tracto', 'chasis', SIN_FICHA, undefined, ['lt']),
  pregunta('prostar', 'International', 'International ProStar', ['prostar'], 'tracto', 'chasis'),
  pregunta('p579', 'Peterbilt', 'Peterbilt 579', ['peterbilt579'], 'tracto', 'chasis', SIN_FICHA, undefined, ['579']),
  pregunta('p389', 'Peterbilt', 'Peterbilt 389', ['peterbilt389'], 'tracto', 'chasis', SIN_FICHA, undefined, ['389']),
];

/** Marcas que se reconocen aunque no se diga el modelo. */
export const MARCAS: Readonly<Record<string, string>> = {
  nissan: 'Nissan', toyota: 'Toyota', volkswagen: 'Volkswagen', vw: 'Volkswagen', chevrolet: 'Chevrolet', chevy: 'Chevrolet', gmc: 'GMC', ram: 'Ram', dodge: 'Ram', ford: 'Ford',
  mitsubishi: 'Mitsubishi', renault: 'Renault', peugeot: 'Peugeot', isuzu: 'Isuzu', jac: 'JAC', freightliner: 'Freightliner', mercedes: 'Mercedes-Benz', hino: 'Hino', foton: 'Foton', fuso: 'Fuso',
  kenworth: 'Kenworth', international: 'International', peterbilt: 'Peterbilt', volvo: 'Volvo', scania: 'Scania', man: 'MAN', mack: 'Mack', dina: 'Dina', hyundai: 'Hyundai', fiat: 'Fiat',
  honda: 'Honda', mazda: 'Mazda', seat: 'Seat', kia: 'Kia', suzuki: 'Suzuki',
};
