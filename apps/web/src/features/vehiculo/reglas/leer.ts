/**
 * Lee lo que la persona escribió («np 300 con caja», «t 680 portacontenedor») y separa lo que se sabe.
 * Lo que no viene en el texto ni en la ficha del modelo no se inventa: queda fuera de `dados` y se pregunta.
 */
import { fold } from '@ccp/engine';
import { MARCAS, MODELOS, type Modelo } from './modelos.ts';
import { remolque, type Carroceria } from './remolques.ts';
import { FULLES, OTRO, type IdPregunta } from './preguntas.ts';

export interface Dado {
  valor: string;
  origen: 'texto' | 'ficha';
}

export interface Lectura {
  texto: string;
  modelo: Modelo | null;
  marca: string | null;
  /** Palabras del texto que se usaron, con lo que significan. */
  entendido: readonly { dijo: string; es: string }[];
  dados: Readonly<Partial<Record<IdPregunta, Dado>>>;
  /** Solo describe el remolque o la caja: falta decir qué vehículo lo mueve. */
  soloRemolque: boolean;
  /** Bicicleta, moto o motocarro: el catálogo no trae clave. */
  moto: boolean;
  /** La caja o plataforma que menciona es de un remolque, no la que va montada en el chasis. */
  remolqueSeguro: boolean;
  /** Es un auto: se captura como VL, pero no es una camioneta ni lleva caja. */
  auto: boolean;
  /** Autobús: es de pasajeros y el catálogo no trae clave. */
  pasajeros: boolean;
  /** El texto no cuadra con la ficha del modelo o consigo mismo: no se toma ninguno de los dos y se pregunta. */
  conflicto: { id: 'tipo' | 'atras'; dijo: string; porque: string } | null;
  /** El texto dice que el camión tiene dos ejes: falta saber si la rueda de atrás es doble. */
  ejes: 2 | null;
  /** «Nodriza» o «góndola»: el catálogo no las trae solas, hay que elegir el tipo. */
  remolqueDudoso: string | null;
  /** No se reconoció ningún vehículo. */
  desconocido: boolean;
  /** Tipo de remolque o carrocería que menciona el texto (c_SubTipoRem). */
  cuerpo: string | null;
  carroceria: Carroceria;
}

/** Frases que nombran una carrocería o un remolque. Gana la primera: van de la más larga a la más corta. */
const CUERPOS: readonly [RegExp, string | null, string][] = [
  [/\bplataformas? encortinadas?\b|\bencortinad[ao]s?\b/, 'CTR023', 'plataforma encortinada'],
  [/\bplataformas? con grua\b/, 'CTR022', 'plataforma con grúa'],
  [/\b(?:chasis )?porta ?contenedor(?:es)?\b/, 'CTR010', 'portacontenedor'],
  [/\bcamas? bajas?\b|\blow ?boy\b|\bcuello (?:de )?ganso\b/, 'CTR009', 'cama baja'],
  [/\bplataformas?\b|\bplanas?\b/, 'CTR021', 'plataforma'],
  [/\bcajas? secas?\b/, 'CTR007', 'caja seca'],
  [/\b(?:cajas? )?refrigerad[ao]s?\b|\bthermo(?: ?king)?\b|\bcajas? frias?\b/, 'CTR006', 'caja refrigerada'],
  [/\bcajas? abiertas?\b/, 'CTR003', 'caja abierta'],
  [/\bcajas? cerradas?\b/, 'CTR004', 'caja cerrada'],
  [/\bmedias? redilas?\b/, 'CTR019', 'media redila'],
  [/\bredilas?\b/, 'CTR024', 'redilas'],
  [/\btolvas?\b/, 'CTR029', 'tolva'],
  [/\b(?:auto ?)?tanques?\b|\bpipas?\b/, 'CTR028', 'tanque'],
  [/\b(?:semi ?r?)?remolques? (?:tipo |de |con )?gruas?\b/, 'CTR016', 'grúa'],
  [/\bvolteos?\b/, 'CTR031', 'volteo'],
  [/\bmadrinas?\b/, 'CTR014', 'góndola madrina'],
  [/\bjaulas?\b/, 'CTR018', 'jaula'],
  [/\brevolvedoras?\b/, 'CTR026', 'revolvedora'],
  [/\bnodrizas?\b/, null, 'nodriza'],
  [/\bgondolas?\b/, null, 'góndola'],
  [/\bcontenedor(?:es)?\b/, null, 'contenedor'],
  [/\bcajas?\b/, null, 'caja'],
];

