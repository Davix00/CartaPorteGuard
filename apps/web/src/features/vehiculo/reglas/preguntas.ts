/**
 * Qué falta preguntar, en orden, según lo que ya se sabe. Una respuesta de la persona siempre manda sobre
 * lo que dijo el texto o la ficha. Nada se da por hecho: flete, carga útil y permiso solo salen de aquí.
 */
import type { Lectura } from './leer.ts';
import type { Atras } from './modelos.ts';
import { REMOLQUES, type Carroceria } from './remolques.ts';

export type IdPregunta =
  | 'tipo' | 'atras' | 'remolque' | 'ejesRem' | 'ejesTracto' | 'ejesSemi' | 'union' | 'ejesSegunda' | 'subTipo' | 'subTipo2'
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

const ATRAS: Record<Atras, Opcion> = {
  sencilla: { valor: 'sencilla', etiqueta: 'Un eje, rueda sencilla', detalle: 'Una llanta por lado atrás: 4 en total', dibujo: 'VL' },
  doble: { valor: 'doble', etiqueta: 'Un eje, rueda doble', detalle: 'Dos llantas por lado atrás: 6 en total', dibujo: 'C2' },
  'dos-ejes': { valor: 'dos-ejes', etiqueta: 'Dos ejes atrás', detalle: 'Tres ejes en total', dibujo: 'C3' },
};

const subTipos = (): Opcion[] => REMOLQUES.map((r) => ({ valor: r.clave, etiqueta: r.nombre, ...(r.comun ? {} : { extra: true as const }) }));

/** Valor vigente de una pregunta: la respuesta de la persona o, si no hay, lo que dijo el texto o la ficha. */
export function valor(c: Caso, id: IdPregunta): string | undefined {
  if (c.respuestas[id] !== undefined) return c.respuestas[id];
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

function crear(c: Caso, id: IdPregunta): Pregunta {
  const { lectura } = c;
  const v = (x: IdPregunta) => valor(c, x);
  const full = v('tipo') === 'full';
  switch (id) {
    case 'tipo':
      if (lectura.modelo?.clase === 'ambos') {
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
        id, corta: 'Tipo de vehículo', opciones: TIPOS,
        titulo: lectura.soloRemolque ? '¿Qué vehículo lo mueve?' : '¿A cuál se parece?',
        ayuda: lectura.soloRemolque ? 'Lo que escribiste es la caja o el remolque. La clave depende también del vehículo que lo lleva.' : 'Fíjate en los ejes y en cuántas cajas jala.',
      };
    case 'atras': {
      const m = lectura.modelo;
      const deFicha = c.respuestas.tipo === undefined && m?.confirmado ? m.atras : [];
      const lista: readonly Atras[] = deFicha.length > 1 ? deFicha : v('tipo') === 'camioneta' ? ['sencilla', 'doble'] : ['sencilla', 'doble', 'dos-ejes'];
      return {
        id, corta: 'Ruedas de atrás', titulo: '¿Cómo son las ruedas de atrás?', opciones: lista.map((a) => ATRAS[a]),
        ayuda: `${deFicha.length > 1 ? 'Este modelo existe en más de una versión y la clave cambia.' : m && !m.confirmado ? 'No pude confirmarlo en una ficha de este modelo.' : 'De esto depende la clave.'} Cuenta las llantas de un solo lado.`,
      };
    }
    case 'remolque':
      return {
        id, corta: 'Remolque aparte', titulo: '¿Jala un remolque aparte?',
        ayuda: 'Un remolque se engancha y tiene sus propios ejes y su propia placa. La caja o plataforma montada en el chasis no cuenta.',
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
    case 'subTipo':
      return { id, corta: full ? 'Tipo de la primera caja' : 'Tipo de remolque', titulo: full ? '¿De qué tipo es la primera caja?' : '¿Qué tipo de caja o remolque jala?', opciones: subTipos() };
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

/** Preguntas que aplican con lo que se sabe hasta ahora, en orden y con su valor vigente (o sin él, si falta). */
export function preguntasDe(c: Caso): (Pregunta & { valor?: string })[] {
  if (c.lectura.moto) return [];
  const lista: (Pregunta & { valor?: string })[] = [];
  /** Agrega la pregunta y devuelve su valor si es una de sus opciones. */
  const poner = (id: IdPregunta): string | undefined => {
    const p = crear(c, id);
    const actual = valor(c, id);
    const sirve = p.opciones.some((o) => o.valor === actual) || (id === 'tipo' && c.respuestas.tipo === undefined && actual === 'camion');
    lista.push({ ...p, ...(sirve && actual ? { valor: actual } : {}) });
    return sirve ? actual : undefined;
  };

  const tipo = poner('tipo');
  if (!tipo) return lista;
  if (tipo === 'tracto' || tipo === 'full') {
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
  poner('permiso');
  return lista;
}
