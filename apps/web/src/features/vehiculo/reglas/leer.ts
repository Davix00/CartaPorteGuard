/**
 * Lee lo que la persona escribió («np 300 con caja», «t 680 portacontenedor») y separa lo que se sabe.
 * Lo que no viene en el texto ni en la ficha del modelo no se inventa: queda fuera de `dados` y se pregunta.
 */
import { fold } from '@ccp/engine';
import { MARCAS, MODELOS, type Modelo } from './modelos.ts';
import { remolque, type Carroceria } from './remolques.ts';
import type { IdPregunta } from './preguntas.ts';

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
  [/\bvolteos?\b/, 'CTR031', 'volteo'],
  [/\bmadrinas?\b/, 'CTR014', 'góndola madrina'],
  [/\bjaulas?\b/, 'CTR018', 'jaula'],
  [/\brevolvedoras?\b/, 'CTR026', 'revolvedora'],
  [/\bcontenedor(?:es)?\b/, null, 'contenedor'],
  [/\bcajas?\b/, null, 'caja'],
];

const MOTO = /\bmotos?\b|\bmotocicletas?\b|\bmotonetas?\b|\bmoto ?carros?\b|\bmoto ?taxis?\b|\bbicis?\b|\bbicicletas?\b|\bscooters?\b/;
const FULL = /\bfull\b|\bdoble ?(?:semir)?remolque\b|\bdos (?:cajas|remolques|semirremolques)\b|\bdoblemente articulado\b/;
const TRACTO = /\btrai?lers?\b|\btraileres\b|\btracto ?camion(?:es)?\b|\btractos?\b|\bquinta rueda\b/;
const RABON = /\brabon(?:es)?\b/;
const TORTON = /\btt?h?orton(?:es)?\b/;
const CAMION = /\bcamion(?:es)?\b/;
const CAMIONETA = /\bcamionetas?\b|\bpick ?ups?\b|\bvans?\b|\bpanel\b|\btres y media\b|\bestacas\b/;
const AUTO = /\bautos?\b|\bautomovil(?:es)?\b|\bcoches?\b|\bcarros?\b|\bsedan(?:es)?\b|\bhatchback\b/;
const APARTE = /\b(?:con|jala|jalando|y|mas|arrastra|trae)\s+(?:un\s+|su\s+)?(?:remolque|trailer)\b|\bremolque (?:aparte|enganchado)\b/;
const NO_APARTE = /\bsin remolque\b/;
const CLAVE = /^(?:vl|c[23](?:r[23])?|t[23]s[123](?:r[234]|s2)?)$/;

