/** De las respuestas a los datos del nodo Autotransporte, cada uno con su motivo. */
import { motorUnitario, OTRO, preguntasDe, valor, type Caso, type IdPregunta } from './preguntas.ts';

const CONFIG: ReadonlySet<IdPregunta> = new Set(['tipo', 'atras', 'remolque', 'ejesRem', 'ejesTracto', 'ejesSemi', 'union', 'ejesSegunda', 'grua', 'letra']);
const GRUA = /^(?:GPLUT|GPLAT)([A-D])$/;

/** Las claves del servicio de grúas: no describen ejes ni admiten remolque. */
export const esGrua = (k: string) => k === 'OTROSG' || GRUA.test(k);

/** Clave de c_ConfigAutotransporte, o `null` si falta un dato o el catálogo no trae esa combinación. */
export function clave(c: Caso): string | null {
  const ps = preguntasDe(c).filter((p) => CONFIG.has(p.id));
  if (!ps.length || ps.some((p) => !p.valor || p.valor === OTRO)) return null;
  const tiene = (id: IdPregunta) => ps.find((p) => p.id === id)?.valor;
  const tipo = tiene('tipo');
  if (tiene('grua') === 'industrial') return null;
  if (tipo === 'grua') return tiene('grua') === 'servicio' ? 'OTROSG' : `${tiene('grua') === 'pluma' ? 'GPLUT' : 'GPLAT'}${tiene('letra')}`;
  if (tipo === 'tracto') return `T${tiene('ejesTracto')}S${tiene('ejesSemi')}`;
  if (tipo === 'full') return tiene('ejesSegunda') ? `T${tiene('ejesTracto')}S${tiene('ejesSemi')}${tiene('union') === 'dolly' ? 'R' : 'S'}${tiene('ejesSegunda')}` : null;
  const motor = motorUnitario(c);
  if (!motor) return null;
  return tiene('ejesRem') ? `${motor}R${tiene('ejesRem')}` : motor;
}

/** Ya se contestó todo lo de ejes y llantas, pero el catálogo no trae una clave para eso. */
export function sinClave(c: Caso): boolean {
  if (c.lectura.moto || c.lectura.pasajeros) return true;
  const ps = preguntasDe(c);
  return ps.every((p) => p.valor) && clave(c) === null;
}

/** Claves que siguen siendo posibles con lo que se sabe. */
export function posibles(c: Caso): string[] {
  const hallo = new Set<string>();
  const explorar = (caso: Caso) => {
    const falta = preguntasDe(caso).find((p) => CONFIG.has(p.id) && !p.valor);
    if (!falta) {
      const k = clave(caso);
      if (k) hallo.add(k);
      return;
    }
    for (const o of falta.opciones) if (o.valor !== OTRO) explorar({ ...caso, respuestas: { ...caso.respuestas, [falta.id]: o.valor } });
  };
  if (!c.lectura.moto && !c.lectura.pasajeros) explorar(c);
  return [...hallo].sort();
}

/** SubTipoRem de cada remolque que se captura; vacío si no lleva. */
export function subTipos(c: Caso): string[] {
  const uno = valor(c, 'subTipo');
  const k = clave(c);
  if (!k || !uno) return [];
  if (valor(c, 'tipo') === 'full') {
    const dos = valor(c, 'subTipo2');
    return [uno, !dos || dos === 'igual' ? uno : dos];
  }
  return valor(c, 'tipo') === 'tracto' || valor(c, 'remolque') === 'si' ? [uno] : [];
}

/** Texto que pide el SAT cuando no se requiere permiso. */
export const SIN_PERMISO = 'Permiso no contemplado en el catálogo';

