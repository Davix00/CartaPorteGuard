/**
 * Qué falta preguntar, en orden, según lo que ya se sabe. Una respuesta de la persona siempre manda sobre
 * lo que dijo el texto o la ficha. Nada se da por hecho: flete, carga útil y permiso solo salen de aquí.
 */
import type { Lectura } from './leer.ts';
import type { Atras } from './modelos.ts';
import { REMOLQUES, type Carroceria } from './remolques.ts';

export type IdPregunta =
  | 'tipo' | 'atras' | 'remolque' | 'ejesRem' | 'ejesTracto' | 'ejesSemi' | 'union' | 'ejesSegunda' | 'subTipo' | 'subTipo2'
  | 'grua' | 'letra' | 'permisoGrua'
  | 'flete' | 'carga' | 'persona' | 'permiso';
export type Respuestas = Partial<Record<IdPregunta, string>>;

export interface Opcion {
  valor: string;
  etiqueta: string;
  detalle?: string;
  /** Clave que se dibuja junto a la opción. */
  dibujo?: string;
  carroceria?: Carroceria;
  /** Va en la lista desplegable, no como botón. */
  extra?: true;
}

export interface Pregunta {
  id: IdPregunta;
  titulo: string;
  /** Nombre en la lista de respuestas. */
  corta: string;
  ayuda?: string;
  opciones: readonly Opcion[];
}

export interface Caso {
  lectura: Lectura;
  respuestas: Respuestas;
}

/** «Otra cantidad de ejes»: el catálogo no tiene clave y así se dice. */
export const OTRO = 'otro';

/** Los full del catálogo: ejes del tractocamión, de la primera caja, cómo se une la segunda y sus ejes. */
export const FULLES = ['T2S1R2', 'T2S1R3', 'T2S2R2', 'T3S1R2', 'T3S1R3', 'T3S2R2', 'T3S2R3', 'T3S2R4', 'T2S2S2', 'T3S2S2', 'T3S3S2'] as const;

const numeros = ['cero', 'Un eje', 'Dos ejes', 'Tres ejes', 'Cuatro ejes'];
const OTRA_CANTIDAD: Opcion = { valor: OTRO, etiqueta: 'Otra cantidad' };
const ejes = (lista: readonly string[], dibujo?: (n: string) => string): Opcion[] => [
  ...lista.map((n): Opcion => ({ valor: n, etiqueta: numeros[Number(n)]!, ...(dibujo ? { dibujo: dibujo(n) } : {}) })),
  OTRA_CANTIDAD,
];
const unicos = (l: readonly string[]) => [...new Set(l)].sort();

const TIPOS: readonly Opcion[] = [
  { valor: 'camioneta', etiqueta: 'Camioneta', detalle: 'Dos ejes: pick up, van o chasis', dibujo: 'VL' },
  { valor: 'rabon', etiqueta: 'Rabón', detalle: 'Dos ejes, rueda doble atrás', dibujo: 'C2' },
  { valor: 'torton', etiqueta: 'Torton', detalle: 'Tres ejes', dibujo: 'C3' },
  { valor: 'tracto', etiqueta: 'Tractocamión', detalle: 'Jala una caja', dibujo: 'T3S2' },
  { valor: 'full', etiqueta: 'Full', detalle: 'Jala dos cajas', dibujo: 'T3S2R4' },
];

const AUTO: Opcion = { valor: 'camioneta', etiqueta: 'Auto', detalle: 'Dos ejes y cuatro llantas', dibujo: 'VL' };
const GRUA: Opcion = { valor: 'grua', etiqueta: 'Grúa', detalle: 'Arrastra o carga otros vehículos', dibujo: 'GRUA' };
/** Peso bruto de diseño del camión para cada tipo de grúa: tablas 1 y 2 de la NOM-053-SCT-2-2023. */
const LETRAS: readonly (readonly [string, string])[] = [['A', 'De 5,800 a 7,499 kg'], ['B', 'De 7,500 a 11,999 kg'], ['C', 'De 12,000 a 16,999 kg'], ['D', '17,000 kg o más']];

const ATRAS: Record<Atras, Opcion> = {
  sencilla: { valor: 'sencilla', etiqueta: 'Un eje, rueda sencilla', detalle: 'Una llanta por lado atrás: 4 en total', dibujo: 'VL' },
  doble: { valor: 'doble', etiqueta: 'Un eje, rueda doble', detalle: 'Dos llantas por lado atrás: 6 en total', dibujo: 'C2' },
  'dos-ejes': { valor: 'dos-ejes', etiqueta: 'Dos ejes atrás', detalle: 'Tres ejes en total', dibujo: 'C3' },
};

