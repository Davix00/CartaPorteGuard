/**
 * Datos fijos y respuestas de la MAQUETA de «Vehículo». No lee texto libre ni trae una lista de modelos:
 * solo conoce los ejemplos y los cinco dibujos de abajo. Las placas, permisos, pólizas y pesos son inventados.
 * Reglas: catálogo c_ConfigAutotransporte, Instructivo de autotransporte 3.1, preguntas frecuentes 19 y 21, LCPAF art. 40.
 */
import type { Carroceria } from './DibujoVehiculo.tsx';

export type IdPregunta = 'llantas' | 'ejesTracto' | 'ejesSemi' | 'full' | 'caja' | 'remolque' | 'flete' | 'carga' | 'persona' | 'permiso';
export type Respuestas = Partial<Record<IdPregunta, string>>;

export interface Opcion {
  valor: string;
  etiqueta: string;
  detalle?: string;
  /** Clave que se dibuja junto a la opción. */
  dibujo?: string;
}

export interface Pregunta {
  id: IdPregunta;
  titulo: string;
  /** Nombre en la lista de respuestas. */
  corta: string;
  ayuda?: string;
  opciones: readonly Opcion[];
}

const PREGUNTAS: Record<IdPregunta, Omit<Pregunta, 'id'>> = {
  llantas: {
    titulo: '¿Cómo es la rueda trasera?',
    corta: 'Rueda trasera',
    ayuda: 'Este vehículo existe en las dos versiones y la clave cambia. Cuenta las llantas de atrás, de un solo lado.',
    opciones: [
      { valor: 'sencilla', etiqueta: 'Sencilla', detalle: 'Una llanta por lado: 4 en total', dibujo: 'VL' },
      { valor: 'doble', etiqueta: 'Doble', detalle: 'Dos llantas por lado: 6 en total', dibujo: 'C2' },
    ],
  },
  ejesTracto: {
    titulo: '¿Cuántos ejes tiene el tractocamión?',
    corta: 'Ejes del tractocamión',
    ayuda: 'Cuenta también el de adelante. Sin la caja.',
    opciones: [
      { valor: '2', etiqueta: 'Dos ejes', detalle: 'Uno adelante y uno atrás' },
      { valor: '3', etiqueta: 'Tres ejes', detalle: 'Uno adelante y dos atrás' },
    ],
  },
  ejesSemi: {
    titulo: '¿Cuántos ejes tiene la caja?',
    corta: 'Ejes de la caja',
    ayuda: 'Solo los de la caja, sin los del tractocamión.',
    opciones: [
      { valor: '1', etiqueta: 'Un eje' },
      { valor: '2', etiqueta: 'Dos ejes' },
      { valor: '3', etiqueta: 'Tres ejes' },
    ],
  },
  full: {
    titulo: '¿Cómo es tu full?',
    corta: 'Tipo de full',
    ayuda: 'Fíjate en los ejes de la segunda caja, contando los del dolly.',
    opciones: [
      { valor: 'T3S2R2', etiqueta: 'Segunda caja con 2 ejes', dibujo: 'T3S2R2' },
      { valor: 'T3S2R3', etiqueta: 'Segunda caja con 3 ejes', dibujo: 'T3S2R3' },
      { valor: 'T3S2R4', etiqueta: 'Segunda caja con 4 ejes', dibujo: 'T3S2R4' },
    ],
  },
  caja: {
    titulo: '¿Qué tipo de caja jala?',
    corta: 'Tipo de caja',
    opciones: [
      { valor: 'CTR007', etiqueta: 'Caja seca' },
      { valor: 'CTR006', etiqueta: 'Caja refrigerada' },
      { valor: 'CTR024', etiqueta: 'Redilas' },
    ],
  },
  remolque: {
    titulo: '¿Jala un remolque aparte?',
    corta: 'Remolque aparte',
    ayuda: 'Un remolque se engancha, tiene sus propios ejes y su propia placa. La caja montada en el chasis no cuenta.',
    opciones: [
      { valor: 'no', etiqueta: 'No', detalle: 'La carga va en su propia caja' },
      { valor: 'si', etiqueta: 'Sí', detalle: 'Lleva uno enganchado' },
    ],
  },
  flete: {
    titulo: '¿Cobras el flete o mueves lo tuyo?',
    corta: 'Flete',
    opciones: [
      { valor: 'propio', etiqueta: 'Muevo lo mío', detalle: 'La mercancía es mía o de mi empresa y no cobro por llevarla' },
      { valor: 'cobro', etiqueta: 'Cobro el flete', detalle: 'Llevo mercancía de otros y me pagan por eso' },
    ],
  },
  carga: {
    titulo: '¿Cuánto puede cargar?',
    corta: 'Carga útil',
    ayuda: 'El máximo que aguanta el vehículo, no lo que llevas hoy.',
    opciones: [
      { valor: 'menos4', etiqueta: 'Menos de 4 toneladas' },
      { valor: 'de4a8', etiqueta: 'De 4 a menos de 8 toneladas' },
      { valor: 'mas8', etiqueta: '8 toneladas o más' },
    ],
  },
  persona: {
    titulo: '¿Quién mueve la mercancía?',
    corta: 'Quién la mueve',
    ayuda: 'El límite de carga para no necesitar permiso es distinto.',
    opciones: [
      { valor: 'fisica', etiqueta: 'Una persona física' },
      { valor: 'moral', etiqueta: 'Una empresa (persona moral)' },
    ],
  },
  permiso: {
    titulo: '¿El vehículo tiene permiso de la SICT?',
    corta: 'Permiso',
    ayuda: 'Es el permiso para circular con carga por caminos federales. No es la placa ni la tarjeta de circulación.',
    opciones: [
      { valor: 'sict', etiqueta: 'Sí, de la SICT' },
      { valor: 'local', etiqueta: 'Solo uno local o estatal' },
      { valor: 'no', etiqueta: 'No tiene permiso' },
    ],
  },
};

