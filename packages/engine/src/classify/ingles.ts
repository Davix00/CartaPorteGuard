/**
 * Glosario básico inglés → español de mercancías comunes, para manifiestos y
 * listas de importación. No es un traductor: solo reordena sustantivos sueltos
 * («WATER PUMP» → «bomba agua»), porque en inglés el artículo va al final.
 */
import { BRAND, STOP } from './normalize.ts';

/** Sustantivos que pueden ser el artículo. */
const NOMBRES = `
water:agua oil:aceite fuel:combustible gasoline:gasolina diesel:diesel ethanol:etanol propane:propano coke:coque coal:carbon grease:grasa coolant:anticongelante
pump:bomba filter:filtro hose:manguera brake:freno drum:tambor bearing:rodamiento bolt:perno nut:tuerca screw:tornillo washer:arandela
tire:llanta tires:llantas wheel:rueda rim:rin belt:correa valve:valvula gasket:empaque seal:sello spring:resorte shaft:eje axle:eje gear:engranaje radiator:radiador
battery:bateria starter:arranque alternator:alternador bumper:defensa windshield:parabrisas mirror:espejo lamp:lampara light:luz bulb:foco
sensor:sensor cable:cable wire:alambre engine:motor exhaust:escape muffler:silenciador trailer:remolque truck:camion bellow:fuelle bellows:fuelle
pipe:tubo tube:tubo tubing:tuberia fitting:conector elbow:codo clamp:abrazadera chain:cadena rope:cuerda hook:gancho hinge:bisagra lock:cerradura padlock:candado key:llave
nail:clavo nails:clavos rod:varilla rebar:varilla beam:viga sheet:lamina plate:placa brick:ladrillo cement:cemento concrete:concreto sand:arena gravel:grava lumber:madera wood:madera plywood:triplay
glass:vidrio paint:pintura brush:brocha ladder:escalera hammer:martillo wrench:llave drill:taladro saw:sierra pliers:alicates screwdriver:destornillador
chair:silla table:mesa desk:escritorio sofa:sofa couch:sofa bed:cama mattress:colchon shelf:estante shelves:estantes bookshelf:librero cabinet:gabinete drawer:cajon wardrobe:armario furniture:muebles pillow:almohada blanket:cobija curtain:cortina rug:alfombra
shirt:camisa pants:pantalon trousers:pantalon jeans:pantalon dress:vestido skirt:falda jacket:chaqueta coat:abrigo sweater:sueter sock:calcetin socks:calcetines shoe:zapato shoes:zapatos boot:bota boots:botas hat:sombrero cap:gorra glove:guante gloves:guantes underwear:calzoncillos sandals:sandalias scarf:bufanda vest:chaleco
milk:leche cheese:queso butter:mantequilla bread:pan flour:harina sugar:azucar salt:sal rice:arroz bean:frijol beans:frijoles corn:maiz wheat:trigo egg:huevo eggs:huevos meat:carne beef:carne pork:cerdo chicken:pollo fish:pescado shrimp:camaron
apple:manzana apples:manzanas banana:banano orange:naranja lemon:limon grape:uva grapes:uvas strawberry:fresa avocado:aguacate avocados:aguacates tomato:tomate tomatoes:tomates potato:papa potatoes:papas onion:cebolla onions:cebollas garlic:ajo carrot:zanahoria lettuce:lechuga mango:mango pineapple:pina
juice:jugo beer:cerveza wine:vino coffee:cafe tea:te candy:dulce chocolate:chocolate cookies:galletas cereal:cereal soup:sopa sauce:salsa puree:pure
soap:jabon shampoo:champu detergent:detergente bleach:blanqueador towel:toalla towels:toallas tissue:panuelo diaper:panal diapers:panales toothpaste:dentifrico toothbrush:cepillo
paper:papel cardboard:carton label:etiqueta tape:cinta glue:adhesivo adhesive:adhesivo book:libro notebook:cuaderno pencil:lapiz pen:boligrafo ink:tinta toner:toner
medicine:medicamento syringe:jeringa syringes:jeringas gauze:gasa bandage:venda mask:mascarilla wheelchair:silla thermometer:termometro ointment:unguento vaccine:vacuna
fertilizer:fertilizante pesticide:pesticida herbicide:herbicida resin:resina rubber:caucho acid:acido solvent:solvente seed:semilla seeds:semillas
computer:computador laptop:computador printer:impresora keyboard:teclado monitor:monitor phone:telefono television:televisor refrigerator:refrigerador freezer:congelador oven:horno stove:estufa fan:ventilador heater:calentador microwave:microondas
toy:juguete toys:juguetes doll:muneca ball:balon bicycle:bicicleta bike:bicicleta helmet:casco pallet:tarima pallets:tarimas tank:tanque machine:maquina
`;

