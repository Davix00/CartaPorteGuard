/**
 * Diccionario experto de refacciones de autotransporte (camión, remolque), EPP,
 * combustibles y lubricantes.
 *
 * Fuente versionada: `npm run data` valida que todas las claves existan en
 * c_ClaveProdServCP y escribe `apps/web/public/data/diccionario.json`.
 *
 * Formato de cada entrada:
 * - `k`: frases (raíces separadas por espacio) que identifican la pieza.
 * - `r`: reglas `[regex sobre el texto normalizado, clave]` según el contexto.
 * - `d`: claves por defecto, en orden de preferencia.
 * - `x`: claves excluidas (otra cosa con el mismo nombre).
 * - `n`: regex que anula la entrada (p. ej. "taza de bambú" no es taza de balero).
 * - `eq`: sin regla que precise el tipo, las claves por defecto valen igual (p. ej. "FILTRO" a secas).
 * - `v`: solo cuenta si el texto habla de un camión o sus partes (vehiculo.ts): "corbata", "trompeta".
 * - `dudosa`: el catálogo no tiene clave propia y `d` es la más cercana: porcentaje bajo.
 *
 * El orden de las entradas y de sus propiedades importa: las entradas del
 * clasificador original conservan su orden; las nuevas van al final.
 */
import type { EntradaDiccionario } from '../types.ts';

/**
 * Palabras que pueden ir antes de un combustible sin cambiar qué es el
 * artículo: envase, cantidad o compra ("TAMBOR DE 200 L DE DIESEL", "PIPA DE
 * GAS LP"). Los números y las palabras de 1 a 3 letras (de, en, l, lt, kg…)
 * siempre se permiten.
 */
const ANTES_DEL_COMBUSTIBLE = [
  'tambor(?:es)?', 'tambos?', 'pipas?', 'cubetas?', 'garrafas?', 'garraf(?:on|ones)', 'bidon(?:es)?', 'porron(?:es)?',
  'cilindros?', 'barril(?:es)?', 'contenedor(?:es)?', 'envases?', 'totes?', 'litros?', 'galon(?:es)?',
  'carga', 'recarga', 'suministro', 'compra', 'venta', 'consumo', 'combustible', 'para', 'tipo',
].join('|');

/**
 * Regex `n` de los combustibles: anula la entrada si antes del combustible hay
 * otra palabra, porque entonces el artículo es una refacción o un equipo
 * ("MOTOR DIESEL", "REGULADOR PARA GAS LP", "MEDIDOR DE GASOLINA"). Avanza un
 * carácter o una palabra completa a la vez, sin cuantificadores anidados.
 */
const soloAlInicio = (combustible: string): string =>
  `^(?!(?:[^a-z]|[a-z]{1,3}(?![a-z])|(?:${ANTES_DEL_COMBUSTIBLE})(?![a-z]))*(?:${combustible}))`;

/** Marcas, modelos y palabras que dicen que la pieza es de un vehículo de carga. */
const CAMION =
  'kenworth|freightliner|international|navistar|peterbilt|cascadia|prostar|durastar|columbia|century|sterling|volvo|mack|hino|isuzu|scania|dina|cummins|detroit|caterpillar|camion(?:es|eta)?|tracto\\w*|trailers?|remolques?|semirremolques?|torton|rabon|cabina|automotriz|t ?[68][068]0|w900';
/** Regex `n` de una palabra que fuera de un camión es otra cosa («COFRE», «ESTRIBO»). */
const soloCamion = `^(?!.*\\b(?:${CAMION})\\b)`;

