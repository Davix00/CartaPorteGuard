/**
 * Motor de clasificación c_ClaveProdServCP (Carta Porte 3.1).
 *
 * Puntos (1–99) con los que se ordenan las claves:
 *   H pieza principal (40) + T otros términos (20) + C cobertura (10)
 *   + X giro de autotransporte (10) + D diccionario experto (25)
 *   + L descripción del catálogo escrita completa en el texto (30)
 *   + S confirmaciones de la persona − P penalizaciones.
 *
 * El porcentaje que se muestra (`score`) no son esos puntos: es qué tan seguido
 * acierta una lectura parecida (ver calibracion.ts).
 *
 * Cómo lee una descripción:
 * - Un texto idéntico a una descripción del catálogo va siempre primero.
 * - La pieza es la primera palabra que nombra algún artículo del catálogo; lo
 *   que va antes y el catálogo no conoce (una marca) no cuenta.
 * - Los nombres de uso común que el catálogo no trae («tenis», «pantalla») están
 *   en mercancias.ts y mandan sobre cualquier palabra que venga después.
 * - «X para Y» y «X de Y» son X. Si X no se conoce, lo que se encuentre por Y se
 *   muestra con un porcentaje bajo; igual si solo coinciden palabras genéricas.
 * - El giro sale del texto: los puntos de autotransporte solo pesan completos si
 *   el diccionario, una marca de camión o la propia pieza lo indican.
 * - «Puerta», «ventilador» o «escalera» son de vehículo si el resto del texto
 *   habla de un camión (vehiculo.ts) y el catálogo tiene esa refacción; si no la
 *   tiene, lo que salga de otro ramo va con un porcentaje bajo.
 * - Si el texto no alcanza para saber qué es, el resultado lo dice (`general`) y
 *   ofrece los usos posibles; `uso` deja solo las claves del que se elija.
 * - Las confirmaciones (confirmaciones.ts) son un parámetro opcional de
 *   `classify`; la de la misma descripción gana sobre todo lo demás.
 * - Las búsquedas por palabra usan Map/Set, nunca objetos literales, para que
 *   una palabra como "constructor" no choque con Object.prototype.
 */
import { familiaDe } from '../data/familias.ts';
import { MERCANCIAS, type Mercancia } from '../data/mercancias.ts';
import { NOMBRES_COMUNES } from '../data/nombres-comunes.ts';
import { PACA_DE_LATAS, SENA_DE_PRODUCTO, SIN_DE } from '../data/empaques.ts';
import { COMUNES, CONFUNDIDAS, CORTAS_COMUNES, NOMBRES_DE_MARCA, PROTEGIDAS, TAMBIEN_SE_CORRIGE } from '../data/palabras-protegidas.ts';
import { PRODUCTOS_CONOCIDOS, type ProductoConocido } from '../data/productos-conocidos.ts';
import { OPERACION, RAMOS, TRAMITE } from '../data/ruido.ts';
import { esParaVehiculo, hablaDeVehiculo } from '../data/vehiculo.ts';
import type { EntradaDiccionario, FilaCatalogo } from '../types.ts';
import { BONO_EXACTA, type ConfirmacionExacta, type ConfirmacionParecida, type IndiceConfirmaciones, type LectorDescripciones } from './confirmaciones.ts';
import { porcentajes, type Puntuada } from './calibracion.ts';
import { empaqueAlInicio, empaqueDe, esSuyo, PALABRAS_DE_EMPAQUE, separaEmpaque } from './empaque.ts';
import { literal, neutro, nombresPrincipales, plano } from './frases.ts';
import { usosDe, type DescripcionGeneral } from './general.ts';
import { aEspanol, esIngles } from './ingles.ts';
import { ABBR, BRAND, CTX, fold, sinMedidas, stem, STOP, toks } from './normalize.ts';
import { Correctora, KNOWN, sonidoFlojo, type Correccion } from './spelling.ts';

/** Componentes del puntaje de una clave candidata. */
export interface Componentes {
  /** Pieza principal (0–40). */
  H: number;
  /** Otros términos ponderados por IDF (0–20, redondeado). */
  T: number;
  /** Cobertura de la descripción SAT (0–10, redondeado). */
  C: number;
  /** Giro: autotransporte (10), familias afines (6) u otras (0). */
  X: number;
  /** Diccionario experto: 25 / 18 / 13 / 9 según el orden de la regla. */
  D: number;
  /** Penalizaciones (≤ 0). */
  P: number;
  /** Descripción del catálogo escrita tal cual en el texto (0–30). Solo existe si es mayor que 0. */
  L?: number;
  /**
   * Tus confirmaciones: 25 si confirmaste esta clave para la misma descripción;
   * 1–20 si confirmaste una descripción parecida. Solo existe si es mayor que 0
   * (sin confirmaciones nunca aparece).
   */
  S?: number;
}

/** Por qué una confirmación influyó en una candidata. */
export type ConfirmacionCandidato =
  | ({ tipo: 'exacta' } & Omit<ConfirmacionExacta, 'clave'>)
  | ({ tipo: 'parecida' } & Omit<ConfirmacionParecida, 'clave' | 'bono'>);

/** Una clave candidata con su compatibilidad. */
export interface Candidato {
  /** Clave c_ClaveProdServCP (8 dígitos). */
  code: string;
  /** Descripción del catálogo. */
  desc: string;
  /** Palabras similares del catálogo. */
  sim: string;
  /** Material peligroso: "0", "0,1" o "1". */
  mp: string;
  /** Porcentaje calibrado 1–99: qué tan seguido acierta una lectura como esta (ver calibracion.ts). */
  score: number;
  /** Puntos con los que se ordena (suma de `parts`, 1–99 salvo texto idéntico). */
  puntos: number;
  parts: Componentes;
  /** Motivos de penalización legibles. */
  why: string[];
  /** Confirmación que sumó puntos a esta clave (solo si `parts.S` existe). */
  confirmacion?: ConfirmacionCandidato;
}

/** Resultado de clasificar una descripción. */
export interface Resultado {
  /** Tokens leídos (ya corregidos). */
  tokens: string[];
  /** Pieza principal: frase del diccionario o primera palabra. */
  head: string[];
  /** `true` si alguna entrada del diccionario reconoció la pieza. */
  dict: boolean;
  /**
   * Candidatas ordenadas por compatibilidad (desc) y clave (asc). Si confirmaste
   * una clave para esta misma descripción, esa va primero.
   */
  list: Candidato[];
  /** Correcciones de ortografía aplicadas: [original, corregida]. */
  fixes: [string, string][];
  /** Confirmación con la misma descripción que se aplicó (va primero en `list`). Solo con confirmaciones. */
  confirmada?: ConfirmacionExacta;
  /** Confirmación con la misma descripción que se ignoró porque su clave no está en el catálogo cargado. */
  confirmadaIgnorada?: ConfirmacionExacta;
  /** Producto de productos-conocidos.ts que nombra el texto: qué es y qué tan exacta es la clave. */
  producto?: ProductoReconocido;
  /** El catálogo no tiene clave propia para el artículo: la que se da es la más cercana. */
  aproximada?: true;
  /** El texto no alcanza para saber qué es. */
  general?: DescripcionGeneral;
}

/** Lo que se muestra de un producto conocido. */
export interface ProductoReconocido extends Pick<ProductoConocido, 'id' | 'que' | 'tipo' | 'fuente'> {
  claves: { clave: string; desc: string; porque?: string }[];
}

/** Cómo leyó el motor una descripción. */
interface Lectura {
  qt: string[];
  fixes: [string, string][];
  dm: Coincidencia | null;
  head: string[];
  /** Texto plegado que se leyó (traducido y ya corregido). */
  text: string;
  /** Todo lo que se escribió, plegado y ya corregido. */
  completo: string;
  /** Qué tan segura es la corrección de la pieza (1 si no se corrigió). */
  seguridad: number;
  /** Mercancía de uso común reconocida (mercancias.ts). */
  merc: Reconocida | null;
  /** Solo se reconoció el empaque, no lo que trae. */
  soloEmpaque: boolean;
  /** Faltas de ortografía: palabra escrita → la correcta. */
  cambios: ReadonlyMap<string, { w: string }>;
}

/** Nombre de mercancias.ts, ya compilado. */
interface NombreComun {
  t: string[];
  claves: string[];
  reglas: [RegExp, string[]][];
  /** Marca usada como nombre («Nescafé»): cede ante cualquier producto que se nombre después. */
  marca: boolean;
}

/** Mercancía reconocida en el texto. */
interface Reconocida {
  /** Posición de su primera palabra en el texto. */
  i: number;
  /** Palabras del nombre. */
  t: string[];
  claves: string[];
  /** Una regla del contexto precisó la clave. */
  regla: boolean;
  marca: boolean;
  /** El catálogo no tiene clave propia: la que se da es la más cercana. */
  dudosa: boolean;
  /** Si está en productos-conocidos.ts, qué es. */
  producto?: ProductoConocido;
}

/** Entrada del catálogo tal cual (sin índices internos). */
export interface Clave {
  code: string;
  desc: string;
  sim: string;
  mp: string;
}

interface Fila extends Clave {
  /** Posición en el catálogo. */
  i: number;
  /** Palabras de la descripción (raíces, sin repetir). */
  d: string[];
  /** Palabras que solo están en los similares. */
  s: string[];
  /** Sustantivos principales de la descripción («Analizador de leche» → analizador). */
  nombres: string[];
  /** Nombres que solo están en los similares: uno de una palabra («Triplay») o el que varios repiten («Leche de vaca, Leche fresca»). */
  otros: string[];
  /** Todas las palabras de la descripción, con números y letras sueltas. */
  literal: string[];
  /** Dice «no» o «sin». */
  niega: boolean;
  /** Puntos por familia afín al autotransporte. */
  giro: number;
}

/** Descripción del catálogo que aparece completa dentro del texto. */
interface Frase {
  /** Posición de su primera palabra en el texto. */
  i: number;
  puntos: number;
  /** Palabras útiles de la descripción. */
  k: number;
  /** Es uno de sus similares, no su descripción. */
  similar: boolean;
}

interface EntradaCompilada {
  kk: string[][];
  rr: [RegExp, string][];
  nn: RegExp | null;
  d: string[];
  x: string[];
  eq: boolean;
  dudosa: boolean;
  /** Las reglas miran el texto con sus medidas. */
  m: boolean;
  /** Solo cuenta si el texto habla de un camión o sus partes. */
  v: boolean;
}

interface Coincidencia {
  key: string[];
  codes: string[];
  excl: Set<string>;
  eq: Set<string> | null;
  /** Una regla por contexto precisó el tipo («filtro» + «aceite»). */
  regla: boolean;
  /** El catálogo no tiene clave propia para la pieza. */
  dudosa: boolean;
  /** El resto del texto ya dijo que es la refacción y no su homónimo. */
  vehiculo: boolean;
  /** Es el complemento de otro artículo («BASE DE COMPRESOR»): puede que no sea la pieza. */
  complemento: boolean;
}

/** Candidata evaluada, antes de ordenar. */
interface Evaluada {
  r: Fila;
  H: number;
  T: number;
  C: number;
  X: number;
  D: number;
  P: number;
  L: number;
  S: number;
  why: string[];
  puntos: number;
  orden: number;
  cov: number;
  covLit: number;
  igual: boolean;
  /** Ningún nombre del artículo aparece en el texto. */
  sinNombre: boolean;
  /** La descripción aparece letra por letra («brocas» y no «broca»). */
  textual: boolean;
  di: number;
  frase: number;
}

const FAMILIAS_AFINES: ReadonlySet<string> = new Set([
  '2610', '2611', '3116', '3117', '3141', '3118', '4014', '4015', '4016', '2410',
  '2411', '1512', '3911', '3910', '4111', '4616', '4617', '4618', '4619',
]);
const FAMILIAS_AJENAS = /^(10|11|50|51|85|86|90|93|94|95)/;
/** Segmentos de carga general que no comparten piezas con el autotransporte. */
const CARGA_GENERAL = /^(?:10|11|14|42|44|47|48|49|50|51|52|53|54|55|56|60)/;
/** Cómputo, foto, cocina, deporte, salud, hogar, ropa, muebles y escolar. */
const OTRO_RAMO = /^(?:42|43|45|48|49|51|52|53|56|60)/;
const PESO_DICCIONARIO = [25, 18, 13];
/** Palabras del texto que se revisan buscando descripciones completas del catálogo. */
const MAX_PALABRAS_FRASE = 40;
/** Puntos por una descripción completa del catálogo, según cuántas palabras tiene. */
const PUNTOS_FRASE = [0, 7, 18, 24, 30];
/** Marcas o modelos de camión: el artículo es una refacción. */
const MARCAS_VEHICULO =
  /\b(?:kenworth|freightliner|freightlner|international|navistar|peterbilt|cascadia|prostar|isuzu|hino|scania|cummins|detroit|paccar|caterpillar|volvo|mack|dina|meritor|bendix|wabco|haldex|fleetguard|hendrickson|fruehauf|utility|wabash|holland|jost|eaton|fuller)\b/;