const subTipos = (): Opcion[] => REMOLQUES.map((r) => ({ valor: r.clave, etiqueta: r.nombre, ...(r.comun ? {} : { extra: true as const }) }));

/** Valor vigente de una pregunta: la respuesta de la persona o, si no hay, lo que dijo el texto o la ficha. */
export function valor(c: Caso, id: IdPregunta): string | undefined {
  if (c.respuestas[id] !== undefined) return c.respuestas[id];
  // Los ejes de una caja que se escribió sola no dicen cuál de las dos de un full es.
  if (id === 'ejesSemi' && c.respuestas.tipo === 'full' && c.lectura.dados.tipo?.valor !== 'full') return undefined;
  // «Kenworth con plataforma» que resulta ser un torton: la plataforma puede ir montada. Se pregunta.
  if (id === 'subTipo' && !c.lectura.remolqueSeguro && !ARRASTRA.has(valor(c, 'tipo') ?? '')) return undefined;
  return c.lectura.dados[id]?.valor;
}

/** Tipos que siempre jalan una caja. */
const ARRASTRA = new Set(['tracto', 'full']);

/** De dónde salió el valor vigente. */
export function origen(c: Caso, id: IdPregunta): 'respuesta' | 'texto' | 'ficha' | undefined {
  return c.respuestas[id] !== undefined ? 'respuesta' : c.lectura.dados[id]?.origen;
}

/** Un auto comparte clave con las camionetas (VL), pero no se le llama así ni se le habla de cajas. */
export const esAuto = (c: Caso) => c.lectura.auto && valor(c, 'tipo') === 'camioneta';