const MOTO = /\bmotos?\b|\bmotocicletas?\b|\bmotonetas?\b|\bmoto ?carros?\b|\bmoto ?taxis?\b|\bbicis?\b|\bbicicletas?\b|\bscooters?\b/;
const FULL = /\bfull\b|\bdoble ?(?:semir)?remolque\b|\bdos (?:cajas|remolques|semirremolques)\b|\bdoblemente articulado\b/;
const TRACTO = /\btrai?lers?\b|\btraileres\b|\btracto ?camion(?:es)?\b|\btractos?\b|\bquinta rueda\b/;
const RABON = /\brabon(?:es)?\b/;
const TORTON = /\btt?h?orton(?:es)?\b/;
const CAMION = /\bcamion(?:es)?\b/;
const CAMIONETA = /\bcamionetas?\b|\bpick ?ups?\b|\bvans?\b|\bpanel\b|\bvanett?es?\b|\btres y media\b|\bestacas\b/;
const AUTO = /\bautos?\b|\bautomovil(?:es)?\b|\bcoches?\b|\bcarros?\b|\bsedan(?:es)?\b|\bhatchback\b/;
const APARTE = /\b(?:con|jala|jalando|y|mas|arrastra|trae)\s+(?:un\s+|su\s+)?(?:remolque|trailer)\b|\bremolque (?:aparte|enganchado)\b/;
const NO_APARTE = /\bsin remolque\b/;
const PASAJEROS = /\b(?:auto|micro|mini|omni)? ?bus(?:es)?\b|\b(?:camion(?:es)?|transporte) (?:de|para) (?:pasaje|pasajeros|personal)\b/;
/** Pipa y revolvedora van montadas en un camión, salvo que se diga que es un semirremolque. */
const MONTADA = /\bpipas?\b|\brevolvedoras?\b/;
const ES_REMOLQUE = /\bsemis?\b|\bsemi ?r?remolques?\b|\bremolques? (?:tipo |de |con )?(?:pipa|revolvedora)s?\b/;
/** El servicio de grúa. Un camión «con grúa» o un remolque con grúa son otra cosa. */
const GRUA = /\bgruas?\b/;
const NO_ES_GRUA = /\b(?:con|y|mas) (?:una? |su )?gruas?\b|\bremolques? (?:tipo |de )?gruas?\b/;

/** Claves del catálogo que se entienden escritas tal cual, con guiones, espacios o pegadas. */
const CLAVES: ReadonlySet<string> = new Set(
  ['VL', 'C2', 'C3', 'C2R2', 'C2R3', 'C3R2', 'C3R3', 'T2S1', 'T2S2', 'T2S3', 'T3S1', 'T3S2', 'T3S3', ...FULLES, 'OTROSG', ...[...'ABCD'].flatMap((l) => [`GPLUT${l}`, `GPLAT${l}`])].map((k) => k.toLowerCase()),
);

/** Busca una clave: «T3-S2-R4» o «kenworth t3 s2». Una corta (VL, C2, C3) solo cuenta si es todo el texto. */
function buscarClave(palabras: readonly string[]): { clave: string; resto: string[] } | null {
  const todo = palabras.join('');
  if (CLAVES.has(todo)) return { clave: todo, resto: [] };
  for (let n = Math.min(6, palabras.length); n >= 1; n--) {
    for (let i = 0; i + n <= palabras.length; i++) {
      const junto = palabras.slice(i, i + n).join('');
      // «t3 s3 r4» no existe: tampoco se lee como T3S3.
      if (junto.length >= 4 && CLAVES.has(junto) && !/^[rs]\d?$/.test(palabras[i + n] ?? '')) return { clave: junto, resto: [...palabras.slice(0, i), ...palabras.slice(i + n)] };
    }
  }
  return null;
}

