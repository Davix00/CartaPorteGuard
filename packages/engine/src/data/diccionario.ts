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

export const DICCIONARIO: EntradaDiccionario[] = [
  { k: ['amortiguador'], d: ['25172003', '25172011', '25172000'] },
  { k: ['abrazadera'], r: [['escape|tubo|manguera', '31162906'], ['tornillo', '31162903']], d: ['31162414', '31162906'] },
  { k: ['gavilan', 'ajustador', 'matraca'], r: [['kit|reparacion', '25171718']], d: ['25171700', '25171718'] },
  { k: ['balata', 'empastado'], r: [['zapata|tambor|remolque|eje', '25171707']], d: ['25171708', '25171712', '25171707'] },
  { k: ['zapata'], r: [['patin', '25181716']], d: ['25171712', '25171707'] },
  { k: ['bisagra'], d: ['25174807', '31162403'] },
  { k: ['bolsa aire', 'fuelle', 'resorte aire'], d: ['25172002', '25172000'], x: ['25172101', '25172117', '25172118', '25172119', '25172120', '25172121', '25172122', '25172123', '25172124', '25172125', '25172109'] },
  { k: ['buje', 'granada'], d: ['25173809', '25172009', '31171605'] },
  { k: ['cabrestante'], d: ['24101651', '24101608'] },
  { k: ['winche', 'malacate'], d: ['24101608', '24101651'] },
  { k: ['camara'], n: 'fotogra|video|digital|\\bweb|vigilancia|cctv|infrarroj|termografic|frigorific|refrigeracion', r: [['suspension|cabina|1r1|bolsa', '25172002'], ['llanta|neumatic|rin', '25172500']], d: ['25171700', '25171718'] },
  { k: ['codo', 'silenciador', 'mofle', 'escape'], r: [['\\bcodos?\\b.*(?:pvc|cpvc|tuber|galvaniz|cobre|drenaje)', '40172800']], d: ['25173704', '25173702', '25173700'] },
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
  { k: ['manguera'], r: [['freno', '25171716'], ['agua|radiador|refrigerante', '40142008'], ['aire|charter|neumat', '40142002'], ['aceite', '40142006'], ['hidraul', '40142000']], d: ['40142000', '40142002'] },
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
  { k: ['tapa'], r: [['eje|maza|balero|rodamiento', '31171524'], ['radiador', '25174003']], d: ['31171524'] },
  { k: ['tapon'], r: [['diesel|combustible|tanque|gasolina|aceite', '25172408']], d: ['25172408'] },
  { k: ['tuerca'], r: [['eje|balero|rodamiento|maza|stemco|spindle|husillo', '31161702']], d: ['31161700', '31161727'] },
  { k: ['birlo'], d: ['25172114', '31161600'] },
  { k: ['perno'], d: ['31161600', '31161611'] },
  { k: ['valvula'], r: [['llanta|neumatic', '25171905'], ['nivel', '25172002'], ['freno|relevo|relay|rele|descarga|protec|presion|aire|control|pedal|liberacion|purga|bendix|wabco|haldex|sealco|abs|modulad|tracto|remolque|escape|qr|tp|sr|r12|r14|e6|pp|doble check|check', '25171700'], ['seguridad', '40141604']], d: ['40141600', '40141651', '25171700'] },
  { k: ['muelle', 'hoja muelle'], d: ['25172002', '31161902'] },
  { k: ['radiador'], d: ['25174002'] },
  { k: ['bomba'], r: [['agua', '40151510'], ['aceite', '40151524'], ['combustible|diesel|gasolina|inyeccion', '40151532'], ['direccion', '25174204'], ['hidraul', '40151533']], d: ['40151500'] },
  { k: ['alternador'], d: ['26101302'] },
  { k: ['marcha', 'motor arranque'], d: ['25173902', '26101301'] },
  { k: ['banda', 'correa'], n: 'elastic|transportadora|de lija|mascota|perro|reloj', r: [['freno', '25171725']], d: ['26111801', '26101721'] },
  { k: ['termostato'], d: ['41112209'] },
  { k: ['clutch', 'embrague'], r: [['kit', '26112004'], ['disco|plato', '26112003']], d: ['26111901', '26112000'] },
  { k: ['llanta', 'neumatico'], d: ['25172503', '25172509'] },
  { k: ['rin'], d: ['25171903'] },
  { k: ['eje'], r: [['^tapa|tapa (de |para )?eje', '31171524']], d: ['25173802', '25173800'] },
  { k: ['inyector'], d: ['26101740'] },
  { k: ['turbo', 'turbocargador'], d: ['26101720'] },
  { k: ['bujia'], d: ['26101732'] },
  { k: ['claxon', 'corneta', 'pito'], d: ['25172110'] },
  { k: ['pluma limpiaparabrisa', 'limpiaparabrisa'], d: ['25171505', '25171507'] },
  { k: ['bateria', 'acumulador'], r: [['acumulador.*hidraul', '27121802'], ['acumulador.*neumat', '27131509']], d: ['26111703', '26111707'] },
  { k: ['anticongelante'], d: ['15121807'] },
  { k: ['grasa'], n: 'vegetal|animal|cerdo|comestible|butirica', d: ['15121902'] },
  { k: ['aceite'], n: 'esencial|corporal|\\bbebe\\b|masaje|bronceador|aromaterapia|higado', r: [['hidr[au]', '15121504'], ['transmision|\\batf\\b', '15121508'], ['diferencial|engrane|engranaje|\\b(?:75|80|85)w', '15121503'], ['motor|multigrado|monogrado|\\b(?:0|5|10|15|20|25)w', '15121501']], d: ['15121500', '15121520'] },
  { k: ['liquido freno', 'aceite freno'], d: ['15121509'] },
  { k: ['pintura'], n: 'facial|dactilar|\\blabios\\b|cabello', r: [['aerosol|spray', '31211507'], ['antioxid|anticorros', '31211518'], ['esmalte', '31211501'], ['acrilic', '31211508'], ['latex', '31211506'], ['vinil|base agua', '31211502'], ['aceite|oleo', '31211505'], ['aluminio', '31211519']], d: ['31211500'] },
  { k: ['silicon', 'silicona', 'sellador', 'sellante'], r: [['rosca', '31201612']], d: ['31133710', '31201600'] },
  { k: ['desengrasante'], d: ['47131821'] },
  { k: ['thinner', 'diluyente'], d: ['31211803'] },
  { k: ['separador manguera'], d: ['31162906'] },
  { k: ['terminal'], n: 'punto de venta|\\bpos\\b|\\btpv\\b|comput', r: [['bateria|acumulador', '39121454'], ['cable|electric|ojillo|zapata electr', '39121405']], d: ['25174204', '25174207'] },
  { k: ['loctite', 'forma junta', 'formador junta'], d: ['31201600', '31201612'] },
  { k: ['shelac', 'shellac', 'barniz', 'laca'], d: ['31211707', '31211705'] },
  { k: ['libreta', 'cuaderno', 'block'], n: '\\bblocks?\\b.*(?:concreto|cemento|hueco|macizo|construccion|motor)', d: ['14111514'] },
  { k: ['nota adhesiva', 'post it'], d: ['14111530'] },
  { k: ['papel'], n: 'aluminio|lija|tapiz', r: [['bond|fotocopia|impresora', '14111507'], ['kraft', '60121124'], ['estraza', '14121600']], d: ['14111500'] },
  // --- Seguridad industrial / EPP ---
  { k: ['linea vida', 'salvavida'], r: [['autoretract|autorretract|retractil|auto retract', '46182305']], d: ['46182302', '46182305', '46182314'] },
  { k: ['acollador'], r: [['autoretract|autorretract|retractil', '46182305']], d: ['46182302'] },
  { k: ['eslinga'], r: [['vida|caida|seguridad|amortiguador', '46182302']], d: ['46182314', '46182302'] },
  { k: ['arnes'], r: [['cableado|electric|cable', '26101779']], d: ['46182306', '46182307'] },
  { k: ['anclaje', 'punto anclaje'], d: ['46182304'] },
  { k: ['casco'], r: [['soldar|soldadura|soldador', '46181711'], ['moto', '46181705']], d: ['46181704', '46181701'] },
  { k: ['guante'], r: [['soldar|soldadura|soldador|carnaza', '46181540'], ['anticorte|corte', '46181536'], ['nitrilo|quimic|solvente', '46181541'], ['dielectric|aislant|electric', '46181537'], ['termic|calor', '46181538']], d: ['46181504'] },
  { k: ['lente seguridad', 'lente protector', 'lente sol', 'gafa', 'goggle', 'anteojo', 'monogoggle'], r: [['\\bsol\\b|polariz', '42142905'], ['natacion|nadar|buceo', '49141606'], ['graduad|para leer|lectura', '42142901']], d: ['46181802', '46181804'] },
  { k: ['careta'], r: [['soldar|soldadura|soldador|electronica', '46181703']], d: ['46181702'] },
  { k: ['tapon auditivo', 'tapon oido', 'orejera', 'protector auditivo', 'tapaoido'], r: [['orejera|tapaoido|diadema', '46181902']], d: ['46181901', '46181902'] },
  { k: ['respirador', 'mascarilla', 'cubreboca', 'mascara gas'], n: ' ml|gr\\b|colageno|facial|hidrat|arcilla|crema|tela|algodon|nino', r: [['tricapa|3 capas|quirurg|termosellado|plisad', '42131606'], ['cartucho|filtro', '46182005']], d: ['46182002', '46182001'] },
  { k: ['cartucho respirador', 'filtro respirador'], d: ['46182005'] },
  { k: ['chaleco'], r: [['salvavida', '46161604']], d: ['46181507'] },
  { k: ['bota'], d: ['46181604', '46181611'] },
  { k: ['zapato seguridad', 'calzado'], d: ['46181605', '46181604'] },
  { k: ['faja'], d: ['46182201'] },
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
  { k: ['gomita', 'hule'], n: 'dulce|sabor|azucar|osito|fruta|enchilad|espuma|natural', d: ['25174900', '25174901'] },
  { k: ['rodillo'], r: [['zapata|freno|leva', '25171700']], d: ['25171700'] },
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
];