function crear(c: Caso, id: IdPregunta): Pregunta {
  const { lectura } = c;
  const v = (x: IdPregunta) => valor(c, x);
  const full = v('tipo') === 'full';
  switch (id) {
    case 'tipo':
      if (lectura.modelo?.clase === 'ambos' && lectura.dados.tipo?.valor !== 'grua' && !lectura.conflicto) {
        return {
          id, corta: 'Cómo está armado', titulo: `¿Cómo está armado tu ${lectura.modelo.nombre}?`, ayuda: 'Este modelo se vende de las dos formas y la clave cambia.',
          opciones: [
            { valor: 'camion', etiqueta: 'Con carrocería propia', detalle: 'La caja o plataforma va montada en el chasis', dibujo: 'C2' },
            { valor: 'tracto', etiqueta: 'Como tractocamión', detalle: 'Trae quinta rueda y jala una caja', dibujo: 'T2S2' },
            { valor: 'full', etiqueta: 'Como full', detalle: 'Jala dos cajas', dibujo: 'T3S2R4' },
          ],
        };
      }
      return {
        id, corta: 'Tipo de vehículo', opciones: lectura.dados.tipo?.valor === 'grua' ? [...TIPOS, GRUA] : lectura.auto ? [AUTO, ...TIPOS.slice(1)] : TIPOS,
        titulo: lectura.soloRemolque ? '¿Qué vehículo lo mueve?' : '¿A cuál se parece?',
        ayuda: lectura.soloRemolque ? 'Lo que escribiste es la caja o el remolque. La clave depende también del vehículo que lo lleva.' : 'Fíjate en los ejes y en cuántas cajas jala.',
      };
    case 'atras': {
      const m = lectura.modelo;
      const deFicha = c.respuestas.tipo === undefined && m?.confirmado ? m.atras : [];
      const unEje = v('tipo') === 'camioneta' || (v('tipo') === 'camion' && lectura.ejes === 2);
      const lista: readonly Atras[] = deFicha.length > 1 ? deFicha : unEje ? ['sencilla', 'doble'] : ['sencilla', 'doble', 'dos-ejes'];
      return {
        id, corta: 'Ruedas de atrás', titulo: '¿Cómo son las ruedas de atrás?', opciones: lista.map((a) => ATRAS[a]),
        ayuda: `${deFicha.length > 1 ? 'Este modelo existe en más de una versión y la clave cambia.' : m && !m.confirmado ? 'No pude confirmarlo en una ficha de este modelo.' : 'De esto depende la clave.'} Cuenta las llantas de un solo lado.`,
      };
    }
    case 'remolque':
      return {
        id, corta: 'Remolque aparte', titulo: '¿Jala un remolque aparte?',
        ayuda: `Un remolque se engancha y tiene sus propios ejes y su propia placa.${esAuto(c) ? '' : ' La caja o plataforma montada en el chasis no cuenta.'}`,
        opciones: [
          { valor: 'no', etiqueta: 'No', detalle: 'La carga va en el propio vehículo' },
          { valor: 'si', etiqueta: 'Sí', detalle: 'Lleva uno enganchado' },
        ],
      };
    case 'ejesRem':
      return { id, corta: 'Ejes del remolque', titulo: '¿Cuántos ejes tiene el remolque?', ayuda: 'Solo los del remolque, sin los del camión.', opciones: ejes(['2', '3'], (n) => `${motorUnitario(c) ?? 'C2'}R${n}`) };
    case 'ejesTracto':
      return {
        id, corta: 'Ejes del tractocamión', titulo: '¿Cuántos ejes tiene el tractocamión?', ayuda: 'Cuenta también el de adelante. Sin la caja.',
        opciones: [
          { valor: '2', etiqueta: 'Dos ejes', detalle: 'Uno adelante y uno atrás', dibujo: 'T2S2' },
          { valor: '3', etiqueta: 'Tres ejes', detalle: 'Uno adelante y dos atrás', dibujo: 'T3S2' },
          OTRA_CANTIDAD,
        ],
      };
    case 'ejesSemi': {
      const t = v('ejesTracto') ?? '3';
      const lista = full ? unicos(FULLES.filter((k) => k[1] === t).map((k) => k[3]!)) : ['1', '2', '3'];
      return {
        id, corta: full ? 'Ejes de la primera caja' : 'Ejes de la caja', titulo: full ? '¿Cuántos ejes tiene la primera caja?' : '¿Cuántos ejes tiene la caja o remolque?',
        ayuda: 'Solo los de la caja, sin los del tractocamión.', opciones: ejes(lista, full ? undefined : (n) => `T${t}S${n}`),
      };
    }
    case 'union': {
      const inicio = `T${v('ejesTracto')}S${v('ejesSemi')}`;
      const dolly = FULLES.find((k) => k.startsWith(`${inicio}R`));
      const encima = FULLES.find((k) => k.startsWith(`${inicio}S`));
      return {
        id, corta: 'Unión de las cajas', titulo: '¿Cómo se une la segunda caja?',
        opciones: [
          { valor: 'dolly', etiqueta: 'Con dolly', detalle: 'La segunda caja va sobre un carrito con ejes', ...(dolly ? { dibujo: dolly } : {}) },
          { valor: 'encima', etiqueta: 'Sin dolly', detalle: 'La segunda caja se apoya en la primera', ...(encima ? { dibujo: encima } : {}) },
        ],
      };
    }
    case 'ejesSegunda': {
      const inicio = `T${v('ejesTracto')}S${v('ejesSemi')}${v('union') === 'encima' ? 'S' : 'R'}`;
      return {
        id, corta: 'Ejes de la segunda caja', titulo: '¿Cuántos ejes tiene la segunda caja?', ayuda: v('union') === 'encima' ? 'Solo los de la segunda caja.' : 'Cuenta también los del dolly.',
        opciones: ejes(unicos(FULLES.filter((k) => k.startsWith(inicio)).map((k) => k[5]!)), (n) => `${inicio}${n}`),
      };
    }
    case 'subTipo': {
      const dudoso = lectura.remolqueDudoso;
      if (dudoso && !full) {
        const primero: Opcion[] = [
          { valor: 'CTR014', etiqueta: 'Góndola madrina', detalle: 'Lleva autos' },
          { valor: 'CTR031', etiqueta: 'Volteo', detalle: 'Descarga material inclinando la caja' },
        ];
        return {
          id, corta: 'Tipo de remolque', titulo: `¿Qué tipo de ${dudoso} es?`, ayuda: `El catálogo no trae «${dudoso}» a secas. Elige el tipo que corresponde a tu remolque.`,
          opciones: [...primero, ...subTipos().filter((o) => !primero.some((x) => x.valor === o.valor))],
        };
      }
      return { id, corta: full ? 'Tipo de la primera caja' : 'Tipo de remolque', titulo: full ? '¿De qué tipo es la primera caja?' : '¿Qué tipo de caja o remolque jala?', opciones: subTipos() };
    }
    case 'grua':
      return {
        id, corta: 'Clase de grúa', titulo: '¿Qué grúa es?', ayuda: 'El catálogo tiene claves propias para las grúas que arrastran o cargan vehículos.',
        opciones: [
          { valor: 'pluma', etiqueta: 'De pluma', detalle: 'Levanta un extremo del vehículo y lo arrastra', dibujo: 'GPLUTA' },
          { valor: 'plataforma', etiqueta: 'De plataforma', detalle: 'Sube el vehículo completo', dibujo: 'GPLATA' },
          { valor: 'servicio', etiqueta: 'Otra del servicio de grúas', detalle: 'No es de pluma ni de plataforma' },
          { valor: 'industrial', etiqueta: 'Grúa industrial', detalle: 'Levanta cargas, no da servicio de arrastre' },
          { valor: OTRO, etiqueta: 'No sé' },
        ],
      };
    case 'letra':
      return {
        id, corta: 'Tipo de grúa', titulo: '¿Qué tipo de grúa es: A, B, C o D?',
        ayuda: 'Viene en la placa de especificaciones del equipo. Los kilos son el peso bruto de diseño del camión según la NOM-053-SCT-2-2023; si tu grúa es anterior, guíate por su placa.',
        opciones: [...LETRAS.map(([l, detalle]): Opcion => ({ valor: l, etiqueta: `Tipo ${l}`, detalle })), { valor: OTRO, etiqueta: 'No sé' }],
      };
    case 'permisoGrua':
      return {
        id, corta: 'Servicio del permiso', titulo: '¿Para qué servicio es tu permiso?', ayuda: 'Lo dice el permiso de la SICT.',
        opciones: [
          { valor: 'TPAF12', etiqueta: 'Arrastre' },
          { valor: 'TPAF13', etiqueta: 'Arrastre, arrastre y salvamento, y depósito de vehículos' },
          { valor: OTRO, etiqueta: 'Otro, o no sé' },
        ],
      };
    case 'subTipo2':
      return {
        id, corta: 'Tipo de la segunda caja', titulo: '¿Y la segunda caja?',
        opciones: [{ valor: 'igual', etiqueta: 'Igual que la primera' }, ...subTipos()],
      };
    case 'flete':
      return {
        id, corta: 'Flete', titulo: '¿Cobras el flete o mueves lo tuyo?',
        opciones: [
          { valor: 'propio', etiqueta: 'Muevo lo mío', detalle: 'La mercancía es mía o de mi empresa y no cobro por llevarla' },
          { valor: 'cobro', etiqueta: 'Cobro el flete', detalle: 'Llevo mercancía de otros y me pagan por eso' },
        ],
      };
    case 'carga':
      return {
        id, corta: 'Carga útil', titulo: '¿Cuánto puede cargar?', ayuda: 'El máximo que aguanta el vehículo, no lo que llevas hoy. Viene en la ficha técnica o en la placa de la puerta.',
        opciones: [
          { valor: 'menos4', etiqueta: 'Menos de 4 toneladas' },
          { valor: 'de4a8', etiqueta: 'De 4 a 8 toneladas' },
          { valor: 'mas8', etiqueta: 'Más de 8 toneladas' },
        ],
      };
    case 'persona':
      return {
        id, corta: 'Quién la mueve', titulo: '¿Eres empresa o persona física?', ayuda: 'El límite de carga para no necesitar permiso es distinto.',
        opciones: [
          { valor: 'moral', etiqueta: 'Empresa (persona moral)' },
          { valor: 'fisica', etiqueta: 'Persona física' },
        ],
      };
    case 'permiso':
      return {
        id, corta: 'Permiso', titulo: '¿El vehículo tiene permiso de la SICT?', ayuda: 'Es el permiso para circular con carga por caminos federales. No es la placa ni la tarjeta de circulación.',
        opciones: [
          { valor: 'sict', etiqueta: 'Sí, de la SICT' },
          { valor: 'local', etiqueta: 'Solo uno local o estatal' },
          { valor: 'no', etiqueta: 'No tiene permiso' },
        ],
      };
  }
}