const CUANTOS: Record<string, number> = { un: 1, uno: 1, dos: 2, doble: 2, tres: 3, cuatro: 4 };

/** Cada «n ejes» del texto y de qué son: de lo último que se nombró antes. */
function leerEjes(plano: string, modelo: string | null): { n: number; de: 'vehiculo' | 'remolque' | 'caja' | 'trailer'; dijo: string }[] {
  const nombres: [RegExp, 'vehiculo' | 'remolque' | 'caja' | 'trailer'][] = [
    [/\bcamion(?:es|etas?)?\b|\btracto ?camion(?:es)?\b|\btractos?\b|\bt?h?orton(?:es)?\b|\brabon(?:es)?\b/g, 'vehiculo'],
    [/\b(?:semi ?r?)?remolques?\b|\bsemis?\b/g, 'remolque'],
    [/\btrai?lers?\b/g, 'trailer'],
    [/\bcajas?\b|\bplataformas?\b|\btolvas?\b|\btanques?\b|\bcamas? bajas?\b|\blow ?boy\b|\bporta ?contenedor(?:es)?\b|\bjaulas?\b|\bgondolas?\b|\bnodrizas?\b|\bmadrinas?\b/g, 'caja'],
  ];
  const vistos = nombres.flatMap(([re, de]) => [...plano.matchAll(re)].map((m) => ({ en: m.index, de })));
  const enModelo = modelo ? plano.indexOf(modelo) : -1;
  if (enModelo >= 0) vistos.push({ en: enModelo, de: 'vehiculo' });
  vistos.sort((a, b) => a.en - b.en);
  return [...plano.matchAll(/\b(\d{1,2}|un|uno|dos|doble|tres|cuatro) ejes?\b/g)].map((m) => ({
    n: CUANTOS[m[1]!] ?? Number(m[1]),
    de: vistos.filter((v) => v.en < m.index).at(-1)?.de ?? 'vehiculo',
    dijo: m[0],
  }));
}

/** ¿La ficha del modelo descarta ese tipo? Con un modelo sin confirmar manda lo que se escribió. */
function choca(m: Modelo | null, tipo: string): boolean {
  if (!m || m.clase === 'ambos') return false;
  if (m.clase === 'tracto') return tipo === 'rabon' || tipo === 'torton';
  if (tipo === 'tracto' || tipo === 'full') return true;
  if (tipo === 'rabon') return m.forma === 'auto' || (m.confirmado && !m.atras.includes('doble'));
  if (tipo === 'torton') return (m.clase === 'camioneta' && m.forma !== 'chasis') || (m.confirmado && !m.atras.includes('dos-ejes'));
  return false;
}

/** Palabras que nunca son un modelo mal escrito. */
const COMUNES = new Set('camion camiones camioneta camionetas remolque tractor cabina chasis cajas caja carga carro coche plataforma tanque tolva volteo redilas estacas trailer torton thorton rabon panel doble rueda cortina toneladas mudanza madera marca marco marcas marcha venta ventas viento evento entra centro centra virtud paris civil clavo'.split(' '));

/** ¿Una letra de más, de menos, cambiada o en otro orden? */
export function casiIgual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const ra = a.slice(i);
  const rb = b.slice(i);
  return ra.slice(1) === rb || rb.slice(1) === ra || ra.slice(1) === rb.slice(1) || (ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
}

const letras = (s: string) => /^[a-z]{5,}$/.test(s);