export interface Vehiculo {
  id: string;
  nombre: string;
  base: 'ligera' | 'C2' | 'C3' | 'tracto' | 'full';
  carroceria: Carroceria;
  /** Lo que se entendió del texto o del dibujo. */
  leido: string;
  vacioKg: number;
  cargaKg: number;
  respuestas: Respuestas;
}

/** Los tres ejemplos de la maqueta. */
export const EJEMPLOS: readonly Vehiculo[] = [
  {
    id: 'camioneta',
    nombre: 'Nissan NP300 con caja',
    base: 'ligera',
    carroceria: 'caja',
    leido: 'camioneta con caja propia',
    vacioKg: 1480,
    cargaKg: 820,
    respuestas: { llantas: 'sencilla', remolque: 'no', flete: 'propio', carga: 'menos4', permiso: 'no' },
  },
  {
    id: 'tracto',
    nombre: 'Kenworth T680 caja seca 53',
    base: 'tracto',
    carroceria: 'caja',
    leido: 'tractocamión con una caja seca',
    vacioKg: 15500,
    cargaKg: 20000,
    respuestas: { ejesTracto: '3', ejesSemi: '2', caja: 'CTR007', flete: 'cobro', permiso: 'sict' },
  },
  {
    id: 'preguntas',
    nombre: 'Ford F-350 con redilas',
    base: 'ligera',
    carroceria: 'redilas',
    leido: 'camioneta con redilas propias',
    vacioKg: 2900,
    cargaKg: 2400,
    respuestas: {},
  },
];

