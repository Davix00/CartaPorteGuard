/** Regla de material peligroso según la columna "Material Peligroso" de c_ClaveProdServCP. */

export type TonoSemaforo = 'ok' | 'advertencia' | 'error';

export interface InfoMaterialPeligroso {
  /** Color de semáforo para la interfaz. */
  tono: TonoSemaforo;
  /** Etiqueta corta para un badge. */
  etiqueta: string;
  /** Frase completa. */
  descripcion: string;
  /** Qué atributos debe llevar el nodo Mercancia del XML. */
  xml: string;
}

/**
 * - `"1"`: obligatorio `MaterialPeligroso="Sí"` con `CveMaterialPeligroso` y `Embalaje`.
 * - `"0,1"`: el atributo es obligatorio: `"No"`, o `"Sí"` con clave ONU y embalaje (si falta, CP155).
 * - `"0"` (o cualquier otro valor): el XML no lleva el atributo.
 */
export function mpInfo(v: string): InfoMaterialPeligroso {
  if (v === '1')
    return {
      tono: 'error',
      etiqueta: 'Peligroso',
      descripcion: 'Material peligroso: SÍ (obligatorio)',
      xml: 'MaterialPeligroso="Sí" + CveMaterialPeligroso + Embalaje (obligatorios)',
    };
  if (v === '0,1')
    return {
      tono: 'advertencia',
      etiqueta: 'Declarar Sí/No',
      descripcion: 'Puede ser peligroso: debes declararlo',
      xml: 'MaterialPeligroso="No" (o "Sí" con CveMaterialPeligroso + Embalaje). El atributo es obligatorio.',
    };
  return {
    tono: 'ok',
    etiqueta: 'No peligroso',
    descripcion: 'No es material peligroso',
    xml: 'No agregues el atributo MaterialPeligroso.',
  };
}

/**
 * Atributos XML sugeridos para una clave, como en el botón "Copiar atributos XML"
 * del original: `BienesTransp="…"` y, según la regla, `MaterialPeligroso`.
 */
export function atributosXml(code: string, mp: string): string {
  return (
    `BienesTransp="${code}"` +
    (mp === '0,1' ? ' MaterialPeligroso="No"' : mp === '1' ? ' MaterialPeligroso="Sí" CveMaterialPeligroso="" Embalaje=""' : '')
  );
}

/** Nivel de confianza de una compatibilidad: Alta ≥ 80, Media ≥ 60, Baja < 60. */
export function confianza(score: number): { nivel: 'Alta' | 'Media' | 'Baja'; tono: TonoSemaforo } {
  return score >= 80 ? { nivel: 'Alta', tono: 'ok' } : score >= 60 ? { nivel: 'Media', tono: 'advertencia' } : { nivel: 'Baja', tono: 'error' };
}