/** VL, C2 o C3 según el tipo y las ruedas; `null` si falta saberlo o es un tractocamión. */
export function motorUnitario(c: Caso): 'VL' | 'C2' | 'C3' | null {
  const tipo = valor(c, 'tipo');
  if (tipo === 'rabon') return 'C2';
  if (tipo === 'torton') return 'C3';
  if (tipo !== 'camioneta' && tipo !== 'camion') return null;
  const a = valor(c, 'atras');
  if (a === 'dos-ejes') return tipo === 'camion' ? 'C3' : null;
  return a === 'sencilla' ? 'VL' : a === 'doble' ? 'C2' : null;
}

/** Lo que se sabe sin preguntar vale si es una opción, o un tipo que el texto dijo aunque ese modelo no lo pregunte así. */
const TIPOS_DEL_TEXTO = new Set(['camion', 'rabon', 'torton', 'grua']);
function sirve(c: Caso, p: Pregunta, actual: string | undefined): actual is string {
  if (actual === undefined) return false;
  return p.opciones.some((o) => o.valor === actual) || (p.id === 'tipo' && c.respuestas.tipo === undefined && TIPOS_DEL_TEXTO.has(actual));
}

/** Cómo se lee el valor vigente en la lista de respuestas. */
export function etiqueta(p: Pregunta & { valor?: string }): string {
  return (p.opciones.find((o) => o.valor === p.valor) ?? TIPOS.find((o) => p.id === 'tipo' && o.valor === p.valor))?.etiqueta ?? 'Camión';
}