/** Palabras que nunca son un modelo mal escrito. */
const COMUNES = new Set('camion camiones camioneta camionetas remolque tractor cabina chasis cajas caja carga carro coche plataforma tanque tolva volteo redilas estacas trailer torton thorton rabon panel doble rueda cortina toneladas mudanza madera'.split(' '));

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
  const base = { texto: texto.trim(), entendido, dados };

  if (MOTO.test(plano)) {
    return { ...base, modelo: null, marca: null, soloRemolque: false, moto: true, remolqueSeguro: false, desconocido: false, cuerpo: null, carroceria: 'caja' };
  }

  const exacta = palabras.length === 1 ? palabras[0]! : '';
  let marca = palabras.map((p) => MARCAS[p] ?? null).find(Boolean) ?? null;
  marca ??= palabras.map((p) => (letras(p) && !COMUNES.has(p) ? (Object.entries(MARCAS).find(([k]) => letras(k) && casiIgual(k, p))?.[1] ?? null) : null)).find(Boolean) ?? null;
  const hallado = CLAVE.test(exacta) ? null : buscarModelo(palabras, marca);
  const modelo = hallado?.modelo ?? null;
  if (modelo && hallado) entendido.push({ dijo: hallado.dijo, es: modelo.nombre });
  else if (marca) entendido.push({ dijo: marca, es: 'la marca, sin modelo' });

  /* ---------- Clave escrita tal cual ---------- */
  if (CLAVE.test(exacta)) {
    entendido.push({ dijo: exacta.toUpperCase(), es: 'clave del catálogo' });
    const m = /^([ct])(\d)(?:([sr])(\d))?(?:([sr])(\d))?$/.exec(exacta);
    if (!m) {
      dar('tipo', 'camioneta');
      dar('atras', 'sencilla');
    } else if (m[1] === 'c') {
      dar('tipo', m[2] === '2' ? 'rabon' : 'torton');
      dar('remolque', m[4] ? 'si' : 'no');
      if (m[4]) dar('ejesRem', m[4]);
    } else {
      dar('tipo', m[6] ? 'full' : 'tracto');
      dar('ejesTracto', m[2]!);
      dar('ejesSemi', m[4]!);
      if (m[5] && m[6]) {
        dar('union', m[5] === 'r' ? 'dolly' : 'encima');
        dar('ejesSegunda', m[6]);
      }
    }
  }

  /* ---------- Tipo de vehículo ---------- */
  const decir = (re: RegExp, tipo: string, es: string) => {
    const m = re.exec(plano);
    if (!m) return false;
    dar('tipo', tipo);
    entendido.push({ dijo: m[0], es });
    return true;
  };
  const esTracto = modelo?.clase === 'tracto';
  // «Hilux con trailer»: aquí el trailer es un remolque, no un tractocamión.
  const chico = (modelo && !esTracto && modelo.clase !== 'ambos') || (!modelo && (CAMIONETA.test(plano) || AUTO.test(plano)));
  if (!dados.tipo) {
    if (!chico && decir(FULL, 'full', 'tractocamión con dos cajas')) void 0;
    else if (!chico && decir(TRACTO, 'tracto', 'tractocamión')) void 0;
    // Un «tracto rabón» o «tracto torton» sigue siendo tractocamión; sus ejes se preguntan.
    else if (esTracto) dar('tipo', 'tracto', 'ficha');
    else if (decir(RABON, 'rabon', 'camión de dos ejes con rueda trasera doble')) void 0;
    else if (decir(TORTON, 'torton', 'camión de tres ejes')) void 0;
    else if (modelo && modelo.clase !== 'ambos') dar('tipo', modelo.clase, 'ficha');
    else if (modelo) void 0;
    else if (decir(CAMIONETA, 'camioneta', 'camioneta')) void 0;
    else if (decir(CAMION, 'camion', 'camión')) void 0;
    else if (decir(AUTO, 'camioneta', 'auto')) dar('atras', 'sencilla');
  }
  const tipo = dados.tipo?.valor;

  /* ---------- Ruedas y ejes ---------- */
  const rueda = /\bdobles? (?:rodad[ao]s?|ruedas?)\b|\brodad[ao]s? dobles?\b/.exec(plano) ?? /\brodad[ao]s? sencill[ao]s?\b/.exec(plano);
  const traccion = /\b([46]) ?x ?([24])\b/.exec(plano);
  if (tipo === 'camioneta' || tipo === 'camion') {
    if (rueda) {
      dar('atras', rueda[0].includes('sencill') ? 'sencilla' : 'doble');
      entendido.push({ dijo: rueda[0], es: rueda[0].includes('sencill') ? 'una llanta por lado atrás' : 'dos llantas por lado atrás' });
    } else if (tipo === 'camion' && traccion?.[1] === '6') {
      dar('atras', 'dos-ejes');
      entendido.push({ dijo: traccion[0], es: 'tres ejes' });
    } else if (tipo === 'camion' && /\b(?:3|tres) ejes\b/.test(plano)) {
      dar('atras', 'dos-ejes');
      entendido.push({ dijo: 'tres ejes', es: 'dos ejes atrás' });
    } else if (modelo?.confirmado && modelo.atras.length === 1) dar('atras', modelo.atras[0]!, 'ficha');
  }
  // Un M2 6x4 puede ser torton o tractocamión: el dato espera a que se sepa cuál.
  if (modelo?.clase === 'ambos' && !tipo && traccion?.[1] === '6') {
    dar('atras', 'dos-ejes');
    dar('ejesTracto', '3');
    entendido.push({ dijo: traccion[0], es: 'tres ejes' });
  }
  if ((tipo === 'tracto' || tipo === 'full') && traccion && !dados.ejesTracto) {
    dar('ejesTracto', traccion[1] === '6' ? '3' : '2');
    entendido.push({ dijo: traccion[0], es: traccion[1] === '6' ? 'tractocamión de tres ejes' : 'tractocamión de dos ejes' });
  }

  /* ---------- Caja o remolque ---------- */
  const cuerpo = CUERPOS.map(([re, clave, es]) => ({ m: re.exec(plano), clave, es })).find((c) => c.m);
  const aparte = APARTE.exec(plano);
  const unitario = tipo !== 'tracto' && tipo !== 'full';
  if (cuerpo?.m) entendido.push({ dijo: cuerpo.m[0], es: !cuerpo.clave ? 'una caja, sin decir de qué tipo' : fold(cuerpo.es) === cuerpo.m[0] ? 'tipo de caja o remolque' : cuerpo.es });
  if (unitario && NO_APARTE.test(plano)) dar('remolque', 'no');
  else if (unitario && aparte && (tipo || modelo)) {
    dar('remolque', 'si');
    entendido.push({ dijo: 'remolque', es: 'jala un remolque aparte' });
  }
  // Lo que va después de «remolque» describe al remolque; antes, a la carrocería del camión.
  const delRemolque = !unitario || !tipo || (aparte && cuerpo?.m && cuerpo.m.index > aparte.index);
  if (cuerpo?.clave && delRemolque) dar('subTipo', cuerpo.clave);

  const soloRemolque = !tipo && !modelo && !marca && (Boolean(cuerpo) || /\b(?:semi)?rremolques?\b|\bremolques?\b|\bsemis?\b/.test(plano));
  return {
    ...base,
    modelo,
    marca,
    soloRemolque,
    moto: false,
    remolqueSeguro: soloRemolque || Boolean(aparte && delRemolque && tipo),
    desconocido: !tipo && !modelo && !soloRemolque,
    cuerpo: cuerpo?.clave ?? null,
    carroceria: (cuerpo?.clave && remolque(cuerpo.clave)?.dibujo) || (cuerpo?.es === 'contenedor' ? 'contenedor' : 'caja'),
  };
}
