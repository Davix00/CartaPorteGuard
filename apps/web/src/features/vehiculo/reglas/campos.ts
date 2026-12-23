/**
 * Revisa lo que la persona escribe (placas, permiso, año, peso y seguro) y lo compara entre sí.
 * Estos datos viven solo en la memoria de la página: no se guardan ni se envían.
 */
import { ANIO_MINIMO_PLAUSIBLE, PBV_MAXIMO_T, problemaPlaca } from '@ccp/engine';

export type IdCampo = 'permiso' | 'placa' | 'anio' | 'peso' | 'vacio' | 'carga' | 'placa1' | 'placa2' | 'aseguradora' | 'poliza';
export type Campos = Record<IdCampo, string>;

export const CAMPOS_VACIOS: Campos = { permiso: '', placa: '', anio: '', peso: '', vacio: '', carga: '', placa1: '', placa2: '', aseguradora: '', poliza: '' };

export interface Aviso {
  /** Con `error` no se puede copiar: el SAT lo rechazaría. */
  tono: 'error' | 'advertencia';
  texto: string;
  /** Valor corregido que se puede aplicar con un toque. */
  sugerencia?: string;
}

const pegado = (s: string) => s.replace(/[\s-]/g, '').toUpperCase();

/** Número con coma de miles o decimal, como se escribe en México. `null` si no es un número. */
export function aNumero(s: string): number | null {
  const t = s.trim().replace(/\s/g, '');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return Number(t.replaceAll(',', ''));
  if (/^\d+,\d{1,2}$/.test(t)) return Number(t.replace(',', '.'));
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : null;
}

/** Kilos a toneladas con los 2 decimales que admite el SAT. */
export const aToneladas = (kg: number) => (kg / 1000).toFixed(2);

function placa(v: string): Aviso | null {
  if (!v.trim()) return null;
  const p = problemaPlaca(v);
  if (!p) return null;
  const limpia = pegado(v);
  return { tono: 'error', texto: `Esta placa ${p}. Van de 5 a 7 caracteres, sin guiones ni espacios.`, ...(limpia !== v.trim() && !problemaPlaca(limpia) ? { sugerencia: limpia } : {}) };
}

function peso(v: string): Aviso | null {
  if (!v.trim()) return null;
  const n = aNumero(v);
  if (n === null) return { tono: 'error', texto: 'Escribe solo el número, en toneladas.' };
  if (n <= 0) return { tono: 'error', texto: 'El peso debe ser mayor que cero.' };
  if (n > PBV_MAXIMO_T) return { tono: 'error', texto: `${n.toLocaleString('es-MX')} toneladas es demasiado: parece que está en kilos.`, sugerencia: aToneladas(n) };
  if (/[.,]\d{3,}$/.test(v.trim())) return { tono: 'error', texto: 'El SAT admite hasta 2 decimales.', sugerencia: n.toFixed(2) };
  return n < 0.01 ? { tono: 'error', texto: 'El mínimo es 0.01 toneladas.' } : null;
}

function kilos(v: string): Aviso | null {
  if (!v.trim()) return null;
  const n = aNumero(v);
  if (n === null) return { tono: 'error', texto: 'Escribe solo el número, en kilos.' };
  return n > 0 && n < 100 ? { tono: 'advertencia', texto: 'Parece que está en toneladas; aquí van kilos.', sugerencia: String(Math.round(n * 1000)) } : null;
}

export interface Contexto {
  /** Remolques que se capturan. */
  remolques: number;
  /** NumPermisoSCT lleva la frase fija: no hay número que revisar. */
  sinNumero: boolean;
  anioActual: number;
}

/** Avisos de cada campo, para mostrarlos junto a él. Un campo vacío no avisa nada. */
export function avisos(c: Campos, { remolques, sinNumero, anioActual }: Contexto): Partial<Record<IdCampo, Aviso>> {
  const a: Partial<Record<IdCampo, Aviso>> = {};
  const poner = (id: IdCampo, aviso: Aviso | null) => {
    if (aviso && !a[id]) a[id] = aviso;
  };
  const largo = (id: IdCampo, min: number, max: number) => {
    const n = c[id].trim().length;
    if (n && (n < min || n > max)) poner(id, { tono: 'error', texto: `Debe tener de ${min} a ${max} caracteres; lleva ${n}.` });
  };

  poner('placa', placa(c.placa));
  const placas = (['placa1', 'placa2'] as const).slice(0, remolques);
  placas.forEach((id, i) => {
    poner(id, placa(c[id]));
    if (!c[id].trim()) return;
    if (pegado(c[id]) === pegado(c.placa)) poner(id, { tono: 'advertencia', texto: 'Es la misma placa del vehículo. El remolque tiene la suya.' });
    if (i && pegado(c[id]) === pegado(c.placa1)) poner(id, { tono: 'advertencia', texto: 'Es la misma placa del primer remolque.' });
  });

  if (!sinNumero && c.permiso.trim()) {
    const p = pegado(c.permiso);
    if (p === pegado(c.placa)) poner('permiso', { tono: 'advertencia', texto: 'Es igual a la placa del vehículo. Aquí va el número del permiso.' });
    else if (placas.some((id) => pegado(c[id]) === p)) poner('permiso', { tono: 'advertencia', texto: 'Es igual a la placa del remolque. Aquí va el número del permiso.' });
    largo('permiso', 1, 50);
  }

  const anio = c.anio.trim();
  if (anio) {
    const n = Number(anio);
    if (!/^(19|20)\d{2}$/.test(anio)) poner('anio', { tono: 'error', texto: 'Son cuatro cifras, como 2020.' });
    else if (n > anioActual + 1) poner('anio', { tono: 'error', texto: `${anio} todavía no existe como año modelo.` });
    else if (n < ANIO_MINIMO_PLAUSIBLE) poner('anio', { tono: 'advertencia', texto: 'Es un año muy antiguo. Revísalo en la tarjeta de circulación.' });
  }

  poner('peso', peso(c.peso));
  poner('vacio', kilos(c.vacio));
  poner('carga', kilos(c.carga));
  const cargaKg = aNumero(c.carga);
  const pesoT = aNumero(c.peso);
  if (cargaKg && pesoT && !a.peso && !a.carga && pesoT * 1000 <= cargaKg) poner('peso', { tono: 'advertencia', texto: 'Es menor que la carga. Debe sumar también el peso del vehículo.' });
  largo('aseguradora', 3, 50);
  largo('poliza', 3, 30);
  return a;
}

/** Peso bruto en toneladas a partir de los kilos del vehículo vacío y de la carga; `null` si falta alguno. */
export function pesoDesdeKilos(c: Campos): string | null {
  const v = aNumero(c.vacio);
  const k = aNumero(c.carga);
  return v && k !== null && c.carga.trim() ? aToneladas(v + k) : null;
}

/** Texto listo para el XML, o `null` si está vacío o tiene un error. */
export function paraCopiar(c: Campos, id: IdCampo, aviso: Aviso | undefined): string | null {
  const v = c[id].trim();
  if (!v || aviso?.tono === 'error') return null;
  if (id === 'placa' || id === 'placa1' || id === 'placa2') return v.toUpperCase();
  if (id === 'peso') return aNumero(v)!.toFixed(2);
  return v;
}