function buscarModelo(palabras: readonly string[], marca: string | null): { modelo: Modelo; dijo: string } | null {
  let mejor: { modelo: Modelo; dijo: string; largo: number } | null = null;
  const anotar = (modelo: Modelo, dijo: string, largo: number) => {
    // Un modelo concreto le gana a su serie: «hino serie 500 1018» es el 1018.
    if (!modelo.serie) largo += 100;
    if (!mejor || largo > mejor.largo) mejor = { modelo, dijo, largo };
  };
  for (let i = 0; i < palabras.length; i++) {
    for (let n = 1; n <= 4 && i + n <= palabras.length; n++) {
      const tramo = palabras.slice(i, i + n);
      const junto = tramo.join('');
      // «20 m2» son metros, no un camión.
      if (junto.length <= 2 && /^\d+$/.test(palabras[i - 1] ?? '')) continue;
      for (const m of MODELOS) {
        if (m.alias.includes(junto)) anotar(m, tramo.join(' '), junto.length);
        else if (n === 1 && marca === m.marca && m.numeros?.includes(junto)) anotar(m, tramo.join(' '), junto.length + 1);
      }
    }
  }
  if (mejor) return mejor;
  // Con una letra mal: solo nombres largos y solo si apunta a un modelo.
  const cerca = new Map<Modelo, string>();
  for (let i = 0; i < palabras.length; i++) {
    for (const junto of [palabras[i]!, palabras.slice(i, i + 2).join('')]) {
      if (!letras(junto) || COMUNES.has(junto) || junto in MARCAS) continue;
      for (const m of MODELOS) if (m.alias.some((a) => letras(a) && casiIgual(a, junto))) cerca.set(m, junto);
    }
  }
  const [unico] = cerca;
  return cerca.size === 1 && unico ? { modelo: unico[0], dijo: unico[1] } : null;
}