export interface Permiso {
  /** Clave de c_TipoPermiso, o `null` si con esas respuestas falta tramitar un permiso. */
  clave: 'TPAF01' | 'TPAF02' | 'TPAF12' | 'TPAF13' | 'TPXX00' | null;
  /** Frase fija para NumPermisoSCT; `null` si se escribe el número del permiso (o si no hay permiso). */
  frase: string | null;
  porque: string;
  porqueNumero: string;
  /** Ya tiene permiso, pero falta saber cuál de las claves le toca. */
  porElegir?: true;
  /** Algo que no pude confirmar y toca revisar con un gestor. */
  duda?: string;
}

/** Qué va en PermSCT y NumPermisoSCT. `null` si falta alguna respuesta. */
export function permiso(c: Caso): Permiso | null {
  const flete = valor(c, 'flete');
  const tiene = valor(c, 'permiso');
  const carga = valor(c, 'carga');
  const persona = valor(c, 'persona');
  if (!flete || !tiene) return null;
  const propio = flete === 'propio';
  if (propio && (!carga || (carga === 'de4a8' && !persona))) return null;
  const exento = propio && (carga === 'menos4' || (carga === 'de4a8' && persona === 'moral'));

  const grua = valor(c, 'tipo') === 'grua';

  if (tiene === 'sict' && grua && !propio) {
    const servicio = valor(c, 'permisoGrua');
    if (!servicio) return null;
    if (servicio !== 'TPAF12' && servicio !== 'TPAF13') {
      return {
        clave: null, frase: null, porElegir: true,
        porque: 'Para grúas el catálogo trae TPAF12 (arrastre) y TPAF13 (arrastre, salvamento y depósito). Busca en tu permiso para qué servicio es.',
        porqueNumero: 'Es el número que viene en el permiso de la SICT.',
      };
    }
    return { clave: servicio, frase: null, porque: 'Es la clave del servicio que dice tu permiso.', porqueNumero: 'Es el número que viene en el permiso de la SICT, no la placa.' };
  }
  if (tiene === 'sict') {
    return {
      clave: propio ? 'TPAF02' : 'TPAF01',
      frase: null,
      porque: propio ? 'Mueves mercancía propia con un permiso de transporte privado.' : 'Cobras el flete. TPAF01 es para carga general; si tu permiso es de carga especializada, la clave es otra.',
      porqueNumero: 'Es el número que viene en el permiso de la SICT, no la placa.',
      ...(valor(c, 'tipo') === 'full'
        ? { duda: 'El catálogo también trae TPAF19, «Autorización expresa para circular en los caminos y puentes de jurisdicción federal con configuraciones de tractocamión doblemente articulado». No encontré en el SAT cuándo se captura para un full. Confírmalo con tu gestor y con el permiso en la mano.' }
        : {}),
    };
  }
  if (tiene === 'local') {
    return {
      clave: 'TPXX00',
      frase: null,
      porque: exento ? 'Tu permiso es local o estatal, no de la SICT.' : 'Tu permiso es local o estatal. Solo sirve si tu ruta no requiere el de la SICT.',
      porqueNumero: 'Con un permiso local o estatal se escribe ese número.',
    };
  }
  if (exento) {
    return {
      clave: 'TPXX00',
      frase: SIN_PERMISO,
      porque: carga === 'menos4' ? 'Mueves lo tuyo, sin cobrar, y tu vehículo carga menos de 4 toneladas: no se requiere permiso.' : 'Tu empresa mueve lo suyo, sin cobrar, y el vehículo carga hasta 8 toneladas: no se requiere permiso.',
      porqueNumero: 'Cuando no se requiere permiso, el SAT pide escribir esta frase tal cual.',
    };
  }
  return {
    clave: null,
    frase: null,
    porque: propio
      ? 'Por la carga útil, este traslado sí requiere permiso de transporte privado (TPAF02) en caminos federales.'
      : grua
        ? 'Dar servicio de grúa en caminos federales requiere permiso de la SICT: TPAF12 o TPAF13, según el servicio.'
        : 'Cobrar el flete en caminos federales requiere permiso de la SICT. Para carga general es TPAF01.',
    porqueNumero: 'Lo tendrás cuando la SICT te dé el permiso.',
  };
}

