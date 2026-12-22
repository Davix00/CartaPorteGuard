/**
 * "Por qué esta clave": el puntaje del motor explicado en lenguaje simple.
 *
 * Puntos = Pieza principal (40) + Otros términos (20) + Cobertura (10)
 * + Autotransporte (10) + Diccionario (25) [+ Descripción completa (30)]
 * [+ Tus confirmaciones (25 la misma descripción o una que se lee como la misma
 * pieza, hasta 20 una parecida)] − Penalizaciones. Las filas entre corchetes
 * solo aparecen cuando sumaron puntos. Cómo se nombra cada confirmación:
 * confirmaciones/presentacion.ts.
 *
 * Los puntos ordenan las claves; el porcentaje es qué tan seguido acierta una
 * lectura así, y baja cuando otras claves quedan cerca.
 * Las reglas de las penalizaciones reproducen las del motor
 * (packages/engine/src/classify/engine.ts); la prueba verifica que su suma
 * coincida con `parts.P` en casos reales.
 */
import { BONO_EXACTA, BONO_PARECIDA, sumaPuntos, type Candidato, type Componentes, type ConfirmacionCandidato, type Resultado } from '@ccp/engine';
import { ETIQUETA_PARECIDA, presentar } from '../confirmaciones/presentacion.ts';

export type IdComponente = Exclude<keyof Componentes, 'P'>;

/** completo: puntaje máximo · parcial: algo · nada: 0. */
export type Nivel = 'completo' | 'parcial' | 'nada';

export interface FilaDesglose {
  id: IdComponente;
  nombre: string;
  valor: number;
  maximo: number;
  nivel: Nivel;
  /** Qué mide, como pregunta. */
  pregunta: string;
  /** Respuesta para esta clave. */
  explicacion: string;
}

export interface Penalizacion {
  motivo: string;
  puntos: number;
}

export interface Desglose {
  filas: FilaDesglose[];
  penalizaciones: Penalizacion[];
  /** Suma de los componentes. */
  suma: number;
  /** Porcentaje que se muestra. */
  porcentaje: number;
  /** Una frase con lo principal (se ve con el desglose cerrado). */
  resumen: string;
}

export interface ContextoLectura {
  /** Pieza principal legible («compresor»). */
  pieza: string;
  /** Otras palabras legibles de la descripción. */
  otros: string[];
  /** `true` si el diccionario de refacciones reconoció la pieza. */
  diccionario: boolean;
}

export const MAXIMOS: Record<IdComponente, number> = { H: 40, T: 20, C: 10, X: 10, D: 25, L: 30, S: BONO_EXACTA };

const nivelDe = (valor: number, maximo: number): Nivel => (valor >= maximo ? 'completo' : valor > 0 ? 'parcial' : 'nada');
const comillas = (xs: readonly string[]) => xs.map((x) => `«${x}»`).join(', ');
const ORDINAL: Record<number, string> = { 25: 'su opción principal', 18: 'su segunda opción', 17: 'su segunda opción', 13: 'su tercera opción', 12: 'su tercera opción' };

function pieza(H: number, ctx: ContextoLectura): string {
  const p = `«${ctx.pieza}»`;
  if (H >= 40) return `Habla justo de la pieza que leí: ${p}.`;
  if (H >= 30) return `Habla de ${p}, aunque no como su nombre principal.`;
  if (H > 14) return `Solo coincide en parte con la pieza ${p}.`;
  if (H > 0) return `Menciona ${p}, pero su nombre principal es otro.`;
  return `No menciona la pieza ${p}.`;
}

function otros(T: number, H: number, ctx: ContextoLectura): string {
  if (!ctx.otros.length) return 'Tu descripción no trae más palabras que comparar, así que este punto no resta.';
  const ps = comillas(ctx.otros.slice(0, 4)) + (ctx.otros.length > 4 ? '…' : '');
  const maximo = H ? 20 : 10;
  if (T >= maximo - 1) return `También aparecen las demás palabras de tu descripción: ${ps}.`;
  if (T > (H ? 8 : 0)) return `Aparecen algunas de las demás palabras: ${ps}.`;
  return `Las demás palabras (${ps}) no aparecen en esta clave.`;
}