/** Marcas que solo son de camión: con una de estas, «PERILLA» no es fruta ni «COMPUTADORA» es de escritorio. */
const SOLO_CAMION = /\b(?:kenworth|freightliner|freightlner|navistar|peterbilt|cascadia|prostar|cummins|paccar|meritor|bendix|wabco|haldex|fleetguard|hendrickson|fruehauf|eaton|fuller|spicer|fontaine)\b/;
/** Número de parte con su etiqueta («COD 2202», «REF. 55-2384»): no describe nada. */
const CODIGO = /\b(?:cod|codigo|ref|referencia|sku|item|folio|np|pn|n\/p|p\/n|no\.? ?(?:de )?parte)\b[\s.:#-]*[a-z-]{0,4}\d[\w./-]*/g;
/** Equipos, instrumentos y envases que comparten nombre con el producto («Analizador de leche»). */
const EQUIPO: ReadonlySet<string> = new Set(
  (
    'analizador probador medidor detector contador tanque silo dispensador maquina equipo aparato instrumento kit estuche contenedor tajador cortador cortadora ' +
    'secador secadora molino mezclador mezcladora procesador recipiente bandeja carton caja bolsa cubierta soporte estante gabinete carro prensa sistema accesorio suministro'
  ).split(' '),
);
/** Envases, servicios y ensambles que pueden ir antes de la pieza sin cambiarla («TAMBOR DE 200 L DE DIESEL», «REPARACION DE FRENO»). */
const ANTES_DE_LA_PIEZA: ReadonlySet<string> = new Set(
  (
    'tambor tambo pipa cubeta garrafa garrafon bidon porron cilindro barril contenedor envase tote litro galon carga recarga suministro compra venta consumo combustible ' +
    'reparacion jgo conjunto ensamble ensambl paquete caja bolsa rollo par lote cartucho bote lata'
  ).split(' '),
);
/** Envases que suelen ir antes del producto, y materiales de los que puede ser el envase. */
const ENVASES: ReadonlySet<string> = new Set('caja bolsa saco costal bulto paquete tambor cubeta garrafa garrafon frasco lata botella bidon rollo tarima lote par'.split(' '));
/** Palabras cortas que se pegan a otra: «usoindustrial», «tubopvc». */
const CORTAS: ReadonlySet<string> = new Set('uso pvc pet gas led usb cal sal ron lija'.split(' '));
/** «Rez», «toz», «gaz», «rrin»: cómo suena cada palabra corta → como se escribe. */
const SUENA_CORTA: ReadonlyMap<string, string> = new Map(CORTAS_COMUNES.map((w) => [sonidoFlojo(w), w]));
const palabraCorta = (w: string): string | undefined => SUENA_CORTA.get(sonidoFlojo(w)) ?? SUENA_CORTA.get(sonidoFlojo(w.replace(/(.)\1+/g, '$1')));
/** Unidades que van después de un número: «6 metroz». */
const UNIDADES: ReadonlySet<string> = new Set('metro metros pulgada pulgadas pieza piezas kilo kilos litro litros galon galones tableta tabletas gramo gramos volts libras hojas rollos'.split(' '));
/** Al explicar qué se entendió no se nombran: ni «lts» ni «ASTM» dicen qué es el artículo, y tampoco que falte algo en el catálogo. */
const UNIDADES_Y_NORMAS: ReadonlySet<string> = new Set(
  (
    'lt lts ltr ltrs ml mls kgs grs gr mgs pzs pza pzas pcs mts mtr mtrs cms mms pulgs plgs lbs onz onzas ton tons tonelada toneladas gal gals gls hp cv kva kw kwh watt watts wts vol volt volts vcd vca amp amps ampere amperes psi bar rpm hz ohm ohms ' +
    'diam ced cal calib calibre cedula medida medidas aprox cant norma normas grado astm sae iso nom nmx din ansi asme api jis awwa aisi aws dot fmvss npt nptf ece the for and with'
  ).split(' '),
);
/** Cómo es, no qué es. Las que terminan en «-ado» o «-ido» las reconoce `PARTICIPIO`. */
const CALIFICATIVOS: ReadonlySet<string> = new Set(
  (
    'maximo maxima minimo minima recto recta solido rapido lento flexibl rigido cuadrado redondo dobl triple sencillo simple electrico hidraulico neumatico mecanico automatico manual industrial comercial premium universal ' +
    'resistente reforzado alto bajo medio media ancho angosto ligero pesado seguridad calidad primero segundo superior inferior completo especial original tipo'
  ).split(' '),
);
const PARTICIPIO = /.{2}[ai]do$/;
/** Palabras de cada tipo que se nombran como máximo. */
const MAX_PALABRAS = 3;
/** «Dde», «enn», «parra»: una palabra de enlace con una letra de más. */
const ENLACE_DOBLE = /^(?:d+e+|d+e+l+|c+o+n+|e+n+|p+a+r+a+)$/;
/** Colores que se escriben mal seguido; no dicen qué es, pero no deben corregirse a otra cosa. */
const COLORES = 'rojo roja azul gris negro negra blanco blanca verde amarillo amarilla linea calibre pulgadas piezas metros grado'.split(' ');
/** «TARIMA ROTA», «BOTELLA VACÍA»: cómo está el empaque. */
const ESTADO = /^(?:vaci|rot|sucia?|limpi|nuev|seminuev|usad|reusad|danad)[a-z]{0,3}$/;
/** «CUBETA CON TAPA», «CAJA CON RUEDAS»: es parte del empaque, no lo que trae. */
const CON_ESTO = /^(?:tapas?|asas?|agarraderas?|cierres?|ruedas?|llantas?|llaves?|candados?|mangos?|vertedor|logo|impresion|divisor(?:es)?|separador(?:es)?|cajones|patas?|base|seguro|broche|cordon|jareta|fuelle|ventana|bisagras?|espejos?|exprimidor|escurridor|dispensador|pedal|manija|manguera|valvula|pivote)$/;
/** Presentaciones de medicinas y cosméticos: después del nombre dicen cómo viene («AMBROXOL JARABE»). */
const PRESENTACIONES: ReadonlySet<string> = new Set('tableta capsula comprimido gragea pastilla jarabe suspension solucion inyectable ampolleta ampula gota gel pluma unguento supositorio crema pomada spray'.split(' '));
const MATERIALES: ReadonlySet<string> = new Set('carton papel madera lona tela vidrio metal polietileno polipropileno yute cuero aire'.split(' '));
/** Palabras que no dicen qué mercancía es: si no hay otra, no hay con qué clasificar. */
const GENERICAS: ReadonlySet<string> = new Set(
  (
    'general vario varia mercancia producto articulo material materia prima equipo diverso diversa surtido surtida carga consolidado consolidada terminado terminada paqueteria pedido flete embarque ' +
    'usado usada hogar local nacional internacional importado importacion exportacion paquete envio lote servicio transporte mixto mixta comercial industrial miscelaneo bulto cosa objeto uso accesorio insumo plus super total ' +
    'transito muestra valor concepto factura remision vacio mudanza menaje enser personal efecto grupera'
  ).split(' '),
);
/** Topes del porcentaje cuando la lectura no alcanza para saber qué es. */
const TOPE_GENERICAS = 0.2;
const TOPE_COMPLEMENTO = 0.35;
const TOPE_PARECIDA = 0.25;
const TOPE_MARCA = 0.6;
/** «JALADERA PARA CAJÓN»: antes hay una palabra que el catálogo solo usa de paso. */
const TOPE_COMPLEMENTO_DUDOSO = 0.5;
/** Con más de una corrección posible, la elegida vale menos. */
const DUDA_ENTRE_DOS = 0.6;
/** Ventaja con la que una corrección le gana a otra sin duda. */
const VENTAJA_CLARA = 0.12;
/** Fuerza que necesita una corrección según dónde está la palabra (ver `#corregir`). */
const FUERZA = { articulo: 1.2, incierta: 1.75, marca: 2.35, despues: 1.9, complemento: 1.7 };
/** Después del artículo y sin nada en el texto que la confirme. */
const FUERZA_SIN_CONTEXTO = 2.15;
/** Una coincidencia con el resto del texto («freno» y «tambor») vale casi una letra. */
const FUERZA_CONTEXTO = 1;
/** Refacción sin señas de camión cuyo nombre es otra cosa en otro ramo («GRANADA») o va con algo de otro ramo («FOCO PARA REFRIGERADOR»). */
const TOPE_OTRO_RAMO = 0.5;
/** Calificativos que van con cualquier cosa: «BATERÍA FAMILIAR», «ALTA CAPACIDAD» no cambian de ramo a la pieza. */
const GAMA: ReadonlySet<string> = new Set('familiar desechable comercial industrial economico premium individual continuo servicio alta alto capacidad juvenil resistencia calidad basico profesional'.split(' ').map(stem));
/** El catálogo no tiene clave propia para el artículo: la que se da es la más cercana. */
const TOPE_SIN_CLAVE = 0.45;
/** El texto no alcanza para saber qué es: ninguna clave va con seguridad. */
const TOPE_GENERAL = 0.35;
/** La persona ya dijo para qué es, pero la clave salió de una palabra ambigua. */
const TOPE_USO = 0.6;
/** Con menos de esto y candidatas de ramos distintos, la primera es casi un volado. */
const CONFIANZA_BAJA = 30;
/** Candidatas que cuentan como igual de posibles que la primera, en puntos. */
const CERCA = 8;
/** Usos distintos desde los que una palabra sola no dice qué es. */
const VARIOS_USOS = 3;
/** Ramos donde una palabra común siempre viene acompañada («guantes de cirugía», «sello de lechada»): solos no se piden así. */
const DE_ESPECIALIDAD = /^(?:20|23|41|42|49|51|60|85)/;
/** «PIEZA PARA CAMIÓN», «ACCESORIOS P/TRACTO»: el artículo no se nombra. */
const SIN_ARTICULO = /^[^a-z]*(?:piezas?|partes?|refaccion(?:es)?|accesorios?|componentes?|kits?|material(?:es)?|articulos?|productos?|mercancias?|equipos?|cosas?)\b/;
/** Aromas y sabores: tras una marca dicen la variante («FABULOSO LAVANDA»), no qué es. */
const AROMAS: ReadonlySet<string> = new Set('lavanda limon pino floral rosa jazmin menta hierbabuena eucalipto fresa vainilla canela manzana naranja mandarina uva mango durazno guayaba pina coco cereza citrico primavera'.split(' '));
/** Ramos donde un nombre de refacción es otra cosa: «puerta» de una casa, «trompeta» de una banda, «disco» de arado. */
const RAMO_AJENO = /^(?:10|11|14|21|30|4010|42|44|48|49|5[0-6]|60)/;
/** Refacciones de vehículo, de motor y de clutch. */
const DE_VEHICULO = /^(?:251[78]|26101[4579]|26112)/;
/** Claves de fluidos: «CHAROLA DE ACEITE» no es aceite. */
const FLUIDO = /^15/;
/** Minerales, químicos, resinas y limpieza: donde «talco» o «tinte» es la materia prima y no el producto de tienda. */
const MATERIA_PRIMA = /^(?:1[1-3]|47)/;
/** Presentación con la que viaja una materia prima, no un producto de tienda. */
const PRESENTACION_INDUSTRIAL = /\b(?:tambor(?:es)?|granel|cisterna|supersacos?|totes?|reactivo|grado (?:industrial|tecnico)|hoja (?:de )?seguridad|imo|un ?\d{4})\b/;
/** Cobertura mínima de la clave principal de una mercancía de uso común. */
const COBERTURA_MERCANCIA = 8;
/** Lo que pierde una clave que ni menciona la mercancía que nombra el texto («menta» en «CHICLE DE MENTA»). */
const OTRA_COSA = 12;
/** Puntos de diccionario de una mercancía de uso común, según el orden de la clave. */
const PESO_MERCANCIA = [25, 17, 12];
/** Candidatas entre las que se reparte el porcentaje. */
const CANDIDATAS_PORCENTAJE = 80;
/** Prefijos que se recuerdan (al llenarse, se vacía). */
const MAX_PREFIJOS = 20_000;

function agregar<K, V>(m: Map<K, V[]>, k: K, v: V) {
  const a = m.get(k);
  if (a) a.push(v);
  else m.set(k, [v]);
}

function aLista(force: string | readonly string[] | undefined): string[] {
  return force ? ([] as string[]).concat(force) : [];
}

export class Clasificador implements LectorDescripciones {
  readonly #rows: Fila[];
  readonly #byCode = new Map<string, Fila>();
  readonly #idx = new Map<string, number[]>();
  readonly #keys: string[];
  /** Texto normalizado → filas con esa misma descripción. */
  readonly #iguales = new Map<string, number[]>();
  /** Frase → filas que la tienen como descripción (`i`) o entre sus similares (`~i`). */
  readonly #frases = new Map<string, number[]>();
  /** Descripciones de una sola palabra, con su género («Corrugado» no es «varilla corrugada»). */
  readonly #sueltas = new Map<string, number[]>();
  /** Nombre de una palabra → filas que lo tienen entre sus similares (`Fila.otros`). */
  readonly #otros = new Map<string, number[]>();
  /** Cuántas claves tienen esta palabra como sustantivo principal. */
  readonly #nombres = new Map<string, number>();
  /** Primera palabra → nombres de mercancias.ts que empiezan con ella, el más largo primero. */
  readonly #mercancias = new Map<string, NombreComun[]>();
  readonly #palabrasMercancia = new Set<string>();
  /** Listas de claves de mercancias.ts marcadas con «?»: ninguna es la propia del artículo. */
  readonly #aproximadas = new WeakSet<readonly string[]>();
  /** Lista de claves de productos-conocidos.ts → su producto. */
  readonly #productos = new WeakMap<readonly string[], ProductoConocido>();
  /** Palabras del catálogo y del motor tal como se escriben. */
  readonly #escritas = new Set<string>();
  readonly #correctora: Correctora;
  readonly #dict: EntradaCompilada[];
  readonly #dictStems: Set<string>;
  /** Las de `#dictStems` que casi siempre son refacción: sin las entradas `v` («placa», «brazo»). Solo a estas se corrige con ventaja. */
  readonly #dictPropias: Set<string>;
  readonly #N: number;
  /** Pieza del diccionario → las palabras que buscan sus reglas. */
  readonly #preguntas = new Map<string, string>();
  readonly #prefijos = new Map<string, string[]>();
  readonly #delGiro = new Map<string, boolean>();
  readonly #otroRamo = new Map<string, boolean>();
  readonly #homonimos = new Map<string, boolean>();
  readonly #ajenas = new Map<string, boolean>();
  readonly #variedades = new Map<string, boolean>();
  /** Nombre → refacciones de vehículo que se llaman así, sin más señas («Puertas de automotores»). */
  readonly #refacciones = new Map<string, Fila[]>();

  constructor(rows: readonly FilaCatalogo[], dict: readonly EntradaDiccionario[]) {
    /** Palabra escrita → su raíz neutra (vacía si no cuenta). */
    const raices = new Map<string, string>();
    const palabras = (texto: string): string[] => {
      const out = new Set<string>();
      for (const w of fold(texto).split(/[^a-z0-9]+/)) {
        let t = raices.get(w);
        if (t === undefined) raices.set(w, (t = neutro(toks(w, true)[0] ?? '')));
        if (t) out.add(t);
      }
      return [...out];
    };
    const util = (r: string) => !STOP.has(r);
    const comunes = new Map(NOMBRES_COMUNES);
    this.#rows = rows.map((r, i) => {
      const d = palabras(r[1]);
      const similares = [...(r[2] ? r[2].split(',') : []), ...(comunes.get(r[0]) ?? [])];
      const s = similares.length ? palabras(similares.join(', ')).filter((t) => !d.includes(t)) : [];
      const fam = r[0].slice(0, 4);
      const igual = plano(r[1]);
      const lit = literal(igual);
      agregar(this.#iguales, igual, i);
      // La descripción, sin sus aclaraciones entre paréntesis («Camisetas (t-shirts) para hombre»), y sus similares.
      const frases = new Map([[lit.t.join(' '), i]]);
      if (r[1].includes('(')) frases.set(literal(plano(r[1].replace(/\([^)]*\)/g, ' '))).t.join(' '), i);
      const nombres = nombresPrincipales(plano(r[1].replaceAll(',', ' y ')), util);
      const veces = new Map<string, number>();
      for (const x of similares) {
        const { t } = literal(plano(x));
        const f = t.join(' ');
        if (!frases.has(f)) frases.set(f, ~i);
        const suyos = nombresPrincipales(plano(x), util);
        // «Triplay» o «Celular o Smartphone»: la palabra sola ya es el nombre. Si no, la mitad de los similares debe repetirla.
        const solos = suyos.length === t.length;
        for (const w of solos ? suyos : suyos.slice(0, 1)) veces.set(w, solos ? Infinity : (veces.get(w) ?? 0) + 1);
      }
      const otros = [...veces].filter(([w, n]) => n >= Math.max(3, similares.length / 2) && (comunes.has(r[0]) || !nombres.includes(w))).map(([w]) => w);
      for (const w of otros) agregar(this.#otros, w, i);
      for (const [f, fila] of frases) if (f.includes(' ')) agregar(this.#frases, f, fila);
      if (lit.t.length === 1) agregar(this.#sueltas, lit.crudas[0] as string, i);
      return {
        code: r[0],
        desc: r[1],
        sim: r[2],
        mp: r[3],
        i,
        d,
        s,
        nombres,
        otros,
        literal: lit.t,
        niega: lit.t.some((w) => w === 'no' || w === 'sin'),
        giro: fam === '2517' || fam === '2518' ? 10 : FAMILIAS_AFINES.has(fam) ? 6 : 0,
      };
    });
    this.#N = this.#rows.length;
    // «Salmuera fresca o congelada»: lo que sigue a la «o» solo cuenta como nombre si en otra clave lo es.
    const primeros = new Set(this.#rows.map((r) => r.nombres[0]));
    for (const r of this.#rows) {
      if (r.nombres.length > 1) r.nombres = r.nombres.filter((t) => primeros.has(t));
      this.#byCode.set(r.code, r);
      for (const t of r.d) agregar(this.#idx, t, r.i);
      for (const t of r.s) agregar(this.#idx, t, r.i);
      for (const t of r.nombres) {
        this.#nombres.set(t, (this.#nombres.get(t) ?? 0) + 1);
        if (DE_VEHICULO.test(r.code)) agregar(this.#refacciones, t, r);
      }
    }
    // «A=B»: valen lo mismo; se repite un hueco para que compartan los puntos de la primera.
    const conocidos = new Map<string, string[]>();
    for (const p of PRODUCTOS_CONOCIDOS) {
      const lista = p.claves.map((c) => c.clave).filter((c) => this.#byCode.has(c));
      if (p.tipo === 'aproximada') this.#aproximadas.add(lista);
      this.#productos.set(lista, p);
      conocidos.set(p.id, lista);
    }
    const existentes = (claves: string) => {
      if (claves.startsWith('@')) return conocidos.get(claves.slice(1)) ?? [];
      const lista = claves.replace('?', '').split(' ').filter((c) => c.split('=').every((x) => this.#byCode.has(x)));
      if (claves.startsWith('?')) this.#aproximadas.add(lista);
      return lista;
    };
    for (const [nombres, claves, reglas] of [...PRODUCTOS_CONOCIDOS.map((p): Mercancia => [p.nombres, `@${p.id}`]), ...MERCANCIAS]) {
      const suyas = existentes(claves);
      const rr = (reglas ?? []).map(([re, c]): [RegExp, string[]] => [new RegExp(re), existentes(c)]).filter(([, c]) => c.length);
      if (!suyas.length && !rr.length) continue;
      for (const n of nombres.split('|')) {
        const marca = n.startsWith('*');
        const { t, crudas: enteras } = literal(plano(n));
        for (const w of enteras) this.#palabrasMercancia.add(w).add(neutro(w));
        const conocido = this.#productos.has(suyas);
        const delSat = marca || conocido || !suyas.length ? [] : this.#descritasAsi(t, enteras, suyas);
        const aGranel = marca || conocido || t.length > 1 || !suyas.length ? [] : (this.#sueltas.get(enteras[0] as string) ?? []).map((f) => (this.#rows[f] as Fila).code).filter((c) => MATERIA_PRIMA.test(c) && c.slice(0, 2) !== suyas[0]?.slice(0, 2) && !(suyas[0]?.startsWith('50') && c.startsWith('51')));
        agregar(this.#mercancias, t[0] as string, { t, claves: delSat.length ? [...delSat, ...suyas.filter((c) => !delSat.includes(c))] : suyas, reglas: aGranel.length ? [...rr, [PRESENTACION_INDUSTRIAL, aGranel]] : rr, marca });
      }
    }
    for (const ns of this.#mercancias.values()) ns.sort((a, b) => b.t.length - a.t.length);
    this.#keys = [...this.#idx.keys()].sort();
    this.#dict = dict.map((e) => ({
      kk: e.k.map((k) => toks(k)),
      rr: (e.r ?? []).map(([re, c]): [RegExp, string] => [new RegExp(re), c]),
      nn: e.n ? new RegExp(e.n) : null,
      d: e.d ?? [],
      x: e.x ?? [],
      eq: !!e.eq,
      dudosa: !!e.dudosa,
      m: !!e.m,
      v: !!e.v,
    }));
    for (const e of this.#dict) for (const [k] of e.kk) if (k && e.rr.length) this.#preguntas.set(neutro(k), `${this.#preguntas.get(neutro(k)) ?? ''} ${e.rr.map(([re]) => re.source).join(' ')}`);
    this.#dictPropias = new Set(this.#dict.flatMap((e) => (e.v ? [] : e.kk.flat())));
    for (const e of dict) if (!e.v) for (const [re] of e.r ?? []) for (const w of re.split('|')) if (/^[a-z]{4,}$/.test(w)) this.#dictPropias.add(stem(w));
    this.#dictStems = new Set([...this.#dictPropias, ...this.#dict.flatMap((e) => e.kk.flat())]);
    this.#correctora = new Correctora(this.#vocabulario(raices, dict));
  }

  /** Palabras a las que se puede corregir y qué tan comunes son como artículo. De paso llena `#escritas`. */
  #vocabulario(raices: ReadonlyMap<string, string>, dict: readonly EntradaDiccionario[]): Map<string, number> {
    const voc = new Map<string, number>();
    const agrega = (w: string, uso: number) => {
      this.#escritas.add(w);
      if (w.length >= 4 && /^[a-z]+$/.test(w) && uso >= (voc.get(w) ?? -1)) voc.set(w, uso);
    };
    const nombra = (raiz: string) => (this.#nombres.get(raiz) ?? 0) > 0;
    for (const lista of [STOP, KNOWN, BRAND, PROTEGIDAS, GENERICAS, AROMAS, ABBR.keys(), PALABRAS_DE_EMPAQUE]) for (const w of lista) this.#escritas.add(w);
    for (const w of [...STOP, ...BRAND]) if (w.length >= 5 || w === 'para') agrega(w, 0);
    for (const [w, raiz] of raices) if (!/\d/.test(w)) agrega(w, !raiz ? 0 : nombra(raiz) ? 0.2 : this.#esVariedad(raiz) ? -0.7 : 0);
    const comunes = new Set<string>();
    for (const e of dict) if (!e.v) for (const k of e.k) comunes.add(k.split(' ')[0] as string);
    for (const nombres of [...PRODUCTOS_CONOCIDOS.map((p) => p.nombres), ...MERCANCIAS.map(([n]) => n)]) for (const n of nombres.split('|')) if (!n.startsWith('*')) comunes.add(plano(n).split(' ')[0] as string);
    for (const e of dict) for (const k of e.k) for (const w of k.split(' ')) agrega(w, 0);
    for (const w of this.#palabrasMercancia) agrega(w, 0);
    for (const w of COLORES) agrega(w, 0);
    for (const w of `${COMUNES} ${TAMBIEN_SE_CORRIGE}`.split(/\s+/)) if (w.length >= 6) agrega(w, 0);
    // En singular y en plural, como los escriba la gente.
    for (const w of comunes) for (const x of [w, /[aeiou]$/.test(w) ? `${w}s` : /z$/.test(w) ? `${w.slice(0, -1)}ces` : `${w}es`]) agrega(x, 0.4);
    return voc;
  }

  /** ¿Está bien escrita o es una marca, una abreviatura conocida o una palabra en inglés? */
  #existe(w: string): boolean {
    if (this.#escritas.has(w) || esIngles(w)) return true;
    const t = stem(w);
    // «corrers» no es el plural de «correr».
    if (w.endsWith('s') && w.length === t.length + 1 && !/[aeiou]$/.test(t)) return false;
    if (this.#escritas.has(t) || this.#dictStems.has(t)) return true;
    const n = neutro(t);
    return this.#idx.has(n) || this.#palabrasMercancia.has(n);
  }

  /** Número de claves vigentes cargadas. */
  get size(): number {
    return this.#N;
  }

  /** Número de entradas del diccionario experto. */
  get dictSize(): number {
    return this.#dict.length;
  }

  /** Busca una clave exacta en el catálogo. */
  lookup(code: string): Clave | null {
    const r = this.#byCode.get(code);
    return r ? { code: r.code, desc: r.desc, sim: r.sim, mp: r.mp } : null;
  }

  #idf(t: string): number {
    return Math.log(this.#N / (1 + (this.#idx.get(t) ?? []).length));
  }

  #prefixKeys(q: string): string[] {
    const guardadas = this.#prefijos.get(q);
    if (guardadas) return guardadas;
    const out: string[] = [];
    if (q.length >= 4) {
      const keys = this.#keys;
      let lo = 0;
      let hi = keys.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if ((keys[m] as string) < q) lo = m + 1;
        else hi = m;
      }
      for (let i = lo; i < keys.length && (keys[i] as string).startsWith(q) && out.length < 40; i++) if (keys[i] !== q) out.push(keys[i] as string);
      for (let k = q.length - 1; k >= 5; k--) {
        const p = q.slice(0, k);
        if (this.#idx.has(p)) out.push(p);
      }
    }
    if (this.#prefijos.size >= MAX_PREFIJOS) this.#prefijos.clear();
    this.#prefijos.set(q, out);
    return out;
  }

  /** ¿La palabra existe en el catálogo (tal cual o como inicio de otra)? */
  #conocida(t: string): boolean {
    const n = neutro(t);
    return this.#idx.has(n) || this.#palabrasMercancia.has(n) || this.#prefixKeys(n).length > 0;
  }

  /**
   * Regla del diccionario que aplica. La pieza debe estar al inicio: antes solo
   * puede haber palabras que el catálogo no conoce (marcas), envases o palabras
   * que no nombran un artículo.
   */
  #matchDict(qt: string[], text: string, completo: string, vehiculo: boolean): Coincidencia | null {
    let best: { e: EntradaCompilada; pos: number; len: number; key: string[] } | null = null;
    let tope = 0;
    let desde: string | null = null;
    for (let utiles = 0; tope < qt.length; tope++) {
      const t = qt[tope] as string;
      if (!this.#conocida(t) && !this.#dictStems.has(t)) continue;
      if (++utiles > 3) break;
    }
    for (const e of this.#dict)
      for (const k of e.v && !vehiculo ? [] : e.kk) {
        if (!k.length || !k.every((s) => qt.includes(s))) continue;
        const pos = qt.indexOf(k[0] as string);
        if (pos >= tope || (best && (pos > best.pos || (pos === best.pos && k.length <= best.len)))) continue;
        if (e.nn && e.nn.test(e.m ? completo : (desde ??= this.#sinMarcaInicial(text)))) continue;
        best = { e, pos, len: k.length, key: k };
      }
    if (!best) return null;
    if (best.pos) {
      // «TOLUENO TAMBOR»: después de un nombre que no se conoce, el envase es el envase.
      if (best.len === 1 && ANTES_DE_LA_PIEZA.has(best.key[0] as string) && !MARCAS_VEHICULO.test(text)) return null;
      for (let i = 0; i < best.pos; i++) {
        const t = qt[i] as string;
        if (this.#nombraOtraCosa(t)) return null;
        // «DISOLVENTE PARA PINTURA» no es pintura, y «REMOLQUE DE DOS EJES» no es un eje.
        if (!ANTES_DE_LA_PIEZA.has(t) && this.#sueltas.has(t)) return null;
      }
    }
    const clave = best.key;
    if (best.e.v && clave.length === 1 && this.#enFraseDelCatalogo(neutro(clave[0] as string), text)) return null;
    const complemento = best.pos > 0 && this.#esComplemento(clave[0] as string, text);
    if (complemento && FLUIDO.test(best.e.d[0] ?? '')) return null;
    // «BOTA VAQUERA» o «TAPA PARA OLLA»: otra palabra dice que no es del ramo del diccionario.
    const deOtroRamo = clave.length === 1 && !best.e.v && this.#tieneOtroRamo(clave[0] as string) && !MARCAS_VEHICULO.test(text) && !qt.some((t) => CTX.has(t)) && qt.some((t) => !clave.includes(t) && !ENVASES.has(t) && !ANTES_DE_LA_PIEZA.has(t) && !GAMA.has(t) && this.#deOtroRamo(t));
    const codes: string[] = [];
    let ruled = false;
    for (const [re, c] of best.e.rr)
      if (re.test(best.e.m ? completo : text) && !codes.includes(c)) {
        codes.push(c);
        ruled = true;
      }
    if (deOtroRamo && !ruled) return null;
    for (const c of best.e.d) if (!codes.includes(c)) codes.push(c);
    // eq: sin regla que precise el tipo, las claves por defecto valen igual (p. ej. "FILTRO" a secas).
    const eq = !ruled && best.e.eq ? new Set(best.e.d) : null;
    return { key: best.key, codes, excl: new Set(best.e.x), eq, regla: ruled, dudosa: best.e.dudosa, vehiculo: best.e.v, complemento };
  }

  /** La palabra va tras «de» o «para» y antes hay otro artículo que no es un envase: «ENFRIADOR DE ACEITE». */
  #esComplemento(palabra: string, text: string): boolean {
    const { t, comp } = literal(plano(text));
    const i = t.indexOf(neutro(palabra));
    return i > 0 && !!comp[i] && t.slice(0, i).some((w) => !ENVASES.has(w) && !ANTES_DE_LA_PIEZA.has(w) && !GENERICAS.has(w) && !BRAND.has(w) && this.#esNombre(w));
  }

  /** La palabra es parte de una descripción del catálogo que el texto trae completa: «vidrio laminado», «inflador de airbag de rodilla». */
  #enFraseDelCatalogo(pieza: string, text: string): boolean {
    const { t } = literal(plano(text));
    const en = t.indexOf(pieza);
    for (let i = 0; i <= en; i++) for (let j = Math.max(en + 1, i + 2); j <= Math.min(t.length, i + 14); j++) if (this.#frases.get(t.slice(i, j).join(' '))?.some((f) => f >= 0)) return true;
    return false;
  }

  /**
   * La refacción de vehículo que se llama como la pieza, si el catálogo la tiene
   * sin más señas que las del texto: «puerta» es «Puertas de automotores», pero
   * «silla» no es «Silla de motocicleta».
   */
  #refaccionHomonima(pieza: string, qt: readonly string[], text: string): Coincidencia | null {
    const palabra = qt.find((t) => neutro(t) === pieza);
    if (!palabra || ENVASES.has(pieza)) return null;
    if (this.#enFraseDelCatalogo(pieza, text)) return null;
    const dichas = new Set(qt.map(neutro));
    const codes = (this.#refacciones.get(pieza) ?? [])
      .filter((r) => r.d.every((w) => r.nombres.includes(w) || CTX.has(w) || dichas.has(w)))
      .map((r) => ({ c: r.code, n: r.d.filter((w) => dichas.has(w)).length - (r.code.endsWith('00') ? 0.5 : 0) }))
      .sort((a, b) => b.n - a.n || (a.c < b.c ? -1 : 1))
      .slice(0, 3)
      .map((x) => x.c);
    return codes.length ? { key: [palabra], codes, excl: new Set(), eq: null, regla: false, dudosa: false, vehiculo: true, complemento: false } : null;
  }

  /** ¿Existe en otro ramo un artículo con el mismo nombre que la pieza del diccionario («Botas», «Cámaras»)? */
  #tieneOtroRamo(palabra: string): boolean {
    const t = neutro(palabra);
    let v = this.#homonimos.get(t);
    if (v === undefined) {
      v = (this.#idx.get(t) ?? []).some((i) => {
        const r = this.#rows[i] as Fila;
        return OTRO_RAMO.test(r.code) && r.nombres.includes(t);
      });
      this.#homonimos.set(t, v);
    }
    return v;
  }

  /** Palabra que el catálogo usa sobre todo en ropa, muebles, cocina, salud, cómputo o foto. */
  #deOtroRamo(palabra: string): boolean {
    const t = neutro(palabra);
    // El catálogo solo usa «tracto» en «tracto urinario»; en un texto de carga es el tractocamión.
    if (t === 'tracto') return false;
    let v = this.#otroRamo.get(t);
    if (v === undefined) {
      const filas = this.#idx.get(t) ?? [];
      v = filas.length > 0 && !this.#esVariedad(t) && filas.filter((i) => OTRO_RAMO.test((this.#rows[i] as Fila).code)).length >= filas.length * 0.75;
      this.#otroRamo.set(t, v);
    }
    return v;
  }

  /** El texto desde la primera palabra que el catálogo conoce como artículo o el diccionario usa: sin la marca del principio. */
  #sinMarcaInicial(text: string): string {
    for (const m of text.matchAll(/[a-z0-9]+/g)) {
      const t = stem(ABBR.get(m[0]) ?? m[0]);
      if (this.#dictStems.has(t) || this.#nombres.has(neutro(t))) return text.slice(m.index);
    }
    return text;
  }

  /**
   * La palabra nombra un artículo que no es del ramo del diccionario: la mayoría
   * de las claves con ese nombre son de consumo, muebles, salud o alimentos
   * («MESA CON SOPORTE» es una mesa; «BASE DE COMPRESOR» sigue siendo compresor).
   */
  #nombraOtraCosa(palabra: string): boolean {
    if (ANTES_DE_LA_PIEZA.has(palabra)) return false;
    const t = neutro(palabra);
    let v = this.#ajenas.get(t);
    if (v === undefined) {
      const claves = (this.#idx.get(t) ?? []).map((i) => this.#rows[i] as Fila).filter((r) => r.nombres.includes(t));
      v = claves.length > 0 && claves.filter((r) => CARGA_GENERAL.test(r.code)).length >= claves.length * 0.6;
      this.#ajenas.set(t, v);
    }
    return v;
  }

  /**
   * Faltas de ortografía del texto: palabra escrita → palabra correcta, con lo
   * segura que es. Solo cambia palabras que no existen. Lo que se exige depende
   * de dónde está la palabra:
   * - es el artículo («SANDAIAS DE PLÁSTICO», «TORNILOS»): basta que una opción sea clara;
   * - más adelante se nombra otro artículo («COMDOR 6 SILLAS»): un poco más;
   * - justo después viene un artículo («ZURBENTA LECHE»): suele ser una marca, así
   *   que solo si suena igual o el resto del texto lo confirma;
   * - después del artículo («LECHE EN POVO»): si el catálogo usa las dos juntas o,
   *   sin eso, si es muy clara. Tras «de» o «para» no va una marca: basta que sea clara.
   */
  #corregir(text: string): Map<string, { w: string; seguridad: number }> {
    const cambios = new Map<string, { w: string; seguridad: number }>();
    const ws = [...text.replace(CODIGO, (m) => ' '.repeat(m.length)).matchAll(/[a-z0-9]+/g)].map((m) => ({ w: m[0], i: m.index }));
    const malas = ws.map(({ w, i }) => w.length >= 4 && !/\d/.test(w) && !this.#existe(w) && !/\d[-/.]?$/.test(text.slice(Math.max(0, i - 2), i)) && !/^[-/.]?\d/.test(text.slice(i + w.length, i + w.length + 2)));
    if (!malas.includes(true)) return cambios;
    const raiz = ws.map(({ w }, k) => (malas[k] || /\d/.test(w) || STOP.has(w) || BRAND.has(w) || PROTEGIDAS.has(w) ? '' : neutro(stem(ABBR.get(w) ?? w))));
    const nombra = raiz.map((t) => !!t && this.#esNombre(t) && !GENERICAS.has(t) && !this.#esVariedad(t));
    const enlace = (k: number) => /^(?:de|del|para|con|sin|en|y|o|p|c|tipo|marca)$/.test(ws[k]?.w ?? '');
    let hayArticulo = false;
    ws.forEach(({ w }, k) => {
      if (!malas[k]) {
        if (nombra[k] && !ENVASES.has(raiz[k] as string)) hayArticulo = true;
        return;
      }
      const opciones = this.#correctora.opciones(w);
      if (!opciones.length) return;
      const otroDespues = nombra.some((n, j) => n && j > k + 1 && !enlace(j - 1));
      const lugar = hayArticulo ? (/^(?:de|del|para)$/.test(ws[k - 1]?.w ?? '') ? 'complemento' : 'despues') : nombra[k + 1] ? 'marca' : enlace(k + 1) || !otroDespues ? 'articulo' : 'incierta';
      // De una posible marca solo confirma lo que sigue: «CEPIYO DENTAL».
      const cerca = raiz.filter((t, j) => t && j !== k && !GENERICAS.has(t) && (lugar !== 'marca' || j === k + 1));
      let mejor: { o: Correccion; f: number; con: boolean } | null = null;
      let segunda = -Infinity;
      for (const o of opciones) {
        const n = neutro(stem(ABBR.get(o.w) ?? o.w));
        if (mejor && n === neutro(stem(mejor.o.w))) continue;
        const con = this.#vanJuntas(o.w, n, cerca);
        // El artículo debe ser una palabra que nombre alguno.
        const f = o.fuerza + (con ? (lugar === 'marca' && w.length < 7 ? 0.7 : 1) * FUERZA_CONTEXTO : 0) + (o.w === 'para' ? 1 : 0) - (!hayArticulo && !this.#esNombre(n) && !STOP.has(o.w) && !BRAND.has(o.w) ? 0.5 : 0);
        if (!mejor || f > mejor.f) {
          segunda = mejor?.f ?? -Infinity;
          mejor = { o, f, con };
        } else if (f > segunda) segunda = f;
      }
      if (!mejor) return;
      const duda = mejor.f - segunda < VENTAJA_CLARA;
      if (mejor.f < FUERZA[lugar] + (duda ? 0.3 : 0) || (lugar === 'despues' && !mejor.con && (duda || mejor.f < FUERZA_SIN_CONTEXTO))) return;
      const seguridad = (lugar === 'marca' && !mejor.con ? 0.85 : mejor.f >= 3 ? 0.97 : mejor.f >= 2.3 ? 0.92 : mejor.f >= 1.7 ? 0.85 : 0.7) * (duda ? DUDA_ENTRE_DOS : 1);
      cambios.set(w, { w: mejor.o.w, seguridad });
      if (!hayArticulo && this.#esNombre(neutro(stem(mejor.o.w))) && !ENVASES.has(neutro(stem(mejor.o.w)))) hayArticulo = true;
    });
    return cambios;
  }

  /**
   * Separa lo que se escribió pegado («Cajade», «demortero», «llantapara») y
   * escribe bien el empaque del principio («caga de», «uacal de»). Solo toca
   * palabras que no existen.
   */
  #separar(texto: string): string {
    const ws = texto.replace(/ {2,}/g, ' ').split(/([^a-z0-9]+)/);
    let previa = '';
    let inicio = true;
    let cambio = false;
    for (let k = 0; k < ws.length; k += 2) {
      const w = ws[k] as string;
      if (!w) continue;
      if (/\d/.test(w)) {
        previa = '';
        continue;
      }
      let nueva: string | undefined;
      const sigue = ws[k + 2] ?? '';
      const medida = k > 1 && /^[\d.,/]*\d$/.test(ws[k - 2] ?? '') && w.length >= 5 && !this.#existe(w) ? this.#correctora.suena(w) : undefined;
      if (medida && UNIDADES.has(medida)) nueva = medida;
      else if (ENLACE_DOBLE.test(w) && !STOP.has(w)) nueva = w.replace(/(.)\1+/g, '$1');
      else if (!this.#existe(w)) {
        if (inicio || previa === 'de') {
          // «Bolsa seyada de», «caja mazter de».
          nueva = separaEmpaque(w) ?? (/^(?:d+e+l?|con|d)$/.test(sigue) || /^de[a-z]/.test(sigue) || /^(?:de|del|con|d)$/.test(ws[k + 4] ?? '') ? empaqueDe(w) : undefined);
        }
        // Solo donde va el artículo; «LUX», «KAL» o «PAM» son marcas.
        if (!nueva && w.length <= 5 && (inicio || /^(?:de|la)$/.test(previa)) && !/[xk]|m$/.test(w)) nueva = palabraCorta(w);
        // «ABCDE-19» es un número de parte.
        if (!nueva && w.length >= 5 && !(/^[-/.]$/.test(ws[k + 1] ?? '') && /^\d/.test(sigue))) nueva = this.#despegar(w, !!previa, PALABRAS_DE_EMPAQUE.has(previa) || (inicio && /^(?:master|sellada)$/.test(previa)), !!sigue);
      }
      if (nueva) {
        ws[k] = nueva;
        cambio = true;
      }
      const ultima = (nueva ?? w).split(' ').at(-1) as string;
      if (inicio && !PALABRAS_DE_EMPAQUE.has((nueva ?? w).split(' ')[0] as string)) inicio = false;
      if (previa && previa !== 'de' && !/^(?:master|sellada)$/.test(previa)) inicio = false;
      previa = ultima;
    }
    let text = cambio ? ws.join('') : texto.replace(/ {2,}/g, ' ');
    for (const [mal, bien] of CONFUNDIDAS) text = text.replace(mal, bien);
    return text.replace(/\b(de|del|para|con)(?:\s+\1)+\b/g, '$1');
  }

  /** La palabra bien escrita: ella misma si existe, o la que suena igual. */
  #comoSuena(w: string): string | undefined {
    return this.#existe(w) ? w : w.length >= 4 ? this.#correctora.suena(w) : undefined;
  }

  /** Dos palabras pegadas, ya separadas; nada si parece una sola mal escrita. */
  #despegar(w: string, tras: boolean, trasEmpaque: boolean, sigue: boolean): string | undefined {
    if (this.#correctora.suena(w)) return undefined;
    const clara = (this.#correctora.opciones(w)[0]?.fuerza ?? 0) >= 1.6;
    if (tras) {
      const m = /^(?:d(?=de))?(de|del|para|con|en)(.{3,})$/.exec(w);
      if (m) {
        const resto = m[2] as string;
        // «Degaz», «deuvva».
        const corta = resto.length <= 5 && !this.#existe(resto) ? palabraCorta(resto) : undefined;
        if (corta) return `${m[1]} ${corta}`;
        const partida = resto.length >= 7 && !this.#comoSuena(resto) ? this.#despegar(resto, false, false, false) : undefined;
        if (partida) return `${m[1]} ${partida}`;
        if (this.#comoSuena(resto) || (!clara && resto.length >= 5 && (trasEmpaque || (this.#correctora.opciones(resto)[0]?.fuerza ?? 0) >= 1.6))) return `${m[1]} ${resto}`;
      }
    }
    if (sigue) {
      const m = /^(.{3,}?)(de|del|para|con|en)$/.exec(w);
      if (m && this.#comoSuena(m[1] as string)) return `${m[1]} ${m[2]}`;
    }
    if (clara) return undefined;
    let mejor: string | undefined;
    let corta = 0;
    for (let i = 3; i <= w.length - 3; i++) {
      const a = w.slice(0, i);
      const b = w.slice(i);
      const menor = Math.min(i, w.length - i);
      if (menor <= corta || (i < 4 && !CORTAS.has(a)) || (b.length < 4 && !CORTAS.has(b))) continue;
      const x = this.#comoSuena(a);
      const y = x && this.#comoSuena(b);
      // Al menos una nombra algo o las dos son largas: dos sílabas de una marca no.
      if (!x || !y || !(menor >= 6 || this.#esNombre(neutro(stem(x))) || this.#esNombre(neutro(stem(y))))) continue;
      mejor = `${a} ${b}`;
      corta = menor;
    }
    return mejor;
  }

  /**
   * «EMPAQUE de PRODUCTO» es el producto: quita el empaque, salvo que lo que
   * sigue sea de qué está hecho o para qué sirve («tarima de madera», «tambor de
   * freno») o que el catálogo tenga ese artículo con ese nombre.
   */
  #sinEmpaque(texto: string): string {
    let text = texto;
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      const m = /^[^a-z0-9]*(?:\d+(?:[.,/]\d+)?\s*(?:x\s*)?)*/.exec(text) as RegExpExecArray;
      const ws = [...text.slice(m[0].length).matchAll(/[a-z0-9]+/g)].map((x) => ({ w: x[0], i: x.index + m[0].length }));
      const e = empaqueAlInicio(ws.map((x) => x.w));
      if (!e) break;
      let k = e.palabras.length;
      // «COSTAL 50 KG DE», «PAQUETE CON 12 LATAS DE»: la cantidad no dice qué es.
      const conMedida = /^[^a-z0-9]*(?:(?:de|con|c|x)\b[^a-z0-9]*)?\d+(?:[.,]\d+)?\s*(?:kgs?|kilos?|grs?|g|lbs?|lts?|l|litros?|ml|gal|toneladas?|tons?|pzas?|piezas?|unidades)?\b/.exec(text.slice((ws[k - 1] as { w: string; i: number }).i + (ws[k - 1] as { w: string }).w.length));
      const desde = (ws[e.palabras.length - 1] as { w: string; i: number }).i + (ws[e.palabras.length - 1] as { w: string }).w.length + (conMedida?.[0].length ?? 0);
      while (ws[k] && (ws[k] as { i: number }).i < desde) k++;
      const enlace = ws[k]?.w ?? '';
      if (!enlace) break;
      const hayDe = /^(?:de|del|d)$/.test(enlace);
      const hayCon = enlace === 'con';
      if (hayDe || hayCon) k++;
      while (/^(?:la|el|los|las)$/.test(ws[k]?.w ?? '')) k++;
      const x = ws[k];
      if (!x || /\d/.test(x.w)) break;
      const raiz = (w: string) => neutro(stem(w));
      const palabra = this.#comoSuena(x.w) ?? x.w;
      const r = raiz(palabra);
      const resto = text.slice(x.i);
      const contenido = conMedida && !hayDe && !hayCon && empaqueAlInicio([x.w]);
      if (!hayDe && !contenido && !(conMedida && this.#esArticulo(palabra)) && !((hayCon || SIN_DE.has(stem(e.palabras[0] as string))) && this.#esArticulo(palabra) && !CON_ESTO.test(x.w))) break;
      const sena = resto.slice(x.w.length).trimStart().replace(/[a-z]{5,}/g, (w) => this.#comoSuena(w) ?? w);
      // «Bolsa camiseta» es una bolsa; «bolsa de camiseta redonda» trae camisetas.
      const ropa = hayDe && /^(?:camiseta|playera)$/.test(r);
      const esProducto = SENA_DE_PRODUCTO.test(sena);
      if ((e.suyo.has(stem(palabra)) || e.suyo.has(r) || e.suyo.has(palabra)) && !ropa && !esProducto) break;
      const base = raiz(e.palabras[0] as string);
      const siguientes = literal(plano(resto).replace(/[a-z]{4,}/g, (w) => this.#comoSuena(w) ?? this.#correctora.opciones(w)[0]?.w ?? w)).t;
      // «PAQUETES DE MUEBLES PARA RECEPCIÓN», «CONTENEDORES DE SUCCIÓN PARA USO MÉDICO»: así lo describe el catálogo.
      let frase = base;
      if (siguientes.slice(0, 13).some((w, j) => (frase += ` ${w}`) && j > 0 && this.#frases.get(frase)?.some((f) => f >= 0))) break;
      // «JUEGO DE MESA», «BOLSA DE BASURA», «PACA DE ROPA USADA»: es un artículo; «JUEGO DE MESA DE COMEDOR» no.
      if (!ropa && !esProducto && this.#mercancias.get(base)?.some((n) => n.t.length > 1 && n.t.slice(1).every((w, j) => siguientes[j] === w) && !new RegExp(`^(?:[^a-z0-9]*[a-z0-9]+){${n.t.length - 1}} de\\b`).test(resto))) break;
      if (this.#dict.some((d) => d.kk.some((t) => t.length > 1 && neutro(t[0] as string) === base && t.slice(1).every((w, j) => siguientes[j] === neutro(w))))) break;
      text = resto;
    }
    return text;
  }

  /** Palabra que casi siempre nombra un artículo: ni adjetivo, ni marca, ni «general». */
  #esArticulo(w: string): boolean {
    const t = stem(ABBR.get(w) ?? w);
    return neutro(t) === t && !STOP.has(w) && !BRAND.has(w) && !PROTEGIDAS.has(w) && !GENERICAS.has(t) && !ENVASES.has(t) && (this.#esNombre(t) || this.#dictPropias.has(t));
  }

  /** Quita el ramo del nombre de una empresa y las palabras sueltas de empaque u operación (ver ruido.ts). */
  #sinRuido(texto: string): string {
    let text = texto;
    const resto = text.replace(TRAMITE, '');
    if (resto !== text && resto.split(/[^a-z]+/).some((w) => this.#esArticulo(w))) text = resto;
    const ws = [...text.matchAll(/[a-z0-9]+/g)].map((m) => ({ w: m[0], i: m.index, t: neutro(stem(ABBR.get(m[0]) ?? m[0])) }));
    const enlace = (k: number) => /^(?:de|del|para|p|con|en|sin|y|o)$/.test(ws[k]?.w ?? '');
    const primera = ws[0];
    // «GRUPO BARCEL PAPAS FRITAS».
    if (primera?.w === 'grupo' && ws[2] && PROTEGIDAS.has(ws[1]?.w ?? '') && !enlace(2)) return this.#sinSueltas(text.slice(ws[2].i), ws.slice(2).map((x) => ({ ...x, i: x.i - (ws[2] as { i: number }).i })), enlace, 2);
    // «MUEBLES PRECIOSOS CAMAS», «GRUPO BIMBO PAN»: es la empresa; el artículo viene después.
    if (primera && RAMOS.has(primera.w) && this.#esNombre(primera.t) && ws.length > 2 && ws[1]?.w !== 'electrogeno' && !this.#vanJuntas(primera.w, primera.t, [ws[1]?.t ?? ''])) {
      let j = 1;
      while (j < 4 && ws[j] && !enlace(j) && !this.#esNombre((ws[j] as { t: string }).t)) j++;
      if (j < 4 && this.#esArticulo(ws[j]?.w ?? '')) return this.#sinSueltas(text.slice(ws[j]?.i), ws.slice(j).map((x) => ({ ...x, i: x.i - (ws[j]?.i ?? 0) })), enlace, j);
    }
    // «CREMA DE HIDROCORTISONA».
    if (primera && PRESENTACIONES.has(primera.t) && ws[1]?.w === 'de' && this.#esSustancia(ws[2]?.w ?? '') && !this.#frases.has(`${primera.t} ${ws[2]?.t}`)) return text.slice(ws[2]?.i);
    return this.#sinSueltas(text, ws, enlace, 0);
  }

  /** Es, sola, una medicina del catálogo. */
  #esSustancia(w: string): boolean {
    return !!this.#sueltas.get(stem(w))?.some((f) => (this.#rows[f] as Fila).code.startsWith('51'));
  }

  /** «ACETAZOLAMIDA TIRA 10»: después del artículo, la tira es el empaque, y después de una sustancia, la crema es su presentación. «TIRA REACTIVA» y «PAPEL CARTA» se quedan. */
  #sinSueltas(text: string, ws: readonly { w: string; i: number; t: string }[], enlace: (k: number) => boolean, desde: number): string {
    let hayArticulo = false;
    let medicina = false;
    let out = text;
    ws.forEach(({ w, i, t }, k) => {
      if ((OPERACION.has(w) || (medicina && PRESENTACIONES.has(t))) && hayArticulo && !enlace(k - 1 + desde)) {
        const antes = ws[k - 1]?.t ?? '';
        const despues = ws[k + 1]?.t ?? '';
        const juntas = (a: string, b: string) => this.#frases.has(`${a} ${b}`) || !!this.#mercancias.get(a)?.some((n) => n.t[1] === b);
        // Se cambia por espacios para no mover las demás.
        if (!juntas(antes, t) && !juntas(t, antes) && !juntas(t, despues)) out = out.slice(0, i) + ' '.repeat(w.length) + out.slice(i + w.length);
      } else if (this.#esNombre(t) && !ENVASES.has(t) && !GENERICAS.has(t)) {
        // «HIDROCORTISONA CREMA»: el artículo es la sustancia; la crema es cómo viene.
        if (!hayArticulo) medicina = this.#esSustancia(w);
        hayArticulo = true;
      }
    });
    return out;
  }

  /** ¿Alguna clave o nombre común usa la palabra junto con otra del texto? */
  #vanJuntas(w: string, raiz: string, otras: readonly string[]): boolean {
    if (!otras.length) return false;
    for (const i of STOP.has(w) || BRAND.has(w) ? [] : (this.#idx.get(raiz) ?? [])) {
      const r = this.#rows[i] as Fila;
      if (otras.some((t) => t !== raiz && (r.literal.includes(t) || r.s.includes(t)))) return true;
    }
    // «ADITIVO PARA DISEL»: la regla del aditivo pregunta por el diésel.
    if (otras.some((t) => t !== raiz && this.#preguntas.get(t)?.includes(w))) return true;
    for (const t of [raiz, ...otras]) for (const n of this.#mercancias.get(t) ?? []) if (n.t.length > 1 && n.t.includes(raiz) && n.t.some((x) => x !== raiz && otras.includes(x))) return true;
    return false;
  }

  /** Filas cuya descripción, o uno de sus nombres similares (`~i`), es esta palabra. */
  #deUnaPalabra(cruda: string, w: string): number[] | undefined {
    const propias = this.#sueltas.get(cruda);
    const otras = this.#otros.get(w);
    return otras ? [...(propias ?? []), ...otras.map((i) => ~i)] : propias;
  }

  /** Descripciones del catálogo escritas completas dentro del texto, con sus puntos por fila. */
  #frasesEn(textoPlano: string, pieza: string): { frases: Map<number, Frase>; palabras: Set<string> } {
    const { t, crudas, comp } = literal(textoPlano);
    const frases = new Map<number, Frase>();
    const n = Math.min(t.length, MAX_PALABRAS_FRASE);
    const inicio = Math.max(0, t.indexOf(pieza));
    let nombresAntes = 0;
    for (let i = 0; i < n; i++) {
      let frase = '';
      let k = 0;
      for (let j = i; j < Math.min(n, i + 14); j++) {
        const w = t[j] as string;
        frase = frase ? `${frase} ${w}` : w;
        k++;
        const filas = k === 1 ? this.#deUnaPalabra(crudas[i] as string, w) : this.#frases.get(frase);
        if (!filas) continue;
        // Vale más si es todo el texto («triplay», «alimento para ganado»).
        let puntos = (k < n ? (PUNTOS_FRASE[Math.min(k, 4)] as number) : k === 1 ? 14 : 30) - 6 * Math.min(3, nombresAntes);
        // Lejos del inicio suele ser ruido comercial («SOFÁ DE TRES PLAZAS … CAJA FUERTE»).
        puntos -= Math.min(10, 2 * Math.max(0, i - inicio - 2));
        if (comp[i] && i !== inicio) puntos *= 0.3;
        // «CAJA DE JERINGAS»: la caja es el envase.
        if (k === 1 && i !== inicio && ENVASES.has(frase)) continue;
        for (const f of filas) {
          const similar = f < 0;
          const fila = similar ? ~f : f;
          // «COLCHONES MX SOFÁ»: que su nombre también esté en los similares solo cuenta si es todo el texto.
          if (similar && k === 1 && n > 1 && (this.#rows[fila] as Fila).nombres.includes(w)) continue;
          if ((frases.get(fila)?.puntos ?? -1) < Math.max(0, puntos)) frases.set(fila, { i, puntos: Math.max(0, puntos), k, similar });
        }
      }
      if (i >= inicio && this.#esNombre(t[i] as string)) nombresAntes++;
    }
    return { frases, palabras: new Set(t) };
  }

  /**
   * Clasifica una descripción de artículo.
   * @param name Descripción libre (marcas, números de parte y medidas se ignoran).
   * @param limit Máximo de candidatas a devolver.
   * @param force Clave(s) que deben evaluarse aunque no salgan por texto (p. ej. la clave actual del artículo).
   * @param confirmaciones Confirmaciones de la persona (opcional). Sin ellas o vacías, el resultado es el mismo que sin esta señal.
   * @param uso Nombre de uno de los `general.usos` del mismo texto: deja solo las claves de esa familia (las del uso van en `force`).
   * @param ver Recibe las señales con las que se calcula el porcentaje (lo usa scripts/calibrar.ts).
   */
  classify(name: string, limit = 8, force?: string | readonly string[], confirmaciones?: IndiceConfirmaciones, ver?: (lecturas: readonly Puntuada[]) => void, uso?: string): Resultado {
    const leida = this.#leer(name);
    const { qt, fixes, dm, head, text, completo, merc, seguridad, soloEmpaque } = leida;
    const conf = confirmaciones?.size ? confirmaciones : null;
    const existe = (c: string) => this.#byCode.has(c);
    const ex = conf ? conf.exacta(name, qt, existe) : null;
    const extra: Pick<Resultado, 'confirmada' | 'confirmadaIgnorada' | 'producto' | 'aproximada' | 'general'> = {};
    if (ex?.aplicada) extra.confirmada = ex.aplicada;
    if (ex?.ignorada) extra.confirmadaIgnorada = ex.ignorada;
    const iguales = new Set(this.#iguales.get(plano(completo)) ?? []);
    if (!qt.length && !iguales.size) {
      const r = ex?.aplicada ? this.#byCode.get(ex.aplicada.clave) : undefined;
      return { tokens: [], head: [], dict: false, list: r && ex?.aplicada ? [this.#confirmadaSinLectura(r, ex.aplicada)] : [], fixes, ...extra, ...(r ? {} : this.#sinNombrar(name, leida)) };
    }

    // Palabras del texto (neutras) y con qué palabras del catálogo coincide cada una: 1 igual, 0.7 misma raíz.
    const q = qt.map(neutro);
    const unicas = [...new Set(q)];
    // «corrugada» acompaña a otra palabra; «Corrugado» es un artículo.
    const cabeza = head.map(neutro);
    // La pieza no es un adjetivo aunque termine como uno («lámina»).
    // Tampoco si así, en femenino, es una descripción del catálogo («Hidrocortisona»).
    const adjetivo = unicas.map((t) => !qt.includes(t) && !(merc && cabeza.includes(t)) && !this.#sueltas.has(qt[q.indexOf(t)] as string));
    const peso = new Map<string, [indice: number, peso: number][]>();
    const cand = new Set<number>(iguales);
    const conocida: boolean[] = [];
    unicas.forEach((t, k) => {
      const directas = this.#idx.get(t);
      let hay = !!directas;
      if (directas) {
        agregar(peso, t, [k, 1] as [number, number]);
        for (const i of directas) cand.add(i);
      }
      // Un nombre de variedad («rosal cool water», «aguacate simmond») no sirve como raíz de otra palabra.
      for (const p of this.#prefixKeys(t)) {
        if (this.#esVariedad(p)) continue;
        hay = true;
        if (t.length >= 5 && p.length >= 5) agregar(peso, p, [k, 0.7] as [number, number]);
        for (const i of this.#idx.get(p) as number[]) cand.add(i);
      }
      conocida.push(hay);
    });
    const textoPlano = plano(text);
    const { frases, palabras } = this.#frasesEn(textoPlano, cabeza[0] ?? '');
    for (const i of frases.keys()) cand.add(i);

    const dcodes = dm ? dm.codes : [];
    const forced = aLista(force);
    // Confirmaciones: la clave de la misma descripción y las de descripciones parecidas siempre se evalúan.
    const exacta = ex?.aplicada?.clave ?? null;
    const parecidas = new Map<string, ConfirmacionParecida>();
    if (conf) for (const p of conf.parecidas(qt, head, existe)) parecidas.set(p.clave, p);
    const mgrupos = merc ? merc.claves.map((c) => c.split('=')) : [];
    const mcodes = mgrupos.flat();
    for (const c of [...dcodes, ...mcodes, ...forced, ...(exacta ? [exacta] : []), ...parecidas.keys()]) {
      const r = this.#byCode.get(c);
      if (r) cand.add(r.i);
    }

    const enCabeza = unicas.map((t) => cabeza.includes(t));
    // Una palabra que el catálogo no conoce (marca, código) no dice nada a favor ni en contra de ninguna clave.
    const idf = unicas.map((t, k) => (conocida[k] || dm ? this.#idf(t) : 0));
    const veces = unicas.map((t) => q.filter((x) => x === t).length);
    let wOtras = 0;
    unicas.forEach((_, k) => {
      if (!enCabeza[k]) wOtras += (idf[k] as number) * (veces[k] as number);
    });
    /** Penalización por posición de cada palabra como nombre del artículo: 0 la pieza, más mientras más lejos. */
    const lejos = this.#posiciones(unicas, cabeza, text);
    const autotransporte = !!dm || unicas.some((t) => CTX.has(t)) || MARCAS_VEHICULO.test(text);
    const niega = palabras.has('no') || palabras.has('sin');
    const conGiro = autotransporte || this.#esDelGiro(cabeza[0] ?? '');
    // «leche en polvo» dice más que «leche»: la descripción larga del catálogo pesa más que el nombre común.
    const masPreciso = !!merc && ([...frases.values()].some((f) => f.i === merc.i && f.k > merc.t.length && f.puntos >= 10) || this.#hayMasPrecisa(merc, mcodes, unicas));
    const equipoPedido = unicas.some((t) => EQUIPO.has(t));

    const n = unicas.length;
    const mejor = new Float64Array(n);
    const enDesc = new Uint8Array(n);
    let lista: Evaluada[] = [];
    for (const i of cand) {
      const r = this.#rows[i] as Fila;
      mejor.fill(0);
      enDesc.fill(0);
      let cubiertas = 0;
      for (const x of r.d) {
        const p = peso.get(x);
        if (p) {
          cubiertas++;
          for (const [k, w] of p) {
            if (w > (mejor[k] as number)) mejor[k] = w;
            if (w === 1) enDesc[k] = 1;
          }
        } else if (autotransporte && CTX.has(x)) cubiertas++;
      }
      for (const x of r.s) for (const [k, w] of peso.get(x) ?? []) if (w > (mejor[k] as number)) mejor[k] = w;

      const di = dcodes.indexOf(r.code);
      const mi = mgrupos.findIndex((g) => g.includes(r.code));
      const isEq = !!dm?.eq?.has(r.code);
      const frase = frases.get(i);
      const excluida = !!dm?.excl.has(r.code);
      let H = 0;
      let todasDesc = true;
      let todas = true;
      let algo = true;
      for (let k = 0; k < n; k++)
        if (enCabeza[k]) {
          if (!enDesc[k]) todasDesc = false;
          if (mejor[k] !== 1) todas = false;
          if (!mejor[k]) algo = false;
        }
      if (todasDesc) H = 40;
      else if (todas) H = 32;
      else if (algo) H = 26;
      // La descripción completa está en el texto y dice más que la regla del diccionario: «llanta de motocicleta».
      // Si una regla ya precisó el tipo por contexto, hace falta una frase más larga para contradecirla.
      const literalGana = !!frase && !excluida && di < 0 && H >= 26 && frase.puntos >= 10 && frase.k > (dm ? dm.key.length + (dm.regla ? 1 : 0) : 0) && !(dm && frase.k < 3 && ANTES_DE_LA_PIEZA.has(r.literal[0] as string)) && !(dm && OTRO_RAMO.test(r.code) && r.d.every((t) => this.#dictPropias.has(t)));
      const literalDic = !!frase && !frase.similar && di > 0 && !isEq && frase.k > 1 && frase.puntos >= 10;
      let P = 0;
      const why: string[] = [];
      let sinNombre = false;
      if (dm) {
        if (di >= 0) H = Math.max(H, di === 0 || isEq || literalDic ? 40 : 34);
        else if (!literalGana) H = Math.round(H * 0.6);
      } else {
        let cerca = Infinity;
        for (const x of r.nombres) for (const [k, w] of peso.get(x) ?? []) cerca = Math.min(cerca, (lejos[k] as number) + (w === 1 ? 0 : 5) + (adjetivo[k] ? 14 : 0));
        for (const x of r.otros) for (const [k, w] of peso.get(x) ?? []) if (w === 1) cerca = Math.min(cerca, (lejos[k] as number) + (adjetivo[k] ? 14 : 0));
        // Un nombre similar completo también es su nombre («Tarimas de plástico» por «Pallets plásticos»).
        if (cerca === Infinity && frase && frase.puntos >= 10) cerca = 3;
        if (mi >= 0 || (merc && frase && frase.i === merc.i && frase.k > merc.t.length)) cerca = 0;
        if (cerca < Infinity) H = Math.max(14, 40 - cerca);
        else {
          P -= 12;
          sinNombre = !frase;
          why.push('Su nombre principal no aparece en tu texto');
          if (!equipoPedido && r.nombres.some((x) => EQUIPO.has(x))) {
            P -= 6;
            why.push('Es un equipo o envase, no el producto');
          }
        }
      }
      if (merc && !merc.marca && mi < 0 && !(mejor[unicas.indexOf(cabeza[0] ?? '')] ?? 0)) {
        P -= OTRA_COSA;
        why.push('Nombra otra cosa del texto, no el artículo');
      }
      if (!dm && r.niega && !niega) {
        P -= 8;
        why.push('Dice «no» o «sin» y tu texto no');
      }
      let m = 0;
      for (let k = 0; k < n; k++) if (!enCabeza[k]) m += (idf[k] as number) * (veces[k] as number) * (mejor[k] as number);
      const ratio = wOtras ? m / wOtras : 1;
      const T = H ? 20 * (0.4 + 0.6 * ratio) : 10 * ratio;
      const cov = r.d.length ? cubiertas / r.d.length : 0;
      let lit = 0;
      for (const w of r.literal) if (palabras.has(w)) lit++;
      const covLit = r.literal.length ? lit / r.literal.length : 0;
      // Que el SAT describa con otras palabras lo que la gente llama «tenis» no resta.
      const C = dm ? 10 * cov : Math.max(5 * cov + 5 * covLit, mi === 0 && !masPreciso ? COBERTURA_MERCANCIA : 0);
      const X = conGiro ? r.giro : Math.round(r.giro * 0.3);
      const D = mi >= 0 ? (masPreciso ? 0 : (PESO_MERCANCIA[mi] ?? 8)) : di < 0 ? 0 : isEq || literalDic ? 25 : (PESO_DICCIONARIO[di] ?? 9);
      const L = iguales.has(i) ? 30 : merc?.producto && mi !== 0 ? 0 : merc?.regla && mi !== 0 && frase?.k === 1 && frase.i === merc.i && r.code.slice(0, 6) !== mcodes[0]?.slice(0, 6) ? 0 : literalDic ? 6 : frase && !dm ? Math.max(0, frase.puntos) : literalGana ? frase.puntos + 10 : 0;
      const parecida = r.code === exacta ? undefined : parecidas.get(r.code);
      const S = r.code === exacta ? BONO_EXACTA : (parecida?.bono ?? 0);
      if (excluida) {
        P -= 45;
        why.push('Excluida: otra cosa con el mismo nombre');
      }
      if (r.code.endsWith('00')) P -= 3;
      // Como en el original con su historial: lo que confirmaste no se castiga por familia.
      if (autotransporte && di < 0 && mi < 0 && !L && !S && FAMILIAS_AJENAS.test(r.code)) {
        P -= 12;
        why.push('Familia ajena a refacciones');
      }
      if (!D && !L && r.mp === '1') P -= 8;
      if (!D && !L && r.mp === '0,1') P -= 4;
      const total = H + T + C + X + D + L + S + P;
      const puntos = Math.max(1, Math.min(99, Math.round(total)));
      const igual = iguales.has(i);
      // Las claves forzadas y las que tienen una confirmación (misma descripción o parecida) siempre se listan.
      const pedida = !!S || forced.includes(r.code);
      if (H + D < 20 && puntos < 35 && !pedida && !igual) continue;
      if (!dm && !L && !pedida && H < 26 && cov < 0.5) continue;
      lista.push({ r, H, T, C, X, D, P, L, S, why, puntos, orden: igual ? 1000 : dm ? Math.round(total) : total, covLit, cov, igual, sinNombre, textual: !!frase && ` ${textoPlano} `.includes(` ${plano(r.desc)} `), di, frase: L && frase ? frase.k : 0 });
    }
    lista.sort((a, b) => b.orden - a.orden || b.covLit - a.covLit || Number(b.textual) - Number(a.textual) || (a.r.code < b.r.code ? -1 : 1));
    if (exacta) {
      const i = lista.findIndex((x) => x.r.code === exacta);
      if (i > 0) lista.unshift(...lista.splice(i, 1));
    }
    let tope = soloEmpaque ? TOPE_GENERICAS : merc ? Math.min(merc.marca ? TOPE_MARCA : 1, merc.dudosa ? TOPE_SIN_CLAVE : 1) : dm ? dm.dudosa ? TOPE_SIN_CLAVE : this.#topeRefaccion(dm, qt, text) : this.#topeDe(qt, cabeza[0] ?? '', text);
    if (uso) {
      lista = lista.filter((e) => familiaDe(e.r.code) === uso);
      tope = Math.max(Math.min(tope, TOPE_USO), TOPE_SIN_CLAVE);
    }
    const p = lista[0];
    const ajena =
      !dm && !!p && !p.igual && ((SOLO_CAMION.test(text) && CARGA_GENERAL.test(p.r.code) && !p.r.code.startsWith('53')) || (p.frase < 2 && !merc?.regla && RAMO_AJENO.test(p.r.code) && esParaVehiculo(text)));
    const raras = this.#raras(text);
    // El porcentaje se reparte entre las mismas candidatas sin importar cuántas se pidan.
    const visibles = lista.slice(0, Math.max(CANDIDATAS_PORCENTAJE, limit)).map((e): Puntuada => {
      const parts: Componentes = { H: e.H, T: Math.round(e.T), C: Math.round(e.C), X: e.X, D: e.D, P: e.P };
      if (e.L) parts.L = Math.round(e.L);
      if (e.S) parts.S = e.S;
      return { parts, total: e.H + e.T + e.C + e.X + e.D + e.P + e.L + e.S, igual: e.igual, sinNombre: e.sinNombre && !e.S, tope: e.S ? 1 : ajena ? Math.min(tope, TOPE_OTRO_RAMO) : tope, raras, seguridad: e.S ? 1 : seguridad };
    });
    ver?.(visibles);
    let scores = porcentajes(visibles);
    // Lo que la persona confirmó y el texto idéntico al del SAT mandan sobre cualquier duda.
    if (!ex?.aplicada && !iguales.size) {
      if (merc?.producto) {
        const { id, que, tipo, claves, fuente } = merc.producto;
        extra.producto = { id, que, tipo, claves: claves.flatMap((c) => ((f) => (f ? [{ ...c, desc: f.desc }] : []))(this.#byCode.get(c.clave))), fuente };
      }
      if (merc?.dudosa || dm?.dudosa) extra.aproximada = true;
      const general = uso ? undefined : this.#generalidad(name, leida, lista, tope, scores[0] ?? 0);
      if (general) {
        extra.general = general;
        scores = porcentajes(visibles.map((v) => ({ ...v, tope: Math.min(v.tope ?? 1, TOPE_GENERAL) })));
      }
    }
    const list = lista.slice(0, limit).map((e, k): Candidato => {
      const c: Candidato = { code: e.r.code, desc: e.r.desc, sim: e.r.sim, mp: e.r.mp, score: scores[k] as number, puntos: e.puntos, parts: (visibles[k] as Puntuada).parts, why: e.why };
      if (e.S) {
        const parecida = parecidas.get(e.r.code);
        c.confirmacion =
          e.r.code === exacta && ex?.aplicada
            ? { tipo: 'exacta', descripcion: ex.aplicada.descripcion, por: ex.aplicada.por }
            : { tipo: 'parecida', descripcion: parecida?.descripcion ?? '', similitud: parecida?.similitud ?? 0, proporcion: parecida?.proporcion ?? 0 };
      }
      return c;
    });
    return { tokens: qt, head, dict: !!dm, list, fixes, ...extra };
  }

  /**
   * De lo anterior, lo que le sirve a la persona: ni unidades, ni normas, ni
   * adjetivos sueltos («máxima», «recto»), y pocas de cada tipo.
   */
  #entendido(name: string, l: Lectura): Pick<DescripcionGeneral, 'entendidas' | 'desconocidas'> {
    const { entendidas, desconocidas } = this.#palabrasDe(name, l);
    const util = (w: string) => !UNIDADES_Y_NORMAS.has(fold(w));
    const diceAlgo = (w: string) => {
      const t = stem(ABBR.get(fold(w)) ?? fold(w));
      const n = neutro(t);
      if (CALIFICATIVOS.has(n)) return false;
      return this.#dictStems.has(t) || this.#mercancias.has(n) || (this.#esNombre(n) && !PARTICIPIO.test(n));
    };
    return { entendidas: entendidas.filter((w) => util(w) && diceAlgo(w)).slice(0, MAX_PALABRAS), desconocidas: desconocidas.filter(util).slice(0, MAX_PALABRAS) };
  }

  /** Palabras del texto que el catálogo conoce y las que no, como se escribieron. */
  #palabrasDe(name: string, { completo, cambios }: Lectura): Pick<DescripcionGeneral, 'entendidas' | 'desconocidas'> {
    const escritas = new Map([...name.matchAll(/[\p{L}\p{M}\d]+/gu)].map(([w]) => [fold(w), w.toLowerCase()]));
    for (const [mal, { w }] of cambios) escritas.set(w, w).delete(mal);
    const entendidas: string[] = [];
    const desconocidas: string[] = [];
    for (const w of new Set(completo.replace(CODIGO, ' ').split(/[^a-z0-9]+/))) {
      if (w.length < 3 || /\d/.test(w) || STOP.has(w) || UNIDADES.has(w) || BRAND.has(w) || NOMBRES_DE_MARCA.has(w) || COLORES.includes(w)) continue;
      const t = stem(ABBR.get(w) ?? w);
      if (GENERICAS.has(t)) continue;
      const n = neutro(t);
      if (this.#idx.has(n) || this.#palabrasMercancia.has(n) || this.#dictStems.has(t)) entendidas.push(escritas.get(w) ?? w);
      else if (!this.#existe(w)) desconocidas.push(escritas.get(w) ?? w);
    }
    return { entendidas, desconocidas };
  }

  /** Ninguna palabra dice qué es. Sin letras («12345») no hay nada que explicar. */
  #sinNombrar(name: string, l: Lectura): Pick<Resultado, 'general'> {
    return /[a-z]{3}/.test(l.completo) ? { general: { nivel: 'nada', ...this.#entendido(name, l), usos: [] } } : {};
  }

  /**
   * ¿El texto alcanza para saber qué es? No mira de qué producto se trata, sino
   * qué tanto se entendió: si la pieza es una palabra que nadie conoce, si solo
   * hay palabras genéricas o un empaque, o si lo que queda puede ser varias cosas.
   */
  #generalidad(name: string, l: Lectura, lista: readonly Evaluada[], tope: number, score: number): DescripcionGeneral | undefined {
    const { dm, merc, qt, soloEmpaque, completo, text, seguridad } = l;
    if (merc?.producto) {
      const { vago, claves, ejemplo } = merc.producto;
      return vago ? { nivel: 'conocido', ...this.#entendido(name, l), usos: usosDe(claves.map((c) => this.#byCode.get(c.clave)).filter((r) => !!r)), ...(ejemplo ? { ejemplo } : {}) } : undefined;
    }
    if (dm?.dudosa || merc?.dudosa) return undefined;
    const nada = () => this.#sinNombrar(name, l).general;
    const sinArticulo = SIN_ARTICULO.test(completo) && qt.every((t) => GENERICAS.has(t) || CTX.has(t) || t === 'tracto');
    // «CAJAS CON MERCANCÍA»: solo dice el empaque.
    const vacia = qt.some((t) => GENERICAS.has(t)) && qt.some((t) => ENVASES.has(t)) && qt.every((t) => GENERICAS.has(t) || ENVASES.has(t));
    if (soloEmpaque || sinArticulo || vacia || !lista.length) return nada();
    if (merc) return undefined;
    const primera = lista[0] as Evaluada;
    const parcial = (cuales: readonly Evaluada[]): DescripcionGeneral => ({ nivel: 'parcial', ...this.#entendido(name, l), usos: usosDe(cuales.map((e) => e.r)) });
    const conNombre = lista.filter((e) => !e.sinNombre);
    // El SAT tiene una clave que se llama justo así («Cadenas», «Filtros»).
    const seLlama = primera.covLit === 1 && !primera.sinNombre;
    if (dm) {
      // «GOMITAS» o «TAPA», sin otra palabra que diga de qué.
      if (dm.regla || dm.vehiculo || dm.key.length > 1 || new Set(qt).size > 1 || hablaDeVehiculo(text) || MARCAS_VEHICULO.test(text)) return undefined;
      const t = neutro(dm.key[0] as string);
      const mercancia = this.#mercancias.get(t)?.find((n) => n.t.length === 1);
      const lecturas = mercancia ? [...dm.codes, ...mercancia.claves].map((c) => this.#byCode.get(c)).filter((r) => !!r) : [];
      // Nuestras tablas ya la leen de varias formas: «gomitas» es dulce, empaque o pieza de hule.
      if (new Set(lecturas.map((r) => familiaDe(r.code))).size >= VARIOS_USOS) return { ...parcial([]), usos: usosDe(lecturas) };
      return !seLlama && this.#variasFamilias(t) ? parcial(conNombre) : undefined;
    }
    if (tope <= TOPE_GENERICAS) return nada();
    const { entendidas, desconocidas } = this.#palabrasDe(name, l);
    // Lo único que se entendió es una palabra corregida («TRINEL» como trineo), y junto a otra que nadie conoce.
    const sinCorregir = () => this.#sinNombrar(name, { ...l, completo: fold(name), cambios: new Map() }).general;
    if (seguridad < 1 && desconocidas.length && entendidas.length < 2) return sinCorregir();
    // La pieza solo se parece a una del catálogo («trompudo» a «trompo»), o salió de una corrección y casi nada más coincide.
    if (tope === TOPE_PARECIDA || (seguridad < 1 && score <= 100 * TOPE_GENERAL)) return sinCorregir();
    if (tope === TOPE_COMPLEMENTO) return parcial(conNombre);
    if (score > CONFIANZA_BAJA || seLlama) return undefined;
    // «MÁXIMA CALIDAD»: solo se entendió cómo es, no qué es.
    if (entendidas.length && entendidas.every((w) => ((n) => CALIFICATIVOS.has(n) || PARTICIPIO.test(n))(neutro(stem(fold(w)))))) return nada();
    const cerca = lista.filter((e) => primera.orden - e.orden < CERCA);
    return new Set(cerca.map((e) => familiaDe(e.r.code))).size >= VARIOS_USOS ? parcial(cerca) : undefined;
  }

  /** ¿El catálogo reparte la palabra entre familias sin que una sea la mayoría? «Tapa» sí; «tuerca» no. */
  #variasFamilias(t: string): boolean {
    const cuantas = new Map<string | null, number>();
    for (const i of this.#idx.get(t) ?? []) {
      const r = this.#rows[i] as Fila;
      if (!r.nombres.includes(t) || DE_ESPECIALIDAD.test(r.code)) continue;
      const f = familiaDe(r.code);
      cuantas.set(f, (cuantas.get(f) ?? 0) + 1);
    }
    const varias = [...cuantas.values()].filter((n) => n > 1);
    return varias.length >= VARIOS_USOS && Math.max(...varias) < varias.reduce((a, b) => a + b, 0) / 2;
  }

  /**
   * ¿Alguna clave con el mismo sustantivo coincide además con otra palabra del
   * texto y queda casi completa? «Tornillo hexagonal» sobre «tornillo».
   */
  #hayMasPrecisa(merc: Reconocida, suyas: readonly string[], unicas: readonly string[]): boolean {
    const nombre = merc.t[0] as string;
    const extras = unicas.filter((w) => !merc.t.includes(w));
    if (!extras.length || !this.#nombres.has(nombre)) return false;
    const propias = new Set(suyas.flatMap((c) => this.#byCode.get(c)?.d ?? []));
    const mejores = new Map<number, number>();
    for (const i of this.#idx.get(nombre) ?? []) {
      const r = this.#rows[i] as Fila;
      if (!r.nombres.includes(nombre) || suyas.includes(r.code)) continue;
      const extra = extras.filter((w) => r.d.includes(w) && !propias.has(w)).length;
      if (extra && (extra + r.d.filter((w) => merc.t.includes(w)).length) / r.d.length >= 0.6) mejores.set(extra, (mejores.get(extra) ?? 0) + 1);
    }
    // «Uva sin semilla» hay de veinte variedades: el texto no dice cuál, así que se queda la general.
    return mejores.size > 0 && (mejores.get(Math.max(...mejores.keys())) as number) <= 3;
  }

  /**
   * Hasta dónde puede llegar el porcentaje cuando ninguna regla reconoció el
   * artículo: poco si solo hay palabras genéricas, si la pieza es el complemento
   * de una palabra desconocida o si el parecido es solo de unas letras.
   */
  #topeDe(qt: readonly string[], pieza: string, text: string): number {
    const conocidas = qt.filter((t) => this.#conocida(t));
    if (conocidas.every((t) => GENERICAS.has(t))) return TOPE_GENERICAS;
    if (!this.#idx.has(pieza)) return this.#nombres.has(pieza) || this.#prefixKeys(pieza).some((p) => p.startsWith(pieza)) ? 1 : TOPE_PARECIDA;
    const { t, comp } = literal(plano(text));
    const i = t.indexOf(pieza);
    const antes = t.slice(0, i > 0 && comp[i] ? i : 0).filter((w) => w.length > 2 && !/\d/.test(w));
    if (!antes.length || antes.some((w) => BRAND.has(w) || ENVASES.has(w) || ANTES_DE_LA_PIEZA.has(w))) return 1;
    return antes.some((w) => this.#idx.has(w)) ? TOPE_COMPLEMENTO_DUDOSO : TOPE_COMPLEMENTO;
  }

  /** Palabra que es por sí sola una mercancía de hogar, cocina, ropa… («refrigerador»). */
  #mercanciaDeOtroRamo(t: string): boolean {
    return (this.#mercancias.get(neutro(t)) ?? []).some((n) => n.t.length === 1 && OTRO_RAMO.test(n.claves[0] ?? ''));
  }

  /** Una refacción que el texto no ubica en un camión puede ser otra cosa. */
  #topeRefaccion(dm: Coincidencia, qt: readonly string[], text: string): number {
    if (dm.complemento) return TOPE_OTRO_RAMO;
    if (dm.vehiculo) return 1;
    if (dm.regla || dm.key.length > 1 || !dm.codes[0]?.startsWith('25') || MARCAS_VEHICULO.test(text) || qt.some((t) => CTX.has(t))) return 1;
    const clave = dm.key[0] as string;
    const suelta = qt.length === 1 && (this.#sueltas.get(clave) ?? []).some((i) => CARGA_GENERAL.test((this.#rows[i] as Fila).code));
    return suelta || qt.some((t) => t !== clave && !ENVASES.has(t) && !ANTES_DE_LA_PIEZA.has(t) && (this.#deOtroRamo(t) || this.#mercanciaDeOtroRamo(t))) ? TOPE_OTRO_RAMO : 1;
  }

  /** Qué parte de las palabras del texto no conoce el catálogo (0–1): con muchas, la lectura vale menos. */
  #raras(text: string): number {
    const ws = literal(plano(text)).t.filter((w) => w.length > 2 && !/\d/.test(w));
    return ws.length ? ws.filter((w) => !this.#conocida(w)).length / ws.length : 0;
  }

  /**
   * Mercancía de uso común que nombra el texto, si es lo primero que se nombra:
   * antes solo puede haber marcas, adjetivos o su envase («SACO DE AZÚCAR»).
   */
  #reconocer(text: string): Reconocida | null {
    const { t, comp } = literal(plano(text));
    const en = (i: number): Reconocida | null => {
      for (const n of this.#mercancias.get(t[i] as string) ?? []) {
        if (!n.t.every((w, j) => t[i + j] === w)) continue;
        const regla = n.reglas.find(([re]) => re.test(text));
        const claves = regla ? regla[1] : n.claves;
        if (claves.length) return { i, t: n.t, claves, regla: !!regla && regla[0].source !== '(?:)', marca: n.marca, dudosa: this.#aproximadas.has(claves), producto: this.#productos.get(claves) };
      }
      return null;
    };
    /** Lo que trae el envase: lo que sigue a «de» y no es su material. */
    const contenido = (i: number): number => {
      for (let j = i + 1; j < t.length; j++) {
        const w = t[j] as string;
        // «CUBETA COMEX VINIMEX»: la marca ya dice qué producto es.
        if (this.#esMarcaDeProducto(w)) return j;
        if (comp[j]) return !MATERIALES.has(w) && (this.#nombres.has(w) || this.#mercancias.has(w)) ? j : -1;
        if (w.length > 2 && !/\d/.test(w) && !NOMBRES_DE_MARCA.has(w)) return -1;
      }
      return -1;
    };
    let ajenas = 0;
    let marca: Reconocida | null = null;
    for (let i = 0; i < t.length; i++) {
      const w = t[i] as string;
      if (marca && AROMAS.has(w) && t.slice(i + 1).every((x) => x.length < 3 || /\d/.test(x) || AROMAS.has(x) || ENVASES.has(x) || !this.#idx.has(x))) continue;
      // «TYVEK EN ROLLO», «BONDO LATA»: después de la marca, el envase dice cómo viene.
      if (marca && i > marca.i && (ENVASES.has(w) || PRESENTACIONES.has(w))) continue;
      const hallada = en(i);
      if (ENVASES.has(w) && !(hallada && (hallada.t.length > 1 || (hallada.regla)))) {
        const j = contenido(i);
        if (j > 0) {
          i = j - 1;
          continue;
        }
      }
      // «KRUPAL DE LECHE»: el artículo es la palabra que no se conoce.
      if (hallada?.marca) {
        marca ??= hallada;
        i += hallada.t.length - 1;
        continue;
      }
      // «COLCHONES MX SOFÁ»: es el nombre de la tienda.
      if (hallada && t[i + hallada.t.length] === 'mx' && t.length > i + hallada.t.length + 1) {
        i += hallada.t.length;
        continue;
      }
      if (hallada) return comp[i] && ajenas ? null : hallada;
      if (this.#nombres.has(w)) return marca && !this.#sueleSerArticulo(w) ? marca : null;
      if (w.length > 2 && !/\d/.test(w) && !this.#idx.has(w)) ajenas++;
    }
    return marca;
  }

  /** La mayoría de los artículos con este nombre son refacciones, ferretería o consumibles de taller («tornillo»). */
  #esDelGiro(t: string): boolean {
    let v = this.#delGiro.get(t);
    if (v === undefined) {
      const filas = (this.#idx.get(t) ?? []).map((i) => this.#rows[i] as Fila).filter((r) => r.nombres.includes(t));
      v = filas.filter((r) => r.giro > 0).length > filas.length / 2;
      this.#delGiro.set(t, v);
    }
    return v;
  }

  /** Nombre de variedad de planta o alimento («carlo», «cool»): nunca es sustantivo principal y solo sale en esos segmentos. */
  #esVariedad(t: string): boolean {
    let v = this.#variedades.get(t);
    if (v === undefined) {
      v = !this.#nombres.has(t) && (this.#idx.get(t) ?? []).every((i) => /^(10|50)/.test((this.#rows[i] as Fila).code));
      this.#variedades.set(t, v);
    }
    return v;
  }

  /** Puntos que pierde cada palabra como nombre del artículo según lo lejos que está de la pieza. */
  #posiciones(unicas: readonly string[], cabeza: readonly string[], text: string): number[] {
    const { t, comp } = literal(plano(text));
    const inicio = cabeza.length ? t.indexOf(cabeza[0] as string) : 0;
    let nombres = 0;
    const antes = new Map<string, number>();
    t.forEach((w, i) => {
      if (!antes.has(w)) antes.set(w, i <= inicio ? (cabeza.includes(w) ? 0 : ENVASES.has(w) ? 26 : 14) : 6 * Math.min(3, nombres) + (comp[i] ? 14 : i > inicio && nombres && (ENVASES.has(w) || PRESENTACIONES.has(w)) ? 14 : 0));
      if (i >= inicio && this.#esNombre(w)) nombres++;
    });
    return unicas.map((w) => antes.get(w) ?? 12);
  }

  /** Candidata confirmada para una descripción sin palabras útiles (solo números o medidas): solo cuenta la confirmación. */
  #confirmadaSinLectura(r: Fila, ex: ConfirmacionExacta): Candidato {
    const X = r.giro;
    let P = 0;
    if (r.code.endsWith('00')) P -= 3;
    if (r.mp === '1') P -= 8;
    if (r.mp === '0,1') P -= 4;
    const puntos = Math.max(1, Math.min(99, Math.round(X + BONO_EXACTA + P)));
    return {
      code: r.code,
      desc: r.desc,
      sim: r.sim,
      mp: r.mp,
      score: puntos,
      puntos,
      parts: { H: 0, T: 0, C: 0, X, D: 0, P, S: BONO_EXACTA },
      why: [],
      confirmacion: { tipo: 'exacta', descripcion: ex.descripcion, por: ex.por },
    };
  }

  /** Tokens corregidos, correcciones, coincidencia del diccionario (sobre el texto ya corregido) y pieza principal. */
  #leer(name: string): Lectura {
    // «TAPA P/RADIADOR»: «p/» es «para».
    const original = fold(name).replace(/(^|[\s\d"'.,)])p\/ ?(?=[a-z]{2})/g, '$1para ');
    let text = aEspanol(original, (w) => this.#dictStems.has(stem(w)) || this.#palabrasMercancia.has(stem(w)) || (this.#idx.has(neutro(stem(ABBR.get(w) ?? w))) && !this.#esVariedad(neutro(stem(w))))) ?? original;
    let todo = this.#separar(original);
    text = sinMedidas(text === original ? todo : this.#separar(text));
    let soloEmpaque = false;
    if (PACA_DE_LATAS.test(text)) todo = text = text.replace(PACA_DE_LATAS, '$1aluminio de desperdicio');
    // Un texto idéntico a una descripción del catálogo se queda como está.
    if (!this.#iguales.has(plano(todo))) {
      const contenido = this.#sinEmpaque(text);
      if (contenido !== text) {
        // «SUPERSACO DE XYZ»: si no se sabe qué trae, el empaque va con poco porcentaje.
        soloEmpaque = !this.#algoConocido(contenido);
        if (!soloEmpaque) todo = text = contenido;
      }
    }
    const cambios = this.#corregir(text);
    const corrige = (s: string) => (cambios.size ? s.replace(/[a-z0-9]+/g, (w) => cambios.get(w)?.w ?? w) : s);
    const completo = corrige(todo);
    text = this.#sinRuido(corrige(text));
    const fixes = [...cambios].map(([a, b]): [string, string] => [stem(a), stem(b.w)]);
    const qt = toks(text.replace(CODIGO, ' '));
    if (!qt.length) return { qt, fixes, dm: null, head: [], text, completo, merc: null, seguridad: 1, soloEmpaque, cambios };
    const vehiculo = hablaDeVehiculo(text);
    let dm = this.#matchDict(qt, text, completo, vehiculo);
    let merc = this.#reconocer(text);
    if (dm && merc) {
      const enTexto = literal(plano(text)).t.indexOf(neutro(dm.key[0] as string));
      const camion = vehiculo || MARCAS_VEHICULO.test(text) || qt.some((t) => CTX.has(t));
      if (merc.i < enTexto || (!!merc.producto && merc.i === enTexto && merc.t.length > dm.key.length) || (merc.i === enTexto && !camion && !dm.regla && (merc.t.length > dm.key.length || (merc.regla && !!dm.codes[0]?.startsWith('25') && !merc.claves[0]?.startsWith('25'))))) dm = null;
      else merc = null;
    }
    if (vehiculo && !dm && !merc?.marca && !(merc && (merc.regla || merc.t.length > 1 || DE_VEHICULO.test(merc.claves[0] ?? '')))) {
      dm = this.#refaccionHomonima(merc ? (merc.t[0] as string) : neutro(this.#piezaDe(qt)), qt, text);
      if (dm) merc = null;
    }
    // «TAMBOR GUNITE» sí es la refacción.
    if (!dm?.codes[0]?.startsWith('25')) soloEmpaque ||= this.#empaqueYMarca(text);
    if (merc && this.#dichoCompleto(merc, text)) merc = null;
    const nombre = merc ? qt.filter((t) => merc.t.includes(neutro(t))) : [];
    const head = dm ? dm.key : nombre.length ? [...new Set(nombre)] : [this.#piezaDe(qt)];
    // Un texto corregido nunca se muestra más seguro que el mismo texto bien escrito.
    let seguridad = 1;
    for (const { w, seguridad: s } of cambios.values()) seguridad = Math.min(seguridad, head.includes(stem(ABBR.get(w) ?? w)) ? s : Math.max(s, 0.9));
    return { qt, fixes, dm, head, text, completo, merc, seguridad, soloEmpaque, cambios };
  }

  /** «CUBETA COMEX VINIMEX BLANCA»: tras el empaque solo hay marcas o palabras que nadie conoce; no se sabe qué trae. */
  #empaqueYMarca(text: string): boolean {
    const ws = text.replace(CODIGO, ' ').split(/[^a-z0-9]+/).filter((w) => w && !/\d/.test(w));
    const e = empaqueAlInicio(ws);
    if (!e || hablaDeVehiculo(text) || MARCAS_VEHICULO.test(text)) return false;
    let marca = false;
    for (const w of ws.slice(e.palabras.length)) {
      const t = neutro(stem(ABBR.get(w) ?? w));
      if (e.suyo.has(w) || e.suyo.has(t)) return false;
      if (w.length < 4 || STOP.has(w) || COLORES.includes(w) || ESTADO.test(w)) continue;
      if (this.#esMarcaDeProducto(t)) return false;
      const nombre = NOMBRES_DE_MARCA.has(w) || BRAND.has(w);
      if (!nombre && this.#existe(w)) {
        // Un calificativo («grande», «reforzada») no dice qué es; cualquier otra palabra conocida, sí.
        if (PROTEGIDAS.has(w) && !this.#idx.has(t)) continue;
        return false;
      }
      marca = true;
    }
    return marca;
  }

  /** Marca que todos usan como nombre del producto («Vinimex», «Nescafé»). */
  #esMarcaDeProducto(t: string): boolean {
    return !!this.#mercancias.get(t)?.some((n) => n.marca && n.t.length === 1);
  }

  /** ¿Alguna palabra dice qué artículo es, bien o mal escrita? */
  #algoConocido(text: string): boolean {
    return text.split(/[^a-z0-9]+/).some((w) => {
      if (w.length < 3 || /\d/.test(w) || STOP.has(w) || BRAND.has(w)) return false;
      const t = stem(ABBR.get(w) ?? w);
      if (GENERICAS.has(t)) return false;
      return this.#existe(w) ? this.#idx.has(neutro(t)) || this.#dictStems.has(t) || this.#palabrasMercancia.has(neutro(t)) : this.#correctora.opciones(w).length > 0;
    });
  }

  /**
   * El texto trae completa una descripción del catálogo más larga que el nombre
   * común («Cajas de arena para patios de recreo» sobre «arena»): manda la del
   * catálogo. «CAJA DE X» sigue siendo X en su envase.
   */
  #dichoCompleto(merc: Reconocida, text: string): boolean {
    const { t, comp } = literal(plano(text));
    const fin = merc.i + merc.t.length;
    // «MUEBLES PRECIOSOS mesa de centro»: el nombre de toda una clase cede ante el artículo concreto que sigue.
    if (merc.t.length === 1 && merc.claves[0]?.endsWith('00'))
      for (let i = fin; i < t.length; i++)
        for (let j = i + 2; j <= Math.min(t.length, i + 14); j++) if (!comp[i] && this.#frases.get(t.slice(i, j).join(' '))?.some((f) => f >= 0)) return true;
    for (let i = 0; i <= merc.i; i++)
      for (let j = Math.max(fin, i + merc.t.length + 1); j <= Math.min(t.length, i + 14); j++) {
        if (ENVASES.has(t[i] as string) && i < merc.i && j - i < 3) continue;
        const filas = this.#frases.get(t.slice(i, j).join(' '))?.filter((f) => f >= 0);
        if (filas?.length && !filas.some((f) => merc.claves.some((c) => c.split('=').includes((this.#rows[f] as Fila).code)))) return true;
      }
    return false;
  }

  /**
   * Claves cuya descripción es, palabra por palabra, este nombre común, si la
   * primera de las suyas no lo es ya: quien la busque en el catálogo verá su mismo texto,
   * así que van primero. Una sola palabra es homónima con facilidad («velas» de
   * barco): solo cuenta dentro del mismo segmento.
   */
  #descritasAsi(t: readonly string[], crudas: readonly string[], suyas: readonly string[]): string[] {
    const filas = (t.length > 1 ? this.#frases.get(t.join(' ')) : this.#sueltas.get(crudas[0] as string)) ?? [];
    const claves = filas.filter((f) => f >= 0).map((f) => (this.#rows[f] as Fila).code);
    const propias = suyas.flatMap((c) => c.split('='));
    const primeras = suyas[0]?.split('=') ?? [];
    if (claves.some((c) => primeras.includes(c))) return [];
    const mismo = claves.filter((c) => c.slice(0, 2) === propias[0]?.slice(0, 2));
    // El segmento 60 es de juguetes y material didáctico: «juego de dados» también es herramienta.
    const buenas = mismo.length || t.length === 1 ? mismo : claves.filter((c) => !c.startsWith('60'));
    return buenas.length ? [buenas.join('=')] : [];
  }

  /** Nombra un artículo en el catálogo, en sus similares o en mercancias.ts. */
  #esNombre(t: string): boolean {
    return this.#nombres.has(t) || this.#otros.has(t) || this.#mercancias.has(t);
  }

  /** La palabra no es un adjetivo usado como nombre y alguna clave empieza con ella. */
  #sueleSerArticulo(t: string): boolean {
    return neutro(t) === t && (this.#nombres.get(t) ?? 0) > 1;
  }

  /**
   * Pieza principal sin regla del diccionario: la primera palabra que nombra
   * algún artículo del catálogo; si ninguna, la primera conocida. Así una marca
   * al inicio no anula la lectura.
   */
  #piezaDe(qt: readonly string[]): string {
    const nombres = qt.filter((t) => this.#nombres.has(neutro(t)));
    // «CAJA DE JERINGAS» son jeringas; «CAJA DE CARTÓN» es una caja.
    while (nombres.length > 1 && ENVASES.has(nombres[0] as string) && !esSuyo(nombres[0] as string, nombres[1] as string) && !MATERIALES.has(nombres[1] as string) && this.#sueleSerArticulo(nombres[1] as string)) nombres.shift();
    return (nombres[0] ?? qt.find((t) => this.#conocida(t)) ?? qt[0]) as string;
  }

  /**
   * Cómo lee el motor una descripción: palabras útiles (ya corregidas) y pieza
   * principal. Es la lectura que usan las confirmaciones para agrupar.
   */
  leer(name: string): { tokens: string[]; head: string[] } {
    const l = this.#leer(name);
    return { tokens: [...l.qt], head: [...l.head] };
  }

  /** Pieza principal leída en una descripción (frase del diccionario o primera palabra que nombra un artículo). */
  headOf(name: string): string {
    return this.#leer(name).head.join(' ');
  }
}