export function leer(texto: string): Lectura {
  const plano = fold(texto)
    .replace(/\b3\s*(?:1\/2|½|\.5)(?!\d)/g, ' tres y media ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const palabras = plano ? plano.split(' ') : [];
  const dados: Partial<Record<IdPregunta, Dado>> = {};
  const entendido: { dijo: string; es: string }[] = [];
  const dar = (id: IdPregunta, valor: string, origen: Dado['origen'] = 'texto') => {
    dados[id] = { valor, origen };
  };
  const base: Lectura = {
    texto: texto.trim(), entendido, dados, modelo: null, marca: null, soloRemolque: false, moto: false, auto: false, pasajeros: false, conflicto: null, ejes: null, remolqueDudoso: null,
    remolqueSeguro: false, desconocido: false, cuerpo: null, carroceria: 'caja',
  };
  if (MOTO.test(plano)) return { ...base, moto: true };

  const escrita = buscarClave(palabras);
  const utiles = escrita?.resto ?? palabras;
  let marca = utiles.map((p) => MARCAS[p] ?? null).find(Boolean) ?? null;
  marca ??= utiles.map((p) => (letras(p) && !COMUNES.has(p) ? (Object.entries(MARCAS).find(([k]) => letras(k) && casiIgual(k, p))?.[1] ?? null) : null)).find(Boolean) ?? null;
  const hallado = buscarModelo(utiles, marca);
  const modelo = hallado?.modelo ?? null;
  if (!modelo && !escrita && PASAJEROS.test(plano)) return { ...base, marca, pasajeros: true };
  if (modelo && hallado) entendido.push({ dijo: hallado.dijo, es: modelo.serie ? `${modelo.nombre}, sin modelo` : modelo.nombre });
  else if (marca) entendido.push({ dijo: marca, es: 'la marca, sin modelo' });

  let conflicto: Lectura['conflicto'] = null;
  const chocar = (id: 'tipo' | 'atras', dijo: string, conFicha: boolean, con = '') => {
    delete dados[id];
    conflicto ??= {
      id, dijo,
      porque: !conFicha || !modelo ? `Escribiste «${dijo}» y «${con}», que no van juntos.`
        : modelo.confirmado ? `Escribiste «${dijo}», pero no cuadra con la ficha del ${modelo.nombre}: ${modelo.dice.charAt(0).toLowerCase()}${modelo.dice.slice(1)}`
        : `Escribiste «${dijo}», pero ${modelo.nombre} es ${modelo.clase === 'tracto' ? 'un tractocamión' : modelo.clase === 'camion' ? 'un camión' : modelo.forma === 'auto' ? 'un auto' : 'una camioneta'}.`,
    };
  };

  /* ---------- Clave escrita tal cual ---------- */
  if (escrita) {
    const k = escrita.clave.toUpperCase();
    entendido.push({ dijo: k, es: 'clave del catálogo' });
    const m = /^([CT])(\d)(?:([SR])(\d))?(?:([SR])(\d))?$/.exec(k);
    const tipoClave = !m ? (k === 'VL' ? 'camioneta' : 'grua') : m[1] === 'C' ? (m[2] === '2' ? 'rabon' : 'torton') : m[6] ? 'full' : 'tracto';
    if (choca(modelo, tipoClave)) chocar('tipo', k, true);
    else {
      dar('tipo', tipoClave);
      if (k === 'VL') dar('atras', 'sencilla');
      if (tipoClave === 'grua') {
        dar('grua', k === 'OTROSG' ? 'servicio' : k.startsWith('GPLUT') ? 'pluma' : 'plataforma');
        if (k !== 'OTROSG') dar('letra', k.at(-1)!);
      }
      if (m?.[1] === 'C') {
        dar('remolque', m[4] ? 'si' : 'no');
        if (m[4]) dar('ejesRem', m[4]);
      } else if (m) {
        dar('ejesTracto', m[2]!);
        dar('ejesSemi', m[4]!);
        if (m[6]) {
          dar('union', m[5] === 'R' ? 'dolly' : 'encima');
          dar('ejesSegunda', m[6]);
        }
      }
    }
  }

  /* ---------- Grúa: tiene claves propias, sin contar ejes ---------- */
  if (!dados.tipo && GRUA.test(plano) && !NO_ES_GRUA.test(plano)) {
    dar('tipo', 'grua');
    const industrial = /\bgruas? industrial(?:es)?\b/.exec(plano)?.[0];
    if (industrial) {
      dar('grua', 'industrial');
      entendido.push({ dijo: industrial, es: 'el catálogo no trae su clave' });
    } else entendido.push({ dijo: 'grúa', es: 'tiene sus propias claves en el catálogo' });
    const clase = !industrial && /\bgruas? (?:de |tipo |con )*(pluma|plataforma)\b/.exec(plano)?.[1];
    if (clase) {
      dar('grua', clase);
      entendido.push({ dijo: clase, es: `grúa de ${clase}` });
    }
    const letra = /\btipo ([abcd])\b/.exec(plano)?.[1]?.toUpperCase();
    if (letra) {
      dar('letra', letra);
      entendido.push({ dijo: `tipo ${letra}`, es: 'tipo de la grúa' });
    }
  }
  if (dados.tipo?.valor === 'grua') return { ...base, modelo, marca, carroceria: 'plataforma' };

  /* ---------- Tipo de vehículo ---------- */
  const decir = (re: RegExp, tipo: string, es: string) => {
    const m = re.exec(plano);
    if (!m) return false;
    entendido.push({ dijo: m[0], es });
    if (choca(modelo, tipo)) chocar('tipo', m[0], true);
    else dar('tipo', tipo);
    return true;
  };
  const cuerpo = CUERPOS.map(([re, clave, es]) => ({ m: re.exec(plano), clave, es })).find((c) => c.m);
  const dudoso = cuerpo?.es === 'nodriza' || cuerpo?.es === 'góndola' ? cuerpo.es : null;
  const montada = !ES_REMOLQUE.test(plano) && MONTADA.exec(plano);
  const esTracto = modelo?.clase === 'tracto';
  // «Hilux con trailer»: aquí el trailer es un remolque, no un tractocamión.
  const chico = (modelo && !esTracto && modelo.clase !== 'ambos') || (!modelo && (CAMIONETA.test(plano) || AUTO.test(plano)));
  if (!dados.tipo && !conflicto) {
    if (!chico && decir(FULL, 'full', 'tractocamión con dos cajas')) void 0;
    else if (!chico && decir(TRACTO, 'tracto', 'tractocamión')) void 0;
    else if (chico && modelo && decir(/\btracto ?camion(?:es)?\b|\btractos?\b/, 'tracto', 'tractocamión')) void 0;
    // Un «tracto torton» sigue siendo tractocamión y sus ejes se preguntan; un «T680 torton» no cuadra con su ficha.
    else if (decir(RABON, 'rabon', 'camión de dos ejes con rueda trasera doble')) void 0;
    else if (decir(TORTON, 'torton', 'camión de tres ejes')) void 0;
    else if (esTracto) dar('tipo', 'tracto', 'ficha');
    else if (modelo && modelo.clase !== 'ambos') dar('tipo', modelo.clase, 'ficha');
    else if (modelo && !montada) void 0;
    else if (decir(CAMIONETA, 'camioneta', 'camioneta')) void 0;
    // Un «camión nodriza» puede ser el tractocamión que la jala: se pregunta.
    else if (dudoso) void 0;
    else if (decir(CAMION, 'camion', 'camión')) void 0;
    else if (montada) dar('tipo', 'camion');
    else if (decir(AUTO, 'camioneta', 'auto')) dar('atras', 'sencilla');
  }

  const auto = modelo ? modelo.forma === 'auto' : dados.tipo?.valor === 'camioneta' && AUTO.test(plano) && !CAMIONETA.test(plano);

  /* ---------- Ruedas y ejes ---------- */
  const rueda = /\bdobles? (?:rodad[ao]s?|ruedas?)\b|\brodad[ao]s? dobles?\b/.exec(plano) ?? /\brodad[ao]s? sencill[ao]s?\b/.exec(plano);
  const traccion = /\b([46]) ?x ?([24])\b/.exec(plano);
  const ejes = leerEjes(plano, hallado?.dijo ?? null);
  const arrastra = dados.tipo?.valor === 'tracto' || dados.tipo?.valor === 'full';
  // En un camión, la caja o plataforma va montada: «camión con caja de 3 ejes» habla del camión.
  const delVehiculo = ejes.find((e) => (e.n === 2 || e.n === 3) && !e.dijo.startsWith('doble') && (e.de === 'vehiculo' || (e.de === 'caja' && Boolean(dados.tipo) && !arrastra)));
  const dijoEjes = traccion ? traccion[0] : delVehiculo?.dijo;
  const total = traccion ? (traccion[1] === '6' ? 3 : 2) : delVehiculo ? (delVehiculo.n as 2 | 3) : null;
  const t = dados.tipo?.valor;
  const deFicha = modelo?.confirmado && modelo.atras.length === 1 ? modelo.atras[0]! : null;
  if (total && dijoEjes && !conflicto && !escrita) {
    if (t === 'rabon' && total === 3) chocar('tipo', 'rabón', false, dijoEjes);
    else if (t === 'torton' && total === 2) chocar('tipo', 'torton', false, dijoEjes);
    else if (t === 'camioneta' && total === 3) {
      if (modelo) chocar('tipo', dijoEjes, true);
      else chocar('tipo', auto ? 'auto' : 'camioneta', false, dijoEjes);
    } else if (t === 'camion' && deFicha && (deFicha === 'dos-ejes') !== (total === 3)) chocar('tipo', dijoEjes, true);
  }
  const tipo = dados.tipo?.valor;
  const tresEjes = () => entendido.push({ dijo: dijoEjes!, es: 'tres ejes: dos atrás' });
  if (tipo === 'camioneta' || tipo === 'camion') {
    if (tipo === 'camion' && total === 3) {
      dar('atras', 'dos-ejes');
      tresEjes();
    } else if (rueda && deFicha !== 'dos-ejes') {
      const dicha = rueda[0].includes('sencill') ? 'sencilla' : 'doble';
      entendido.push({ dijo: rueda[0], es: dicha === 'sencilla' ? 'una llanta por lado atrás' : 'dos llantas por lado atrás' });
      if (deFicha && deFicha !== dicha) chocar('atras', rueda[0], true);
      else dar('atras', dicha);
    } else if (deFicha) dar('atras', deFicha, 'ficha');
  }
  // Un M2 6x4 puede ser torton o tractocamión: el dato espera a que se sepa cuál.
  if (modelo?.clase === 'ambos' && !tipo && total) {
    if (total === 3) dar('atras', 'dos-ejes');
    dar('ejesTracto', String(total));
    if (total === 3) tresEjes();
  }
  if (arrastra && !dados.ejesTracto && total) {
    dar('ejesTracto', String(total));
    entendido.push({ dijo: dijoEjes!, es: `tractocamión de ${total === 3 ? 'tres' : 'dos'} ejes` });
  }
  const dosEjes = total === 2 && !arrastra && (tipo === 'camion' || (modelo?.clase === 'ambos' && !tipo));
  if (dosEjes) entendido.push({ dijo: dijoEjes!, es: 'uno adelante y uno atrás' });

  /* ---------- Caja o remolque ---------- */
  const aparte = APARTE.exec(plano);
  const unitario = tipo !== 'tracto' && tipo !== 'full';
  if (cuerpo?.m && !(montada && cuerpo.m[0] === montada[0])) {
    const es = dudoso ? 'remolque; falta saber de qué tipo' : !cuerpo.clave ? 'una caja, sin decir de qué tipo' : fold(cuerpo.es) === cuerpo.m[0] ? 'tipo de caja o remolque' : cuerpo.es;
    entendido.push({ dijo: cuerpo.m[0], es });
  } else if (montada) entendido.push({ dijo: montada[0], es: 'va montada en el camión' });
  if (unitario && NO_APARTE.test(plano)) dar('remolque', 'no');
  else if (unitario && aparte && (tipo || modelo)) {
    dar('remolque', 'si');
    entendido.push({ dijo: 'remolque', es: 'jala un remolque aparte' });
  }
  // Lo que va después de «remolque» describe al remolque; antes, a la carrocería del camión.
  const delRemolque = !unitario || !tipo || (aparte && cuerpo?.m && cuerpo.m.index > aparte.index);
  if (cuerpo?.clave && delRemolque) dar('subTipo', cuerpo.clave);

  const soloRemolque = !tipo && !modelo && !marca && !conflicto && (Boolean(cuerpo) || /\b(?:semi)?rremolques?\b|\bremolques?\b|\bsemis?\b/.test(plano));
  const ejesDeAtras = ejes.find((e) => e.de === 'remolque' || (e.de === 'trailer' && unitario && aparte) || (e.de === 'caja' && (!unitario || soloRemolque)));
  if (ejesDeAtras && !escrita && tipo !== 'full') {
    const n = String(ejesDeAtras.n);
    const cuantos = ejesDeAtras.n === 1 ? 'un eje' : `${n} ejes`;
    if (soloRemolque || tipo === 'tracto') dar('ejesSemi', ['1', '2', '3'].includes(n) ? n : OTRO);
    if (soloRemolque || dados.remolque?.valor === 'si') dar('ejesRem', n === '2' || n === '3' ? n : OTRO);
    if (dados.ejesSemi || dados.ejesRem) entendido.push({ dijo: ejesDeAtras.dijo, es: `remolque de ${cuantos}` });
  }
  return {
    ...base,
    modelo,
    marca,
    soloRemolque,
    auto,
    conflicto,
    ejes: dosEjes ? 2 : null,
    remolqueDudoso: dudoso,
    remolqueSeguro: soloRemolque || Boolean(aparte && delRemolque && tipo),
    desconocido: !tipo && !modelo && !soloRemolque && !conflicto,
    cuerpo: cuerpo?.clave ?? null,
    carroceria: (cuerpo?.clave && remolque(cuerpo.clave)?.dibujo) || (cuerpo?.es === 'contenedor' ? 'contenedor' : 'caja'),
  };
}