function cobertura(C: number, D: number, ctx: ContextoLectura): string {
  if (C >= 10) return 'Tu texto cubre toda la descripción del SAT.';
  if (C >= 5) return 'Tu texto cubre buena parte de la descripción del SAT.';
  const extra = D > 0 ? ` No pasa nada: el diccionario sabe que «${ctx.pieza}» va en esta clave.` : '';
  if (C > 0) return `Tu texto cubre poco de la descripción del SAT.${extra}`;
  return `Tu texto no usa las palabras de la descripción del SAT.${extra}`;
}

function autotransporte(X: number): string {
  if (X >= 10) return 'Sí: es de una familia de refacciones para autotransporte.';
  if (X > 0) return 'Es de una familia relacionada (herramientas, consumibles, seguridad, motores…).';
  return 'No es de una familia de refacciones ni consumibles para autotransporte.';
}

function diccionario(D: number, ctx: ContextoLectura): string {
  const p = `«${ctx.pieza}»`;
  if (D > 0) return `Sí: para ${p} la tiene como ${ORDINAL[D] ?? 'una opción más'}.`;
  if (ctx.diccionario) return `El diccionario conoce ${p}, pero no indica esta clave.`;
  return `${p} no está en el diccionario de refacciones: la clave salió por coincidencia de texto.`;
}

function descripcionCompleta(L: number, c: Pick<Candidato, 'parts'>): string {
  if (L >= 30 && c.parts.C >= 10) return 'Sí: tu texto trae la descripción del SAT completa.';
  if (L >= 10) return 'Sí: una descripción o un nombre conocido de esta clave está completo en tu texto.';
  return 'Tu texto trae el nombre de esta clave, aunque es corto o no es lo principal.';
}

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Explicación de la fila "Tus confirmaciones". */
export function explicarConfirmacion(c: ConfirmacionCandidato): string {
  const p = presentar(c);
  if (p?.clase === 'identica') return 'Sí: la confirmaste para esta misma descripción. Por eso va primero.';
  if (p?.clase === 'misma-pieza')
    return `${ETIQUETA_PARECIDA}: «${p.descripcion}». No es la misma descripción, pero se lee como la misma pieza, así que su clave va primero.`;
  if (c.tipo !== 'parecida') return '';
  const reparto = c.proporcion < 1 ? ' Para descripciones parecidas confirmaste también otras claves, así que el bono se reparte.' : '';
  return `${ETIQUETA_PARECIDA}: «${c.descripcion}» (${pct(c.similitud)} de palabras en común).${reparto}`;
}

/** Penalizaciones por cómo se llama la clave: [inicio del motivo del motor, explicación, puntos]. */
const AVISOS: readonly [string, string, number][] = [
  ['Su nombre principal', 'El nombre principal de esta clave no aparece en tu texto.', -12],
  ['Nombra otra cosa', 'Habla de otra palabra de tu texto, no del artículo.', -12],
  ['Es un equipo', 'Es un equipo o un envase, no el producto en sí.', -6],
  ['Dice «no»', 'La descripción dice «no» o «sin» y tu texto no.', -8],
];

/** Motivos de penalización con sus puntos (≤ 0), en el mismo orden que el motor. */
export function penalizaciones(c: Pick<Candidato, 'code' | 'mp' | 'why' | 'parts'>): Penalizacion[] {
  const out: Penalizacion[] = [];
  if (c.why.some((w) => w.startsWith('Excluida'))) out.push({ motivo: 'Se descarta: es otra cosa que se llama igual.', puntos: -45 });
  if (c.code.endsWith('00')) out.push({ motivo: 'Es una clave genérica (termina en 00); suele haber una más precisa.', puntos: -3 });
  if (c.why.some((w) => w.startsWith('Familia ajena')))
    out.push({ motivo: 'Es de una familia ajena a las refacciones (alimentos, medicinas, servicios…).', puntos: -12 });
  for (const [inicio, motivo, puntos] of AVISOS) if (c.why.some((w) => w.startsWith(inicio))) out.push({ motivo, puntos });
  if (c.parts.D === 0 && !c.parts.L && c.mp === '1') out.push({ motivo: 'Es material peligroso y el diccionario no la indica para esta pieza.', puntos: -8 });
  if (c.parts.D === 0 && !c.parts.L && c.mp === '0,1') out.push({ motivo: 'Puede ser material peligroso y el diccionario no la indica para esta pieza.', puntos: -4 });
  const diferencia = c.parts.P - out.reduce((a, p) => a + p.puntos, 0);
  if (diferencia) out.push({ motivo: 'Otros ajustes del motor.', puntos: diferencia });
  return out;
}