export const DICCIONARIO: EntradaDiccionario[] = [
  { k: ['amortiguador'], d: ['25172003', '25172011', '25172000'] },
  { k: ['abrazadera'], r: [['escape|tubo|manguera', '31162906'], ['tornillo', '31162903']], d: ['31162414', '31162906'] },
  { k: ['gavilan', 'ajustador', 'matraca'], n: 'matraca.*(?:banda|carga|amarre|fleje|lona|mando|dado|truper|urrea|stanley|craftsman|proto\\b|juguete|fiesta)', r: [['kit|reparacion', '25171718']], d: ['25171700', '25171718'] },
  // 4515, 4707…: número de la zapata de tambor para la que es la balata.
  { k: ['balata', 'empastado'], r: [['\\b(?:4311|45(?:1[45]|24|5[0-2]|9[1-3])|46(?:05|44|5[67]|70|9[23])|47(?:0[2-9]|1\\d|2\\d))(?:q|qp|e)?\\b', '25171712'], ['zapata|tambor|remolque|eje', '25171707']], d: ['25171708', '25171712', '25171707'] },
  { k: ['zapata'], n: 'ciment|concreto|tuberia|columna|muro', r: [['patin', '25181716']], d: ['25171712', '25171707'] },
  { k: ['bisagra'], n: `^(?!.*\\b(?:${CAMION}|cofre|cajuela)\\b)`, d: ['25174807', '31162403'] },
  { k: ['bolsa aire', 'fuelle', 'resorte aire'], d: ['25172002', '25172000'], x: ['25172101', '25172117', '25172118', '25172119', '25172120', '25172121', '25172122', '25172123', '25172124', '25172125', '25172109'] },
  { k: ['buje', 'granada'], d: ['25173809', '25172009', '31171605'] },
  { k: ['cabrestante'], d: ['24101651', '24101608'] },
  { k: ['winche', 'malacate'], d: ['24101608', '24101651'] },
  { k: ['camara'], n: 'fotogra|video|digital|\\bweb|vigilancia|cctv|infrarroj|termografic|frigorific|refrigeracion', r: [['suspension|cabina|1r1|bolsa', '25172002'], ['llanta|neumatic|rin', '25172500'], ['\\bcamaras? (?:de |para )?aire\\b(?!.*(?:freno|resorte|\\btipo\\b))', '25172500']], d: ['25171700', '25171718'] },
  { k: ['silenciador', 'mofle'], d: ['25173702', '25173700', '25173704'] },
  { k: ['codo', 'escape'], m: true, r: [['\\bcodos?\\b(?!.*(?:escape|mofle|silenciador)).*(?:pvc|cpvc|tuber|galvaniz|cobre|drenaje|rosca|\\bnpt|laton|bronce|conexion|manguera|union|macho|hembra|\\b[1-9]\\d?/(?:2|4|8|16|32)\\b)', '40172800'], ['\\bcodos?\\b.*(?:filtro|admision|turbo|radiador|silicon)', '26101741']], d: ['25173704', '25173702', '25173700'] },
  { k: ['compresor'], r: [['pwr|a/c|a c\\b|aire acondicionado|clima|refrigerante|sanden|denso|seltec|valeo|r134|r-134', '25172709'], ['tu-flo|tuflo|bendix|wabco|haldex|freno|bf-|ba-921|dd13|frenado', '40151601'], ['kit|reparacion|parte', '40151802']], d: ['40151601', '25172709', '40151600'] },
  { k: ['cruceta'], d: ['25173810', '25173807'] },
  { k: ['diafragma'], r: [['freno', '25171700']], d: ['25171718', '40141737'] },
  { k: ['espejo'], d: ['25172604'] },
  { k: ['abs', 'antibloqueo'], r: [['sensor', '41111921']], d: ['25171723', '25171724'] },
  { k: ['boster', 'booster', 'rotochamber', 'roto chamber', 'spring brake'], d: ['25171700', '25171718'] },
  { k: ['filtro'], r: [['aceite|lubric', '40161504'], ['combustible|diesel|gasolina|separador', '40161513'], ['hidraul', '40161515'], ['cabina', '40161530'], ['aire', '40161505']], d: ['40161500', '40161505', '40161504', '40161513', '40161515'], eq: true },
  { k: ['gobernador'], d: ['25171700', '40141654'] },
  { k: ['hubodometro', 'odometro'], d: ['41111901', '25174414'] },
  { k: ['palanca direccional', 'switch direccional'], d: ['25174417'] },
  { k: ['interruptor', 'switch'], d: ['25174417', '39122200'] },
  { k: ['junta', 'empaque'], r: [['cardan|universal', '25173810']], d: ['31181700'] },
  { k: ['lampara', 'plafon', 'faro', 'calavera', 'luz', 'foco'], r: [['calavera|trasera|stop', '25172908'], ['faro|delantera', '25172907'], ['^(?!.*\\b(?:12|24) ?v).*(?:\\b\\d+ ?w(?:atts?)?\\b|\\be27\\b|ahorrador|fluorescente|hogar)', '39101600']], d: ['25172900', '39101600'] },
  { k: ['lodera', 'loderas', 'faldon'], d: ['25172609'] },
  { k: ['manguera'], r: [['freno', '25171716'], ['agua|radiador|refrigerante', '40142008'], ['aire|charter|neumat|inflad|\\bmtis\\b', '40142002'], ['aceite', '40142006'], ['hidraul', '40142000']], d: ['40142000', '40142002'] },
  { k: ['maza'], d: ['25171900', '25173804'] },
  { k: ['porta llanta', 'portallanta'], d: ['25171900', '31163200'] },
  { k: ['quinta rueda'], d: ['25181708'] },
  { k: ['reten', 'sello'], n: '\\bsellos? (?:de goma|postal|fechador|de seguridad)', d: ['31411705', '31411900', '31163209'] },
  { k: ['rondana', 'arandela'], d: ['31161800', '31161807'] },
  { k: ['balero', 'rodamiento', 'taza'], n: 'bambu|ceramica|cafe|vidrio|termic|peltre|porcelana|melamina| ml|oz', r: [['conic|taza', '31171516'], ['rueda', '31171503']], d: ['31171500', '31171516'] },
  { k: ['soporte motor'], d: ['26101704'] },
  { k: ['soporte'], r: [['balero|cojinete|chumacera|cardan|flecha', '31171511'], ['escape|mofle', '25173700'], ['espejo', '25172604'], ['cabina|suspension|muelle|tirante', '25172000']], d: ['25172000', '25171900'] },
  { k: ['suspension', 'susp'], d: ['25172002', '25172000'] },
  { k: ['cincho', 'cintillo'], d: ['31152102'] },
  // Con litros o con un combustible es un envase ("TAMBOR DE 200 L DE DIESEL"), no un tambor de freno.
  { k: ['tambor', 'tamb'], n: '\\b\\d+\\s*(?:l|lt|lts|litros?|gal|galon|galones)\\b|\\blitros?\\b|aceite|diesel|gasolina|turbosina|combustible|lubricante|anticongelante|grasa|aditivo', d: ['25171714', '25171707'] },
  { k: ['tanque'], r: [['expansion|anticongelante|refrigerante', '24111807'], ['combustible|diesel|gasolina', '25172406'], ['aire', '24111802']], d: ['24111800'] },
  { k: ['tapa'], r: [['\\brin(?:es)?\\b', '25171906'], ['eje|maza|balero|rodamiento', '31171524'], ['radiador', '25174003']], d: ['31171524'] },
  // Un tapón de botella o de tina no es de ningún sistema del vehículo.
  { k: ['tapon'], n: 'botella|garraf|frasco|envase|corcho|lavabo|fregadero|tarja|\\btina\\b|coladera', m: true, r: [['radiador|anticongelante|refrigerante', '25174003'], ['mono ?blo', '26101763'], ['diesel|combustible|tanque|gasolina|aceite|carter', '25172408'], ['pvc', '40173508'], ['rosca|\\bnpt|tuber|\\btubos?\\b|galvaniz|laton|bronce|cobre|macho|hembra|conexion|hidraulic|\\b[1-9]\\d?/(?:2|4|8|16)\\b', '40173500']], d: ['25172408'] },
  { k: ['tuerca'], r: [['eje|balero|rodamiento|maza|stemco|spindle|husillo', '31161702']], d: ['31161700', '31161727'] },
  // «Bloqueadores de ruedas» es solo el birlo de seguridad; el birlo a secas es un perno (decisión del dueño).
  { k: ['birlo'], n: 'seguridad|candado|antirrobo', d: ['31161600'], x: ['25172114'] },
  { k: ['birlo'], d: ['25172114', '31161600'] },
  { k: ['perno'], d: ['31161600', '31161611'] },
  { k: ['valvula'], r: [['\\bvalvulas? (?:de )?(?:check|retencion)\\b(?!.*(?:freno|aire|tanque|wabco|bendix|haldex))', '40141643'], ['admision|punteria|balancin|culata', '26101743'], ['llanta|\\brin(?:es)?\\b|\\b(?:de|del|para|p) (?:el |los )?neumaticos?\\b', '25171905'], ['^(?!.*(?:freno|bendix|wabco|haldex|sealco|tracto|remolque|camion|kenworth|freightliner|international)).*\\bvalvulas? (?!de |del |para |p )(?:[a-z]+ )?neumatic', '40141603'], ['nivel', '25172002'], ['freno|relevo|relay|rele|descarga|protec|presion|aire|control|pedal|liberacion|purga|bendix|wabco|haldex|sealco|abs|modulad|tracto|remolque|escape|qr|tp|sr|r12|r14|e6|pp|doble check|check|tug|tow|parqueo|estacion', '25171700'], ['seguridad', '40141604']], d: ['40141600', '40141651', '25171700'] },
  { k: ['muelle', 'hoja muelle'], d: ['25172002', '31161902'] },
  { k: ['radiador'], d: ['25174002'] },
  { k: ['bomba'], r: [['agua', '40151510'], ['aceite', '40151524'], ['combustible|diesel|gasolina|inyeccion', '40151532'], ['direccion', '25174204'], ['hidraul', '40151533']], d: ['40151500'] },
  { k: ['alternador'], d: ['26101302'] },
  { k: ['marcha', 'motor arranque'], d: ['25173902', '26101301'] },
  { k: ['banda', 'correa'], n: 'elastic|transportadora|de lija|mascota|perro|reloj', r: [['freno', '25171725']], d: ['26111801', '26101721'] },
  { k: ['termostato'], d: ['41112209'] },
  { k: ['clutch', 'embrague'], r: [['kit', '26112004'], ['disco|plato', '26112003']], d: ['26111901', '26112000'] },
  // La medida dice de qué es: «205/55 R16» es de auto; «11R22.5» y «R17.5», de camión.
  { k: ['llanta', 'neumatico'], n: '^(?!.*\\bmoto(?:s|cicleta|neta)?\\b)', d: ['25172512'] },
  { k: ['llanta', 'neumatico'], n: 'agricol|industrial|montacarga|tractor|^(?!.*(?:\\bautos?\\b|automovil|sedan|camioneta|pick ?up|\\bsuv\\b|\\br ?1[2-8]\\b(?!\\.5)))', d: ['25172504', '25172502'] },
  { k: ['llanta', 'neumatico'], n: 'desecho|desperdici|triturad', d: ['25172503', '25172509'] },
  { k: ['rin'], d: ['25171903'] },
  { k: ['eje'], r: [['^tapa|tapa (de |para )?eje', '31171524']], d: ['25173802', '25173800'] },
  { k: ['inyector'], d: ['26101740'] },
  { k: ['turbo', 'turbocargador'], n: '\\bturbo diesel(?!.*(?:motor|cummins|holset|garrett|borg|detroit|isx|\\d))', d: ['26101720'] },
  { k: ['cable bujia'], d: ['26121852', '26101757'] },
  { k: ['mordaza freno', 'mordaza balata'], d: ['25171708', '25171706'] },
  { k: ['bujia'], d: ['26101732'] },
  { k: ['claxon', 'corneta', 'pito'], d: ['25172110'] },
  { k: ['pluma limpiaparabrisa', 'limpiaparabrisa'], d: ['25171505', '25171507'] },
  { k: ['bateria', 'acumulador'], r: [['acumulador.*hidraul', '27121802'], ['acumulador.*neumat', '27131509']], d: ['26111703', '26111707'] },
  { k: ['anticongelante'], d: ['15121807'] },
  { k: ['grasa'], n: 'vegetal|animal|cerdo|comestible|butirica', d: ['15121902'] },
  { k: ['aceite'], n: 'esencial|corporal|\\bbebe\\b|masaje|bronceador|aromaterapia|higado', r: [['hidr[au]', '15121504'], ['compresor|compresora', '15121500'], ['transmision|\\batf\\b', '15121508'], ['diferencial|engrane|engranaje|\\b(?:75|80|85)w', '15121503'], ['^(?!.*compresor).*(?:motor|multigrado|monogrado|\\b(?:0|5|10|15|20|25)w)', '15121501']], d: ['15121500', '15121520'] },
  { k: ['liquido freno', 'aceite freno'], d: ['15121509'] },
  { k: ['pintura'], n: 'facial|dactilar|\\blabios\\b|cabello', r: [['aerosol|spray', '31211507'], ['antioxid|anticorros', '31211518'], ['esmalte', '31211501'], ['acrilic', '31211508'], ['latex', '31211506'], ['vinil|base agua', '31211502'], ['aceite|oleo', '31211505'], ['aluminio', '31211519']], d: ['31211500'] },
  { k: ['silicon', 'silicona', 'sellador', 'sellante'], r: [['rosca', '31201612']], d: ['31133710', '31201600'] },
  { k: ['desengrasante'], d: ['47131821'] },
  { k: ['thinner', 'diluyente'], d: ['31211803'] },
  { k: ['separador manguera'], d: ['31162906'] },
  { k: ['terminal'], n: 'punto de venta|\\bpos\\b|\\btpv\\b|comput', r: [['bateria|acumulador', '39121454'], ['cable|electric|ojillo|zapata electr', '39121405']], d: ['25174204', '25174207'] },
  { k: ['loctite', 'forma junta', 'formador junta'], d: ['31201600', '31201612'] },
  { k: ['shelac', 'shellac', 'barniz', 'laca'], d: ['31211707', '31211705'] },
  { k: ['libreta', 'cuaderno', 'block'], n: '^(?!.*(?:libreta|cuaderno)).*\\bblocks?\\b(?!.*(?:nota|hoja|papel|raya|cuadric|profesional|esquela|carta|dibujo|recado|marquilla|taquigraf|remision|factura))', d: ['14111514'] },
  { k: ['nota adhesiva', 'post it'], d: ['14111530'] },
  { k: ['papel'], n: 'aluminio|lija|tapiz', r: [['bond|fotocopia|impresora', '14111507'], ['kraft', '60121124'], ['estraza', '14121600']], d: ['14111500'] },
  // --- Seguridad industrial / EPP ---
  { k: ['linea vida', 'salvavida'], r: [['autoretract|autorretract|retractil|auto retract', '46182305']], d: ['46182302', '46182305', '46182314'] },
  { k: ['acollador'], r: [['autoretract|autorretract|retractil', '46182305']], d: ['46182302'] },
  { k: ['eslinga'], r: [['vida|caida|seguridad|amortiguador', '46182302']], d: ['46182314', '46182302'] },
  { k: ['arnes'], r: [['cableado|electric|cable|\\bluz|luces|faro|sensor|\\babs\\b|remolque|trailer|motor', '26101779']], d: ['46182306', '46182307'] },
  { k: ['anclaje', 'punto anclaje'], d: ['46182304'] },
  { k: ['casco'], r: [['soldar|soldadura|soldador', '46181711'], ['moto', '46181705']], d: ['46181704', '46181701'] },
  { k: ['guante'], r: [['soldar|soldadura|soldador|carnaza', '46181540'], ['anticorte|corte', '46181536'], ['nitrilo|quimic|solvente', '46181541'], ['dielectric|aislant|electric', '46181537'], ['termic|calor', '46181538']], d: ['46181504'] },
  { k: ['lente seguridad', 'lente protector', 'lente sol', 'gafa', 'goggle', 'anteojo', 'monogoggle'], r: [['\\bsol\\b|polariz', '42142905'], ['natacion|nadar|buceo', '49141606'], ['graduad|para leer|lectura', '42142901']], d: ['46181802', '46181804'] },
  { k: ['careta'], r: [['soldar|soldadura|soldador|electronica', '46181703']], d: ['46181702'] },
  { k: ['tapon auditivo', 'tapon oido', 'orejera', 'protector auditivo', 'tapaoido'], r: [['orejera|tapaoido|diadema', '46181902']], d: ['46181901', '46181902'] },
  { k: ['respirador', 'mascarilla', 'cubreboca', 'mascara gas'], n: ' ml|gr\\b|colageno|facial|hidrat|arcilla|crema|tela|algodon|nino', r: [['tricapa|3 capas|quirurg|termosellado|plisad', '42131606'], ['cartucho|filtro', '46182005']], d: ['46182002', '46182001'] },
  { k: ['cartucho respirador', 'filtro respirador'], d: ['46182005'] },
  { k: ['chaleco'], n: 'acolchad|vestir|tejid|mezclilla|\\bpiel\\b|pluma|capiton|casual|gamuza|polar', r: [['salvavida', '46161604']], d: ['46181507'] },
  // En el trabajo se usa cualquiera de las dos: el texto no dice si tiene casquillo.
  { k: ['bota trabajo'], n: 'seguridad|casquillo|dielectric|hule|pvc', d: ['46181604', '53111500'], eq: true },
  { k: ['bota'], n: '^(?!.*(?:seguridad|casquillo|dielectric|industrial|trabajo)).*(?:vaquer|charr|vestir|tacon|\\bpiel|gamuza|mujer|dama|hombre|caballero|\\bnin[ao])', d: ['46181604', '46181611'] },
  { k: ['zapato seguridad', 'calzado'], d: ['46181605', '46181604'] },
  { k: ['faja'], n: 'papel|carton|kraft|termoencog|reductora|colombiana', d: ['46182201'] },
  { k: ['overol'], d: ['46181503'] },
  { k: ['impermeable', 'capa lluvia'], d: ['46181543', '46181546'] },
  { k: ['mandil', 'delantal'], r: [['soldar|soldadura|carnaza', '46181548']], d: ['46181533'] },
  { k: ['polaina', 'manga'], r: [['soldar|soldadura|carnaza', '46181516']], d: ['46181520'] },
  { k: ['cono'], n: 'helado|nieve|papel|altavoz|bocina|hilo', d: ['46161508'] },
  { k: ['trafitambo', 'tambo trafico'], d: ['46161518'] },
  { k: ['cinta precaucion', 'cinta peligro', 'cinta delimit'], d: ['46161507'] },
  { k: ['extintor', 'extinguidor'], d: ['46191601'] },
  { k: ['candado'], d: ['46171501'] },
  { k: ['herraje zapata', 'herraje freno', 'reparacion freno'], d: ['25171718'] },
  { k: ['gomita'], n: 'dulce|sabor|azucar|osito|fruta|enchilad|espuma|natural', d: ['25174900', '25174901', '31401501'] },
  { k: ['hule'], n: 'dulce|sabor|azucar|osito|fruta|enchilad|espuma|natural', d: ['25174900', '25174901'] },
  { k: ['rodillo'], r: [['pintura|pintar|pintor|felpa', '31211906'], ['zapata|freno|leva', '25171700']], d: ['25171700'] },
  { k: ['sensor'], r: [['velocidad|abs', '41111921'], ['presion', '41111927'], ['oxigeno', '41111924']], d: ['41111900'] },
  // --- Combustibles, lubricantes y fluidos ---
  // Un combustible solo cuenta si va al inicio o tras su envase (ver soloAlInicio): "FILTRO DE DIESEL" sigue siendo filtro.
  { k: ['diesel', 'gasoleo'], n: `${soloAlInicio('diesel|gasoleo')}|exhaust|urea|adblue|\\barla\\b|\\bdef\\b`, r: [['marin|maritim', '15101509'], ['fuera de carretera|off.?road', '15101513']], d: ['15101505', '15101513'] },
  { k: ['gasolina'], n: soloAlInicio('gasolina'), r: [['premium|\\b9[1-9]\\b', '15101515'], ['magna|regular|\\b8[0-9]\\b', '15101514']], d: ['15101514', '15101515'] },
  // "GAS" a secas solo con L.P./licuado: en "GAS L.P." la L y la P se descartan (una letra) y solo queda «gas». "GAS NATURAL LICUADO" es otra clave.
  { k: ['gas lp', 'gas licuado', 'glp', 'gas'], n: `${soloAlInicio('gas|glp')}|natural|\\bgnl\\b|^(?!.*(?:\\bl\\.?\\s*p\\b|licuad|\\bglp\\b))`, d: ['15111510', '15111501', '15111505'] },
  { k: ['propano'], n: soloAlInicio('propano'), d: ['15111501', '15111510'] },
  { k: ['butano'], n: soloAlInicio('butano'), d: ['15111505', '15111510'] },
  { k: ['turbosina', 'combustible aviacion', 'combustible avion'], n: soloAlInicio('turbosina|combustible'), d: ['15101504'] },
  { k: ['jet'], n: `${soloAlInicio('jet')}|^(?!.*\\bjet\\W*(?:a\\W?1|fuel)\\b)`, d: ['15101504'] },
  { k: ['keroseno', 'queroseno', 'kerosene', 'kerosina', 'querosina', 'petroleo diafano'], n: soloAlInicio('kero|quero|petroleo'), d: ['15101502'] },
  { k: ['combustoleo'], n: soloAlInicio('combustoleo'), d: ['15101702', '15101700'] },
  { k: ['aditivo'], n: '^(?!.*(?:diesel|gasolina|combustible|carburante|octan|cetan))', d: ['15111700'] },
  { k: ['lubricante'], r: [['grafito', '15121513'], ['spray|aerosol', '15121514'], ['hidr[au]', '15121504'], ['motor|\\b(?:0|5|10|15|20|25)w', '15121501']], d: ['15121520', '15121500'] },
  // Aceite comestible: no es lubricante (gana a "aceite" por ser una frase más larga).
  { k: ['aceite cocina', 'aceite comestible', 'aceite vegetal', 'aceite oliva', 'aceite girasol', 'aceite canola', 'aceite maiz', 'aceite soya', 'aceite coco', 'aceite ajonjoli', 'aceite cartamo', 'aceite aguacate', 'aceite palma'], n: 'hidr[au]|motor|lubric', d: ['50151513', '50151500'] },
  // --- Tractocamión y remolque: nombres de mostrador y de taller ---
  // Transmisión y ejes
  { k: ['flecha cardan', 'cardan'], r: [['cruceta|crucero|yugo|junta', '25173810'], ['soporte|balero|chumacera', '31171511']], d: ['25173807', '25173818'] },
  { k: ['crucero cardan', 'crucero flecha', 'crucero transmision', 'crucero diferencial', 'yugo cardan', 'yugo flecha', 'yugo diferencial', 'yugo transmision', 'junta universal'], d: ['25173810', '25173807'] },
  { k: ['crucero', 'yugo'], n: '^(?!.*(?:spicer|meritor|neapco|dana|\\b1[3-8][1-9]0\\b|rpl))|buey|yunta', d: ['25173810', '25173807'] },
  { k: ['caja cambio', 'caja velocidad', 'transmision'], n: 'tv\\b|television|senal|datos|radio|video|sprocket|torre', r: [['automat|allison|ultra ?shift|auto ?shift|i-?shift|m-?drive', '25173813']], d: ['25173812', '25173813'] },
  { k: ['diferencial', 'corona pinon', 'pinon corona'], n: 'cadena|presion|polipasto|probador|interruptor|electric', d: ['25173805', '25173800'] },
  { k: ['flecha', 'semiflecha', 'media flecha', 'palier'], n: 'tiro|arco|adhesiv|senal|dardo|vinil|letrero|led\\b|caza|deportiv', r: [['leva|s[- ]?cam|freno', '25171700']], d: ['25173801', '25173811', '25173800'] },
  { k: ['toma fuerza', 'pto'], d: ['26111508'] },
  { k: ['sincronizador', 'horquilla cambio', 'engrane transmision'], d: ['26111800', '25173800'] },
  { k: ['palanca cambio', 'palanca velocidad'], d: ['26111548', '25173800'] },
  { k: ['perilla cambio', 'perilla velocidad', 'perilla palanca', 'perilla caja'], d: ['26111548', '31181801'] },
  // Quinta rueda y patines
  { k: ['ventana quinta', 'mordaza quinta', 'plato quinta', 'base quinta', 'seguro quinta', 'quijada quinta', 'corredera quinta', 'reparacion quinta', 'quinta'], n: '^(?!.*(?:rueda|holland|jost|fontaine|sk[- ]?\\d|corrediza|plato))', d: ['25181708'] },
  // El de la quinta rueda va en el remolque y mide 2 o 3 1/2 pulgadas (SAE J700); el de dirección, en el eje delantero.
  { k: ['perno rey', 'king pin', 'kingpin'], m: true, r: [['^(?!.*(?:direccion|delanter|\\bmangos?\\b|munon|\\bbujes?\\b)).*(?:remolque|trailer|quinta|\\bcaja|plataforma|\\bsae\\b|j ?700|\\b(?:jost|holland|fontaine)\\b|(?<![\\d./])(?:2(?:\\.0+)?|3[ -]1/2|3\\.50?) ?(?:pulg|plg|in\\b|"|\'\'))', '25181708']], d: ['25173804', '25174200'] },
  // «BARRIL 3/8»: con medida de rosca es la parte recta de una conexión, no un barril para líquidos.
  { k: ['barril'], n: '^(?!.*\\bbarril(?:es)?\\b.*\\b[1-9]\\d?/(?:2|4|8|16)\\b)|cerveza|vino|roble|madera|petroleo|crudo|aceite|litros?', m: true, dudosa: true, d: ['40183100', '40174900'] },
  { k: ['barril conexion', 'conexion barril', 'barril manguera', 'union barril'], dudosa: true, d: ['40183100', '40174900'] },
  // El catálogo no tiene patas de remolque: «Chasís tráiler» es la más cercana.
  { k: ['patin remolque', 'patin trailer', 'patin semirremolque', 'manivela patin', 'zapata patin', 'pata patin', 'patin mecanico', 'patin'], n: 'hielo|linea|hockey|artistic|nin[oa]|hidraul|tarima|pallet|diablo|scooter|electrico|^(?!.*(?:remolque|trailer|caja|plataforma|holland|jost|binkley|\\btons?\\b|lbs?\\b|velocidad|\\bvel\\b))', d: ['25181716', '25174801'], dudosa: true },
  // Frenos
  { k: ['camara freno', 'rotocamara', 'roto camara'], d: ['25171700', '26112101'] },
  { k: ['leva freno', 'flecha leva', 'arbol leva freno'], d: ['25171700', '25171718'] },
  { k: ['secador aire', 'cartucho secador', 'filtro secador', 'secador'], n: '^(?!.*(?:bendix|wabco|haldex|meritor|\\bad[- ]?(?:\\d|ip|is|sp)|freno|camion|trailer|tracto|1200|system saver))|manos|cabello|pelo|ropa', d: ['25171700', '26112101'] },
  // Las dos líneas de aire del remolque: la roja es «emergencia» y la azul, «servicio».
  { k: ['manita aire', 'mano aire', 'manita gladhand', 'gladhand', 'glad hand', 'manita acople', 'manita'], n: '^(?!.*(?:aire|glad|freno|trailer|remolque|acopl|emergencia|servicio))|acondicionado|juguete|bebe', d: ['27131613', '25171700'] },
  { k: ['rol freno', 'rol zapata', 'role freno', 'role zapata', 'resorte zapata', 'resorte retorno', 'resorte freno', 'perno zapata', 'ancla zapata', 'seguro zapata'], n: 'puerta|ventana', d: ['25171718', '25171700'] },
  { k: ['cubrepolvo tambor', 'cubrepolvo freno', 'cubre polvo', 'cubrepolvo'], d: ['25171700', '25171718'] },
  // Suspensión y dirección
  { k: ['columpio muelle', 'percha muelle', 'columpio', 'percha', 'barra tensora', 'barra tension', 'barra tirante', 'barra v', 'tirante suspension', 'tirante'], n: `^(?!.*(?:muelle|suspension|hendrickson|reyco|hutchens|neway|torque|torsion|tensor|remolque|trailer|${CAMION}))|ropa|blusa|vestido|jardin|infantil|sosten`, d: ['25172000', '25172002'] },
  { k: ['barra estabilizador', 'barra estabilizadora'], d: ['25172010', '25172000'] },
  { k: ['barra direccion', 'varilla direccion', 'barra acoplamiento'], d: ['25174207', '25174200'] },
  { k: ['caja direccion', 'cremallera direccion', 'sin fin direccion'], d: ['25174204', '25174217', '25174200'] },
  { k: ['mango direccion', 'munon direccion', 'mango eje', 'munon eje'], d: ['25173804', '25174200'] },
  { k: ['deposito direccion', 'deposito licuadora', 'licuadora direccion'], d: ['25174204', '25174200'] },
  { k: ['columna direccion'], d: ['25174212', '25174200'] },
  // Clutch
  { k: ['collarin'], n: '^(?!.*(?:clutch|embrague|empuje|transmision|eaton|fuller|spicer|sachs|luk))', d: ['26112000', '31171507'] },
  { k: ['freno clutch', 'freno embrague'], d: ['26111913', '26112000'] },
  { k: ['horquilla clutch', 'horquilla embrague'], d: ['26112000'] },
  { k: ['chicote clutch', 'cable clutch', 'chicote embrague', 'cable embrague'], d: ['25173815', '26112000'] },
  // Motor
  { k: ['metal biela', 'metal bancada', 'metal centro', 'metal motor', 'concha biela', 'concha bancada'], r: [['biela', '31171508']], d: ['31171600', '31171508'] },
  { k: ['carter'], n: 'bebe|pijama|ropa|mameluco|pantalon|playera|camiseta|conjunto', d: ['26101735'] },
  { k: ['multiple escape', 'multiple admision', 'multiple'], n: '^(?!.*(?:escape|admision))', r: [['escape', '25173703'], ['admision', '26101738']], d: ['26101700'] },
  { k: ['camisa motor', 'camisa cilindro', 'camisa piston'], d: ['26101764'] },
  { k: ['anillo piston', 'anillo motor'], d: ['26101727'] },
  { k: ['cabeza motor', 'cabeza cilindro', 'culata'], d: ['26101713'] },
  { k: ['volante motor', 'volante inercia', 'cremallera volante'], d: ['26101748'] },
  { k: ['media reparacion', 'reparacion motor'], d: ['26101513', '26101412'] },
  { k: ['arbol leva'], d: ['26101903', '26101709'] },
  { k: ['balancin'], n: 'infantil|jardin|juego|bebe|mecedora|parque|silla', d: ['26101731', '26101730'] },
  { k: ['computador'], n: '^(?!.*(?:\\becm\\b|\\becu\\b|cummins|detroit|kenworth|freightliner|caterpillar|inyeccion))|viaje|escritorio|lap', d: ['26101771', '26101751'] },
  { k: ['modulo ecm', 'ecm'], d: ['26101771', '26101751'] },
  { k: ['freno motor'], d: ['26101403', '26101700'] },
  { k: ['tensor banda', 'tensor correa'], d: ['26111805'] },
  // Enfriamiento y escape
  { k: ['posenfriador', 'postenfriador', 'intercooler', 'aftercooler', 'enfriador carga', 'enfriador aire'], n: 'evaporativ|habitacion|cuarto|oficina|portatil', d: ['25174000', '25174002'] },
  { k: ['deposito anticongelante', 'deposito refrigerante', 'deposito radiador', 'deposito recuperador', 'recuperador anticongelante'], d: ['25174000', '24111807'] },
  { k: ['fan clutch', 'aspa ventilador', 'aspa radiador', 'aspa motor'], d: ['25174001', '25174000'] },
  { k: ['filtro dpf', 'filtro particula', 'dpf', 'doc catalizador', 'catalizador'], n: 'quimic|resina|poliester|pintura|endurecedor', d: ['25173701', '25173700'] },
  { k: ['condensador', 'evaporador', 'soplador', 'motor soplador', 'turbina clima'], n: soloCamion, d: ['25172709', '25172700'] },
  // Carrocería y cabina
  { k: ['cofre', 'capo'], n: `${soloCamion}|tesoro|joya|madera|seguridad`, d: ['25172606', '25172600'] },
  { k: ['guardafango', 'guardalodo', 'salpicadera', 'guarda fango', 'guarda lodo', 'guardabarro'], d: ['25172602', '25172600'] },
  { k: ['parrilla'], n: `${soloCamion}|asador|carbon|gas\\b|electric|cocina`, d: ['25172605', '25172600'] },
  { k: ['estribo'], n: `${soloCamion}|caballo|montar|charr|silla|castillo|varilla|alambr`, d: ['25174809', '25172600'] },
  { k: ['defensa', 'facia', 'fascia'], n: 'personal|legal|gas pimienta', d: ['25172603', '25172600'] },
  { k: ['elevador vidrio', 'elevador cristal', 'elevador ventana'], d: ['25172304'] },
  { k: ['visera'], n: soloCamion, d: ['25174409', '25172600'] },
  { k: ['conector via', 'conector trailer', 'receptaculo via', 'conector remolque'], d: ['39121409', '31163103'] },
  // Sujeción de la carga
  { k: ['matraca banda', 'matraca carga', 'matraca amarre', 'matraca fleje', 'banda matraca', 'banda carga', 'banda amarre'], d: ['31162405', '31151906'] },
  { k: ['matraca mando', 'matraca dado', 'matraca truper', 'matraca urrea'], d: ['27111711'] },
  // Luces
  { k: ['torreta', 'estrobo', 'burbuja ambar'], n: '^(?!.*(?:led|ambar|luz|estrob|1[02]v|24v|magnet|patrulla))|torno|cortador', d: ['39111706', '25172900'] },
  // Vehículos completos
  { k: ['tractocamion', 'tracto camion', 'tracto'], n: '(?:para|de) (?:el )?tracto|digestiv|respirator|urinari|intestin', d: ['25102100', '25102106'] },
  { k: ['caja refrigerada', 'caja refrigerado', 'thermo king'], n: '^(?!.*(?:pies|\\bft\\b|remolque|trailer|thermo|carrier|utility|wabash|great dane))', d: ['25181719', '25181706'] },
  { k: ['caja seca'], r: [['refriger', '25181719']], d: ['25181714', '25181606'] },
  { k: ['plataforma'], n: '^(?!.*(?:\\b(?:40|42|45|48|53) ?(?:pies|ft)|redila|remolque|trailer|\\bejes\\b))|elevador|tijera|bascula', d: ['25181702', '25181714'] },
  // --- Refacciones cuyo nombre también es otra cosa (`v`: solo si el texto habla de un camión) ---
  // Ruedas
  { k: ['corbata'], n: '^(?!.*\\b(?:llantas?|rin|rines|camaras?|neumaticos?|ruedas?)\\b)', d: ['25172500'] },
  { k: ['cuna rueda', 'cuna llanta', 'calza rueda', 'calza llanta', 'calzo rueda', 'cuna', 'calza', 'calzo'], v: true, d: ['24101808'] },
  { k: ['polvera', 'tapon rin', 'tapon rueda', 'copa rin', 'copa rueda', 'estrella rin', 'estrella rueda', 'capuchon tuerca', 'capuchon birlo', 'cubre tuerca', 'cubretuerca'], v: true, d: ['25171900', '25171906'] },
  // El catálogo no tiene pesas para balancear ruedas: «Ruedas y acabados» es la familia.
  { k: ['contrapeso balanceo', 'contrapeso llanta', 'contrapeso rin', 'contrapeso rueda', 'pesa balanceo', 'pesa llanta', 'pesa rin', 'plomo balanceo', 'plomo llanta', 'plomo rin'], n: 'maquina|equipo|balanceadora', d: ['25171900', '25191701'], dudosa: true },
  // Clutch y transmisión
  { k: ['disco clutch', 'disco embrague', 'pasta clutch', 'plato clutch', 'plato embrague', 'plato presion', 'plato empuje'], n: 'pesa|gimnasio', v: true, r: [['presion|empuje', '26112001']], d: ['26112003', '26112000'] },
  { k: ['campana', 'carcasa clutch', 'carcasa embrague', 'concha clutch'], n: 'extractora|cocina|navid|timbre|iglesia|bronce', v: true, r: [['freno|tambor', '25171714']], d: ['26112000', '25173800'] },
  { k: ['bota palanca', 'pera palanca', 'bola palanca', 'pomo palanca', 'manija palanca', 'pera cambio', 'pera velocidad'], d: ['31181801', '26111548'] },
  { k: ['arana diferencial', 'arana'], n: 'candil|rin|rueda|jardin', v: true, d: ['26101784', '25173805'] },
  { k: ['corona'], n: 'cerveza|caguama|six|reina|dental|flor|diente', v: true, d: ['25173805', '25173800'] },
  // Quinta rueda: sus piezas van con ella y no con los frenos o la suspensión.
  { k: ['zapata quinta rueda', 'una quinta rueda', 'placa quinta rueda', 'palanca quinta rueda', 'jaladera quinta rueda', 'resorte quinta rueda', 'buje quinta rueda', 'leva quinta rueda', 'gancho quinta rueda', 'mesa quinta rueda'], v: true, d: ['25181708'] },
  { k: ['gancho arrastre', 'gancho remolque'], d: ['25174803', '25181708'] },
  // Frenos
  { k: ['disco freno', 'rotor freno'], n: 'frenos? (?:de )?disco', r: [['balata|pastilla', '25171708']], d: ['25171715', '25171705'] },
  { k: ['pastilla freno'], n: 'frenos? de disco', d: ['25171713', '25171708'] },
  { k: ['pastilla'], n: 'jabon|tableta|detergente|cloro|caldo', v: true, d: ['25171713', '25171708'] },
  // Suspensión
  { k: ['pulmon'], n: '\\bres\\b|cerdo|bovin|artificial|acero', v: true, r: [['freno|estacion|30/30|24/30', '25171700']], d: ['25172002', '25172000'] },
  { k: ['dona suspension', 'dona hule', 'dona tirante', 'dona muelle', 'dona'], n: 'azucar|chocolate|glasead|cabello', v: true, d: ['25172000', '25174900'] },
  { k: ['silla muelle', 'montura muelle', 'asiento muelle', 'zapata muelle', 'grillete muelle', 'caja muelle', 'silla suspension', 'solera muelle'], v: true, d: ['25172000', '25172002'] },
  { k: ['brazo pitman', 'brazo direccion', 'pitman'], v: true, d: ['25174216', '25174200'] },
  // Motor
  { k: ['enfriador aceite', 'radiador aceite', 'intercambiador aceite', 'enfriador egr', 'enfriador motor', 'enfriador'], n: 'evaporativ|botella|vino|\\bagua\\b|cerveza|industrial|transformador', v: true, d: ['25174000', '25174002'] },
  { k: ['enfriador aceite', 'radiador aceite', 'enfriador egr'], n: 'industrial|transformador|hidraulic', d: ['25174000', '25174002'] },
  { k: ['charola aceite', 'charola motor', 'charola carter', 'tina aceite', 'bandeja aceite'], n: 'vegetal|comestible|cocina|hornear', d: ['26101735'] },
  { k: ['tapa punteria', 'tapa balancin', 'tapa distribucion', 'tapa motor', 'cubierta punteria', 'cubierta motor'], d: ['26101715', '26101700'] },
  { k: ['cadena distribucion', 'cadena tiempo'], d: ['26101737'] },
  { k: ['mariposa aceleracion', 'mariposa acelerador', 'cuerpo aceleracion', 'mariposa escape', 'mariposa'], n: 'valvula|tuerca|broche|decora', v: true, r: [['escape|freno', '26101403']], d: ['26101750', '26101700'] },
  { k: ['manga turbo', 'manga admision', 'manga radiador', 'manga postenfriador', 'manga intercooler', 'manga enfriador'], r: [['radiador', '25174006']], d: ['26101741', '40142000'] },
  { k: ['flauta inyeccion', 'flauta inyector', 'flauta combustible', 'riel inyeccion', 'riel inyector', 'riel combustible', 'flauta'], v: true, d: ['25172405', '26101700'] },
  { k: ['pasador piston', 'perno piston'], d: ['26101781'] },
  { k: ['carbon marcha', 'carbon alternador', 'escobilla marcha', 'escobilla alternador'], d: ['26101404'] },
  { k: ['abanico radiador', 'abanico motor', 'abanico', 'aspa', 'clutch ventilador', 'embrague ventilador', 'ventilador clutch', 'polea ventilador'], n: 'techo|pared|pedestal|piso', v: true, r: [['^polea', '26101721']], d: ['25174001', '25174000'] },
  { k: ['botella secador', 'botella secadora', 'botella deshidratador', 'botella deshidratadora', 'filtro deshidratador'], d: ['25172709', '25172700'] },
  // Eléctrico
  { k: ['cable bateria', 'cable acumulador'], n: 'celular|laptop|usb', d: ['26121708', '26121800'] },
  { k: ['cable pasacorriente', 'cable pasa corriente', 'pasacorriente', 'pasa corriente'], d: ['39121441'] },
  { k: ['cable via', 'cable electrico', 'cable luz', 'cable espiral', 'extension via'], n: 'freno|clutch|embrague|aire', v: true, d: ['26121800', '26101779'] },
  { k: ['porta bateria', 'portabateria', 'caja porta bateria', 'caja portabateria', 'charola bateria', 'tapa bateria', 'tapa caja bateria'], n: 'celular|laptop|\\baaa?\\b|control', d: ['26111723', '26111720'] },
  // Cabina y carrocería
  { k: ['vidrio', 'cristal', 'ventanilla', 'medallon', 'aleta'], n: 'espejo|faro|\\blunas?\\b|limpia', v: true, r: [['parabrisa', '25172301']], d: ['25172303', '25172300'] },
  { k: ['luna espejo', 'vidrio espejo', 'cristal espejo', 'luna'], v: true, d: ['25172604'] },
  // El catálogo no tiene manijas de puerta de vehículo.
  { k: ['manija', 'jaladera'], v: true, d: ['25172200', '25172203'], dudosa: true },
  { k: ['alfombra', 'moqueta'], v: true, d: ['25174418', '25174400'] },
  { k: ['techo'], v: true, d: ['25174100', '25172600'] },
  { k: ['cuarto'], n: 'frio|limpio|maquina|litro|kilo', v: true, r: [['traser|stop', '25172908']], d: ['25172900', '25172908'] },
  { k: ['calefactor', 'calefaccion', 'calenton'], n: 'manguera', v: true, d: ['25172710', '25172704'] },
  { k: ['mascara'], n: 'sold|facial|\\bgas\\b|polvo', v: true, d: ['25172605', '25172600'] },
  { k: ['escudo', 'emblema'], v: true, d: ['25174413', '25174412'] },
  { k: ['respaldo'], v: true, d: ['25174602', '25174600'] },
  { k: ['cielo'], v: true, d: ['25174404', '25174400'] },
  { k: ['cabecera'], n: '\\bcama\\b|matrimonial|individual', v: true, d: ['25172108'] },
  { k: ['peldano', 'escalon'], v: true, d: ['25174809'] },
  { k: ['casquete', 'deflector', 'aleron', 'spoiler'], v: true, d: ['25174107', '25172600'] },
  { k: ['faldon lateral', 'faldon aerodinamico', 'falda lateral', 'falda'], n: 'mujer|dama|nina|escolar|mezclilla', v: true, d: ['25172607', '25172600'] },
  { k: ['caja herramienta', 'cajon herramienta', 'cofre herramienta'], v: true, d: ['25174808', '24112401'] },
  { k: ['cinturon seguridad', 'cinturon'], n: 'piel|cuero|vestir|caballero|dama', v: true, d: ['25172104'] },
  { k: ['bocina', 'estereo', 'autoestereo'], n: 'balero|maza|\\beje\\b|\\brueda\\b', v: true, r: [['aire|corneta|claxon|trompeta', '25172110']], d: ['25174410', '25174419'] },
  { k: ['trompeta'], n: 'musical|juguete|banda', v: true, d: ['25172110'] },
  { k: ['encendedor'], v: true, d: ['25174416', '25174408'] },
  { k: ['reloj presion', 'reloj temperatura', 'reloj aire', 'reloj aceite', 'reloj', 'manometro'], n: 'pulsera|pared|despertador|mano\\b', v: true, r: [['aceite', '25174415']], d: ['25174405', '25174406'] },
  { k: ['antena'], v: true, d: ['43221720', '43221706'] },
  { k: ['radio cb'], d: ['43191510'] },
  { k: ['cama'], n: '^(?!.*\\bcama baja\\b)|infantil|matrimonial|individual|madera', d: ['25181717'] },
  { k: ['maquina balanceo', 'balanceadora'], d: ['25191701'] },
  { k: ['tina volteo', 'caja volteo', 'gondola volteo'], d: ['25181605', '25181715'] },
];