/** Por qué le toca esa configuración, en una línea. */
export function porqueConfig(k: string): string {
  if (k === 'VL') return 'Tiene dos ejes y cuatro llantas: dos adelante y dos atrás.';
  const tipo = GRUA.exec(k)?.[1];
  if (tipo) return `Dijiste que es una grúa de ${k.startsWith('GPLUT') ? 'pluma' : 'plataforma'} tipo ${tipo}. Las grúas tienen su propia clave, sin contar ejes.`;
  if (k === 'OTROSG') return 'Dijiste que da servicio de grúa, pero no es de pluma ni de plataforma.';
  const m = /^([CT])(\d)(?:([SR])(\d))?(?:([SR])(\d))?$/.exec(k);
  if (!m) return '';
  if (m[1] === 'C') {
    const motor = m[2] === '2' ? 'dos ejes, con rueda trasera doble' : 'tres ejes: uno adelante y dos atrás';
    return m[4] ? `C${m[2]} es el camión de ${m[2]} ejes y R${m[4]} es el remolque de ${m[4]}.` : `Tiene ${motor}.`;
  }
  const n = (x: string | undefined) => (x === '1' ? '1 eje' : `${x} ejes`);
  return `T${m[2]} es el tractocamión de ${m[2]} ejes y S${m[4]} es la caja de ${n(m[4])}.${m[6] ? ` ${m[5]}${m[6]} es la segunda caja, de ${n(m[6])}${m[5] === 'R' ? ' con todo y dolly' : ''}.` : ''}`;
}

export interface ErrorComun {
  id: string;
  titulo: string;
  mal: string;
  bien: string;
  tuCaso: boolean;
}

/** Errores comunes; los de este vehículo van primero. */
export function erroresComunes(k: string, remolques: number, sinPermiso: boolean, auto = false): ErrorComun[] {
  const e: ErrorComun[] = [
    ...(esGrua(k) ? [{ id: 'grua', tuCaso: true, titulo: 'Capturar como remolque el vehículo que llevas', mal: 'Agregar el nodo Remolques con una clave de grúa: el SAT lo rechaza (CP184).', bien: 'El vehículo que arrastras o cargas es la mercancía.' }] : []),
    ...(auto ? [] : [{ id: 'caja', tuCaso: remolques === 0 && !esGrua(k), titulo: 'Capturar la caja propia como remolque', mal: 'Agregar un remolque por la caja montada en el chasis.', bien: 'Remolque es lo que se engancha y tiene su propia placa.' }]),
    { id: 'falta-remolque', tuCaso: remolques > 0 && k !== 'VL', titulo: 'Olvidar el remolque', mal: 'Capturar la clave del conjunto sin el nodo Remolques. El SAT lo rechaza (CP184).', bien: `Agrega ${remolques > 1 ? 'los dos remolques' : 'el remolque'}, con su tipo y su placa.` },
    { id: 'misma-placa', tuCaso: remolques > 0, titulo: 'Repetir la placa', mal: 'Poner la misma placa en el vehículo y en el remolque.', bien: 'Cada uno lleva la suya: PlacaVM y Placa del remolque.' },
    { id: 'peso', tuCaso: true, titulo: 'Escribir el peso en kilos', mal: 'PesoBrutoVehicular = 2300', bien: 'PesoBrutoVehicular = 2.30 (toneladas)' },
    { id: 'placa-permiso', tuCaso: !sinPermiso, titulo: 'Poner la placa como número de permiso', mal: 'Escribir la placa en NumPermisoSCT.', bien: 'Ahí va el número del permiso. La placa va en PlacaVM.' },
    { id: 'no-admite', tuCaso: false, titulo: 'Agregar remolque a una clave que no lo admite', mal: 'C2 o C3 con remolque: el SAT lo rechaza (CP184).', bien: 'Si de verdad jala uno, la clave es otra, como C2R2 o C3R2.' },
  ];
  return e.sort((a, b) => Number(b.tuCaso) - Number(a.tuCaso));
}