function resumen({ H, D, L = 0 }: Componentes, ctx: ContextoLectura, hayPenalizacion: boolean, conf: ConfirmacionCandidato | undefined): string {
  const p = presentar(conf);
  if (p?.clase === 'identica') return 'La confirmaste tú para esta descripción.';
  let base: string;
  if (L >= 30) base = 'Tu texto trae la descripción del SAT completa.';
  else if (H >= 40) base = D >= 25 ? 'Es la pieza que leí y el diccionario la recomienda.' : D > 0 ? 'Es la pieza que leí y el diccionario la tiene como alternativa.' : 'Es la pieza que leí; salió por coincidencia de texto.';
  else if (H > 0) base = D > 0 ? 'El diccionario la propone para esta pieza, pero no como primera opción.' : `Coincide en parte con «${ctx.pieza}».`;
  else base = 'No menciona la pieza que leí; salió por otras palabras.';
  if (p?.clase === 'misma-pieza') base += ' Va primero por una confirmación tuya que se lee como la misma pieza.';
  else if (p?.clase === 'parecida') base += ' Sube por una confirmación tuya parecida.';
  return hayPenalizacion ? `${base} Tiene penalizaciones.` : base;
}

/** Desglose completo de los puntos de una candidata. */
export function desglosar(c: Pick<Candidato, 'code' | 'mp' | 'why' | 'parts' | 'score' | 'confirmacion'>, ctx: ContextoLectura): Desglose {
  const { H, T, C, X, D } = c.parts;
  const L = c.parts.L ?? 0;
  const S = c.parts.S ?? 0;
  const fila = (id: IdComponente, nombre: string, valor: number, preguntaTxt: string, explicacion: string): FilaDesglose => ({
    id,
    nombre,
    valor,
    maximo: MAXIMOS[id],
    nivel: nivelDe(valor, id === 'T' && !H ? 10 : MAXIMOS[id]),
    pregunta: preguntaTxt,
    explicacion,
  });
  const filas = [
    fila('H', 'Pieza principal', H, '¿La clave habla de la misma pieza?', pieza(H, ctx)),
    fila('T', 'Otros términos', T, '¿Aparecen las demás palabras de tu descripción?', otros(T, H, ctx)),
    fila('C', 'Cobertura', C, '¿Qué tanto de la descripción del SAT cubre tu texto?', cobertura(C, D, ctx)),
    fila('X', 'Autotransporte', X, '¿Es de una familia de refacciones para camión?', autotransporte(X)),
    fila('D', 'Diccionario', D, '¿El diccionario de refacciones y nombres comunes recomienda esta clave?', diccionario(D, ctx)),
  ];
  if (L) filas.push(fila('L', 'Descripción completa', L, '¿Tu texto trae completa una descripción de esta clave?', descripcionCompleta(L, c)));
  if (S && c.confirmacion) {
    const maximo = c.confirmacion.tipo === 'exacta' ? BONO_EXACTA : BONO_PARECIDA;
    filas.push({ ...fila('S', 'Tus confirmaciones', S, '¿Confirmaste esta clave para esta descripción o una parecida?', explicarConfirmacion(c.confirmacion)), maximo, nivel: nivelDe(S, maximo) });
  }
  const pen = penalizaciones(c);
  return { filas, penalizaciones: pen, suma: sumaPuntos(c.parts), porcentaje: c.score, resumen: resumen(c.parts, ctx, pen.length > 0, c.confirmacion) };
}

/** Contexto de lectura a partir del resultado del motor y funciones de texto legible. */
export function contextoLectura(
  r: Pick<Resultado, 'head' | 'tokens' | 'dict'>,
  legibleDe: (raices: readonly string[]) => string,
): ContextoLectura {
  return {
    pieza: legibleDe(r.head),
    otros: r.tokens.filter((t) => !r.head.includes(t)).map((t) => legibleDe([t])),
    diccionario: r.dict,
  };
}