/** Camino guiado: elegir por dibujo. */
export const TIPOS: readonly (Vehiculo & { dibujo: string; detalle: string })[] = [
  { id: 'g-camioneta', nombre: 'Camioneta', detalle: '2 ejes', dibujo: 'VL', base: 'ligera', carroceria: 'caja', leido: 'camioneta con caja propia', vacioKg: 1480, cargaKg: 820, respuestas: {} },
  { id: 'g-rabon', nombre: 'Rabón', detalle: '2 ejes, doble atrás', dibujo: 'C2', base: 'C2', carroceria: 'caja', leido: 'camión de 2 ejes', vacioKg: 5500, cargaKg: 7000, respuestas: {} },
  { id: 'g-torton', nombre: 'Torton', detalle: '3 ejes', dibujo: 'C3', base: 'C3', carroceria: 'caja', leido: 'camión de 3 ejes', vacioKg: 9000, cargaKg: 13000, respuestas: {} },
  { id: 'g-tracto', nombre: 'Tractocamión', detalle: 'Con una caja', dibujo: 'T3S2', base: 'tracto', carroceria: 'caja', leido: 'tractocamión con una caja', vacioKg: 15500, cargaKg: 20000, respuestas: {} },
  { id: 'g-full', nombre: 'Full', detalle: 'Tractocamión con dos cajas', dibujo: 'T3S2R4', base: 'full', carroceria: 'caja', leido: 'tractocamión con dos cajas', vacioKg: 24000, cargaKg: 36000, respuestas: {} },
];

const conArrastre = (v: Vehiculo) => v.base === 'tracto' || v.base === 'full';

/** Preguntas que aplican a este vehículo con lo respondido hasta ahora, en orden. */
export function preguntasDe(v: Vehiculo, r: Respuestas): Pregunta[] {
  const ids: IdPregunta[] = [];
  if (v.base === 'ligera') ids.push('llantas');
  if (v.base === 'tracto') ids.push('ejesTracto', 'ejesSemi');
  if (v.base === 'full') ids.push('full');
  ids.push(conArrastre(v) ? 'caja' : 'remolque', 'flete');
  if (r.flete === 'propio') {
    ids.push('carga');
    if (r.carga === 'de4a8') ids.push('persona');
  }
  ids.push('permiso');
  return ids.map((id) => ({ id, ...PREGUNTAS[id] }));
}

/** Claves de c_ConfigAutotransporte que siguen siendo posibles; una sola cuando ya se sabe. */
export function configuraciones(v: Vehiculo, r: Respuestas): string[] {
  switch (v.base) {
    case 'ligera':
      return r.llantas === 'sencilla' ? ['VL'] : r.llantas === 'doble' ? ['C2'] : ['VL', 'C2'];
    case 'tracto': {
      const t = r.ejesTracto ? [r.ejesTracto] : ['2', '3'];
      const s = r.ejesSemi ? [r.ejesSemi] : ['1', '2', '3'];
      return t.flatMap((a) => s.map((b) => `T${a}S${b}`));
    }
    case 'full':
      return r.full ? [r.full] : ['T3S2R2', 'T3S2R3', 'T3S2R4'];
    default:
      return [v.base];
  }
}

export const SIN_PERMISO = 'Permiso no contemplado en el catálogo';
export const PERMISO_INVENTADO = 'EJEMPLO-0000';

export interface Permiso {
  /** Clave de c_TipoPermiso, o `null` si con esas respuestas falta tramitar un permiso. */
  clave: string | null;
  numero: string | null;
  porque: string;
  porqueNumero: string;
}