/** Adjetivos y materiales: acompañan al artículo, nunca son el artículo. */
const ADJETIVOS = `
air:aire hydraulic:hidraulico electric:electrico electrical:electrico steel:acero stainless:inoxidable iron:hierro aluminum:aluminio copper:cobre plastic:plastico wooden:madera leather:cuero cotton:algodon latex:latex nitrile:nitrilo
frozen:congelado fresh:fresco dried:seco dry:seco canned:enlatado organic:organico powder:polvo powdered:polvo ground:molido whole:entero skim:descremado boneless:deshuesado
surgical:quirurgico disposable:desechable sterile:esteril medical:medico dental:dental office:oficina dining:comedor kitchen:cocina bunk:litera folding:plegable stacking:apilable
men:hombre mens:hombre women:mujer womens:mujer kids:nino children:nino baby:bebe sports:deportivo
wheat:trigo cane:cana natural:natural crude:crudo cooking:comestible vegetable:vegetal olive:oliva toilet:higienico kraft:kraft bond:bond
`;

/** Envases y cantidades: se ignoran si hay otro sustantivo («MILK BOX» es leche). */
const ENVASES: ReadonlySet<string> = new Set(
  'bag bags box boxes bottle bottles bulk case cases pack packs package packages carton cartons crate jug jar can cans drum drums barrel barge roll rolls piece pieces pcs pc set size full standard load loaded fine reel ream'.split(' '),
);

/** Compuestos cuyo significado no sale de sus partes. */
const COMPUESTOS: readonly [RegExp, string][] = [
  [/\bshock absorbers?\b/g, 'amortiguador'],
  [/\bspark plugs?\b/g, 'bujia'],
  [/\bstarter motors?\b/g, 'motor arranque'],
  [/\bbrake (?:pads?|shoes?|linings?)\b/g, 'balata freno'],
  [/\bbrake drums?\b/g, 'tambor freno'],
  [/\bair ?bags?\b/g, 'bolsa aire'],
  [/\bfuel oil\b/g, 'combustoleo'],
  [/\bcrude oil\b/g, 'petroleo crudo'],
  [/\bnatural gas\b/g, 'gas natural'],
  [/\b(?:lpg|lp) gas\b/g, 'gas lp'],
  [/\bwheel ?chairs?\b/g, 'silla de ruedas'],
  [/\bface masks?\b/g, 'mascarilla'],
  [/\btoilet paper\b/g, 'papel higienico'],
  [/\bcooking oil\b/g, 'aceite comestible'],
  [/\bolive oil\b/g, 'aceite oliva'],
  [/\bcomputer mouse\b/g, 'mouse computador'],
];

const leerGlosario = (s: string) => new Map(s.trim().split(/\s+/).map((p) => p.split(':') as [string, string]));
const NOMBRE = leerGlosario(NOMBRES);
const ADJETIVO = leerGlosario(ADJETIVOS);
/** Se escriben igual en los dos idiomas: no prueban que el texto esté en inglés. */
const IGUALES: ReadonlySet<string> = new Set('sensor cable diesel sofa mango chocolate cereal monitor toner motor natural dental kraft bond latex base metal gas total'.split(' '));
const CORTE = /\b(?:for|with|of|from|and|in|w)\b/;

/**
 * Traduce un texto plegado si sus palabras del glosario
 * son más que las que existen en español (`enEspanol`). Si no parece inglés, `null`.
 */
export function aEspanol(texto: string, enEspanol: (palabra: string) => boolean): string | null {
  let ingles = 0;
  let otras = 0;
  let espanolas = 0;
  let compuesto = texto;
  for (const [re, es] of COMPUESTOS) compuesto = compuesto.replace(re, ` =${es.replaceAll(' ', '_')} `);
  for (const w of compuesto.split(/[^a-z0-9=_]+/)) {
    if (w.length < 2 || /\d/.test(w)) continue;
    if (w.startsWith('=')) ingles += 2;
    else if (IGUALES.has(w) || CORTE.test(w)) continue;
    else if (NOMBRE.has(w) || ADJETIVO.has(w) || ENVASES.has(w)) ingles++;
    else if (BRAND.has(w) || STOP.has(w)) continue;
    else if (enEspanol(w)) espanolas++;
    else otras++;
  }
  if (ingles <= espanolas || otras > ingles) return null;
  const partes = compuesto.split(CORTE).map(traducirTramo).filter(Boolean);
  return partes.length ? partes.join(' para ') : null;
}

/** «frozen chicken breast» → el último sustantivo y luego el resto, de atrás hacia adelante. */
function traducirTramo(tramo: string): string {
  const ps = tramo.split(/[^a-z0-9=_]+/).filter((w) => w.length > 1 || /\d/.test(w));
  const nombres = ps.map((w, i) => (w.startsWith('=') || NOMBRE.has(w) ? i : -1)).filter((i) => i >= 0 && !ENVASES.has(ps[i] as string));
  const cabeza = nombres.at(-1) ?? ps.findIndex((w) => NOMBRE.has(w));
  const es = (w: string) => (w.startsWith('=') ? w.slice(1).replaceAll('_', ' ') : (NOMBRE.get(w) ?? ADJETIVO.get(w) ?? w));
  const resto = ps.filter((w, i) => i !== cabeza && !(ENVASES.has(w) && cabeza >= 0)).reverse();
  return [...(cabeza >= 0 ? [ps[cabeza] as string] : []), ...resto].map(es).join(' ');
}
