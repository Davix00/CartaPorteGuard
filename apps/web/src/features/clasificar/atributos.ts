/**
 * Atributos del nodo `cartaporte31:Mercancia` para la clave elegida.
 *
 * En Carta Porte 3.1 la clave c_ClaveProdServCP va en el atributo
 * `BienesTransp` (el `ClaveProdServ` del Concepto del CFDI usa otro catálogo,
 * c_ClaveProdServ). Según la columna "Material Peligroso" de la clave:
 * - "0": no se agrega `MaterialPeligroso`.
 * - "0,1": `MaterialPeligroso` es obligatorio: "No", o "Sí" con
 *   `CveMaterialPeligroso` y `Embalaje` (si falta el atributo, el SAT rechaza con CP155).
 * - "1": `MaterialPeligroso="Sí"` con `CveMaterialPeligroso` y `Embalaje`.
 */

/** Respuesta a "¿el artículo es material peligroso?" (solo cuenta con "0,1"). */
export type RespuestaPeligroso = 'no' | 'si';

export interface DatosAtributos {
  /** Clave c_ClaveProdServCP. */
  clave: string;
  /** Columna "Material Peligroso" de la clave: "0", "0,1" o "1". */
  mp: string;
  /** Con "0,1": lo que respondió la persona. Con "1" siempre es "si"; con "0" no se usa. */
  peligroso?: RespuestaPeligroso;
  /** Clave ONU de c_MaterialPeligroso (p. ej. "1950"). */
  cveMaterial?: string | null;
  /** Clave de c_TipoEmbalaje (p. ej. "4G"). */
  embalaje?: string | null;
}

export type AtributoFaltante = 'CveMaterialPeligroso' | 'Embalaje';

export interface AtributosXml {
  /** Texto listo para pegar dentro de `<cartaporte31:Mercancia … />`. */
  texto: string;
  /** "Sí", "No" o `null` si no lleva el atributo. */
  materialPeligroso: 'Sí' | 'No' | null;
  /** Datos obligatorios que todavía faltan (van vacíos en `texto`). */
  faltantes: AtributoFaltante[];
}

/** `true` si con esta clave y respuesta el XML necesita clave ONU y embalaje. */
export function requiereDatosPeligroso(mp: string, peligroso: RespuestaPeligroso = 'no'): boolean {
  return mp === '1' || (mp === '0,1' && peligroso === 'si');
}

const escapar = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Arma los atributos XML correctos para la clave y lo que se eligió de material peligroso. */
export function armarAtributosXml({ clave, mp, peligroso = 'no', cveMaterial, embalaje }: DatosAtributos): AtributosXml {
  const partes = [`BienesTransp="${escapar(clave.trim())}"`];
  if (mp !== '1' && mp !== '0,1') return { texto: partes.join(' '), materialPeligroso: null, faltantes: [] };
  if (!requiereDatosPeligroso(mp, peligroso)) {
    partes.push('MaterialPeligroso="No"');
    return { texto: partes.join(' '), materialPeligroso: 'No', faltantes: [] };
  }
  const cve = cveMaterial?.trim() ?? '';
  const emb = embalaje?.trim() ?? '';
  partes.push('MaterialPeligroso="Sí"', `CveMaterialPeligroso="${escapar(cve)}"`, `Embalaje="${escapar(emb)}"`);
  const faltantes: AtributoFaltante[] = [];
  if (!cve) faltantes.push('CveMaterialPeligroso');
  if (!emb) faltantes.push('Embalaje');
  return { texto: partes.join(' '), materialPeligroso: 'Sí', faltantes };
}