/** Qué va en PermSCT y NumPermisoSCT. `null` si falta alguna respuesta. */
export function permiso(r: Respuestas): Permiso | null {
  if (!r.flete || !r.permiso) return null;
  const propio = r.flete === 'propio';
  if (propio && (!r.carga || (r.carga === 'de4a8' && !r.persona))) return null;
  const exento = propio && (r.carga === 'menos4' || (r.carga === 'de4a8' && r.persona === 'moral'));

  if (r.permiso === 'sict') {
    return {
      clave: propio ? 'TPAF02' : 'TPAF01',
      numero: PERMISO_INVENTADO,
      porque: propio ? 'Mueves mercancía propia con un permiso de transporte privado.' : 'Cobras el flete y llevas carga general.',
      porqueNumero: 'Es el número que viene en el permiso de la SICT, no la placa.',
    };
  }
  if (r.permiso === 'local') {
    return {
      clave: 'TPXX00',
      numero: PERMISO_INVENTADO,
      porque: exento ? 'Tu permiso es local o estatal, no de la SICT.' : 'Tu permiso es local o estatal. Solo sirve si tu ruta no requiere el de la SICT.',
      porqueNumero: 'Con un permiso local o estatal se escribe ese número.',
    };
  }
  if (exento) {
    return {
      clave: 'TPXX00',
      numero: SIN_PERMISO,
      porque: `Mueves lo tuyo, sin cobrar, con menos de ${r.carga === 'menos4' ? 4 : 8} toneladas de carga útil: no se requiere permiso.`,
      porqueNumero: 'Cuando no se requiere permiso, el SAT pide escribir esta frase tal cual.',
    };
  }
  return {
    clave: null,
    numero: null,
    porque: propio
      ? 'Por la carga útil, este traslado sí requiere permiso de transporte privado (TPAF02) en caminos federales.'
      : 'Cobrar el flete en caminos federales requiere permiso de la SICT. Para carga general es TPAF01.',
    porqueNumero: 'Lo tendrás cuando la SICT te dé el permiso.',
  };
}

/** Por qué le toca esa configuración, en una línea. */
export function porqueConfig(clave: string): string {
  if (clave === 'VL') return 'Tiene dos ejes y cuatro llantas: dos adelante y dos atrás.';
  if (clave === 'C2') return 'Tiene dos ejes y seis llantas, porque la rueda trasera es doble.';
  if (clave === 'C3') return 'Tiene tres ejes: uno adelante y dos atrás.';
  const m = /^T(\d)S(\d)(?:R(\d))?$/.exec(clave);
  if (!m) return '';
  return `T${m[1]} es el tractocamión de ${m[1]} ejes y S${m[2]} es la caja de ${m[2]}.${m[3] ? ` R${m[3]} es la segunda caja, de ${m[3]}.` : ''}`;
}

/** Kilos a toneladas con los 2 decimales que admite el SAT. */
export const aToneladas = (kg: number) => (kg / 1000).toFixed(2);

export interface ErrorComun {
  id: string;
  titulo: string;
  mal: string;
  bien: string;
}

/** Errores comunes; primero los que tocan a este vehículo. */
export function erroresComunes(config: string, totalKg: number): (ErrorComun & { tuCaso: boolean })[] {
  const lleva = config.startsWith('T');
  const e: (ErrorComun & { tuCaso: boolean })[] = [
    { id: 'caja', tuCaso: !lleva, titulo: 'Capturar la caja propia como remolque', mal: 'Agregar un remolque por la caja montada en el chasis.', bien: 'Remolque es lo que se engancha y tiene su propia placa.' },
    { id: 'misma-placa', tuCaso: lleva, titulo: 'Repetir la placa', mal: 'Poner la misma placa en el vehículo y en el remolque.', bien: 'Cada uno lleva la suya: PlacaVM y Placa del remolque.' },
    { id: 'placa-permiso', tuCaso: true, titulo: 'Poner la placa como número de permiso', mal: 'Escribir la placa en NumPermisoSCT.', bien: 'Ahí va el número del permiso. La placa va en PlacaVM.' },
    { id: 'peso', tuCaso: true, titulo: 'Escribir el peso en kilos', mal: `PesoBrutoVehicular = ${totalKg}`, bien: `PesoBrutoVehicular = ${aToneladas(totalKg)} (toneladas)` },
    { id: 'no-admite', tuCaso: config === 'C2' || config === 'C3', titulo: 'Agregar remolque a una clave que no lo admite', mal: 'C2 o C3 con remolque: el SAT lo rechaza (CP184).', bien: 'Si de verdad jala uno, la clave es otra, como C2R2 o C3R2.' },
  ];
  return e.sort((a, b) => Number(b.tuCaso) - Number(a.tuCaso));
}
