/** Datos de un reporte: qué se pregunta, qué se exige y el texto que se arma. Sin React ni DOM. */
import { CATALOGOS, type IdCatalogo } from './catalogos.ts';

export type Tipo = 'clasificacion' | 'catalogo' | 'otro';
export type Problema = 'falta' | 'no-vigente' | 'descripcion';

export interface Datos {
  tipo: Tipo;
  descripcion: string;
  /** Clave que dio la herramienta ('' = ninguna). */
  dada: string;
  esperada: string;
  catalogo: IdCatalogo | '';
  valor: string;
  problema: Problema | '';
  enlace: string;
  comentario: string;
}

export const VACIO: Datos = { tipo: 'clasificacion', descripcion: '', dada: '', esperada: '', catalogo: '', valor: '', problema: '', enlace: '', comentario: '' };

export const TIPOS: Record<Tipo, string> = {
  clasificacion: 'No clasifica o la clave no es correcta',
  catalogo: 'Catálogo desactualizado',
  otro: 'Otro problema',
};

export const PROBLEMAS: Record<Problema, string> = {
  falta: 'Falta en la herramienta',
  'no-vigente': 'Ya no está vigente',
  descripcion: 'Tiene otra descripción',
};

/** Largo máximo de cada campo y del texto final. */
export const MAXIMO = { descripcion: 300, clave: 8, valor: 100, enlace: 300, comentario: 1000, texto: 3000 } as const;
const MINIMO_COMENTARIO = 10;

export type Errores = Partial<Record<keyof Datos, string>>;

const CLAVE = /^\d{8}$/;

function esEnlace(s: string): boolean {
  try {
    return /^https?:$/.test(new URL(s).protocol);
  } catch {
    return false;
  }
}

/** Qué falta o está mal, solo en los campos del tipo elegido. */
export function validar(d: Datos): Errores {
  const e: Errores = {};
  if (d.tipo === 'clasificacion') {
    if (d.descripcion.trim().length < 3) e.descripcion = 'Escribe la descripción del artículo.';
    if (d.dada.trim() && !CLAVE.test(d.dada.trim())) e.dada = 'La clave lleva 8 dígitos. Déjala vacía si no te dio ninguna.';
    if (d.esperada.trim() && !CLAVE.test(d.esperada.trim())) e.esperada = 'La clave lleva 8 dígitos. Déjala vacía si no la sabes.';
    else if (d.esperada.trim() && d.esperada.trim() === d.dada.trim()) e.esperada = 'Es la misma clave que dio la herramienta.';
  } else if (d.tipo === 'catalogo') {
    if (!d.catalogo) e.catalogo = 'Elige el catálogo.';
    if (!d.valor.trim()) e.valor = 'Escribe la clave o el valor.';
    if (!d.problema) e.problema = 'Elige qué está mal.';
    if (d.enlace.trim() && !esEnlace(d.enlace.trim())) e.enlace = 'Copia la dirección completa, con https://';
  } else if (d.comentario.trim().length < MINIMO_COMENTARIO) e.comentario = 'Cuéntanos qué pasó, en una frase.';
  return e;
}

/** Por qué no se puede enviar el texto final, o `null` si está bien. */
export function errorTexto(texto: string): string | null {
  const n = texto.trim().length;
  if (n < MINIMO_COMENTARIO) return 'El reporte está vacío.';
  if (n > MAXIMO.texto) return `El reporte pasa de ${MAXIMO.texto.toLocaleString('es-MX')} caracteres. Acórtalo un poco.`;
  return null;
}

export interface Versiones {
  herramienta: string;
  catalogos: string;
}

/** El texto del reporte: lo que se muestra es exactamente lo que se envía. */
export function componer(d: Datos, v: Versiones): string {
  const lineas: [string, string][] = [];
  if (d.tipo === 'clasificacion') {
    lineas.push(['Descripción', d.descripcion], ['Clave que dio la herramienta', d.dada.trim() || 'ninguna'], ['Clave que esperaba', d.esperada]);
  } else if (d.tipo === 'catalogo') {
    const c = CATALOGOS.find((x) => x.id === d.catalogo);
    lineas.push(
      ['Catálogo', c ? `${c.id} (${c.nombre})` : ''],
      ['Clave o valor', d.valor],
      ['Qué está mal', d.problema ? PROBLEMAS[d.problema] : ''],
      ['Fuente oficial', d.enlace],
    );
  }
  lineas.push(['Comentario', d.comentario]);
  return [
    `Reporte: ${TIPOS[d.tipo]}`,
    ...lineas.filter(([, t]) => t.trim()).map(([n, t]) => `${n}: ${t.trim()}`),
    '',
    `Versión de la herramienta: ${v.herramienta}`,
    `Versión de los catálogos: ${v.catalogos}`,
  ].join('\n');
}