/**
 * Lugar de una pregunta entre las que de verdad se hacen. No cuentan las que ya contestó el texto, la ficha o
 * el dibujo elegido, aunque se vuelvan a abrir: para esas es `null`.
 */
export function numeracion(c: Caso, preguntas: readonly Pregunta[], id: IdPregunta): { numero: number; total: number } | null {
  const hechas = preguntas.filter((p) => {
    if (p.id === 'tipo' && !c.lectura.texto) return false;
    const { [p.id]: _, ...otras } = c.respuestas;
    const antes: Caso = { lectura: c.lectura, respuestas: otras };
    return !sirve(antes, crear(antes, p.id), valor(antes, p.id));
  });
  const i = hechas.findIndex((p) => p.id === id);
  return i < 0 ? null : { numero: i + 1, total: hechas.length };
}

/** Preguntas que aplican con lo que se sabe hasta ahora, en orden y con su valor vigente (o sin él, si falta). */
export function preguntasDe(c: Caso): (Pregunta & { valor?: string })[] {
  if (c.lectura.moto || c.lectura.pasajeros) return [];
  const lista: (Pregunta & { valor?: string })[] = [];
  /** Agrega la pregunta y devuelve su valor si es una de sus opciones. */
  const poner = (id: IdPregunta): string | undefined => {
    const p = crear(c, id);
    const actual = valor(c, id);
    const ok = sirve(c, p, actual);
    lista.push({ ...p, ...(ok ? { valor: actual } : {}) });
    return ok ? actual : undefined;
  };

  const tipo = poner('tipo');
  if (!tipo) return lista;
  if (tipo === 'grua') {
    const g = poner('grua');
    if (!g || g === OTRO || g === 'industrial') return lista;
    if (g !== 'servicio') {
      const l = poner('letra');
      if (!l || l === OTRO) return lista;
    }
  } else if (tipo === 'tracto' || tipo === 'full') {
    const t = poner('ejesTracto');
    if (!t || t === OTRO) return lista;
    const s = poner('ejesSemi');
    if (!s || s === OTRO) return lista;
    if (tipo === 'full') {
      const u = poner('union');
      // Una unión que no existe con esas cajas no tiene clave: no se sigue preguntando.
      if (!u || !FULLES.some((k) => k.startsWith(`T${t}S${s}${u === 'dolly' ? 'R' : 'S'}`))) return lista;
      const e = poner('ejesSegunda');
      if (!e || e === OTRO) return lista;
    }
    if (!poner('subTipo')) return lista;
    if (tipo === 'full' && !poner('subTipo2')) return lista;
  } else {
    if ((tipo === 'camioneta' || tipo === 'camion') && !poner('atras')) return lista;
    const r = poner('remolque');
    if (!r) return lista;
    if (r === 'si') {
      if (motorUnitario(c) !== 'VL') {
        const e = poner('ejesRem');
        if (!e || e === OTRO) return lista;
      }
      if (!poner('subTipo')) return lista;
    }
  }
  const flete = poner('flete');
  if (!flete) return lista;
  if (flete === 'propio') {
    const carga = poner('carga');
    if (!carga || (carga === 'de4a8' && !poner('persona'))) return lista;
  }
  if (poner('permiso') === 'sict' && tipo === 'grua' && flete === 'cobro') poner('permisoGrua');
  return lista;
}
