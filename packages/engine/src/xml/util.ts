/** Utilidades numéricas y de texto para las reglas del XML. */

/** `true` si el atributo no existe o está vacío. */
export const vacio = (v: string | null | undefined): boolean => v === null || v === undefined || v.trim() === '';

/** Número decimal del XSD (`xs:decimal`): "12", "-3.5", ".5". `NaN` si no es válido o falta. */
export function numero(v: string | null | undefined): number {
  if (v === null || v === undefined) return NaN;
  const t = v.trim();
  return /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t) ? Number(t) : NaN;
}

/** Decimales significativos (sin ceros a la derecha), como cuenta `fractionDigits` del XSD. */
export function decimales(v: string): number {
  const k = v.trim().indexOf('.');
  return k < 0 ? 0 : v.trim().slice(k + 1).replace(/0+$/, '').length;
}

/** Redondea a 3 decimales para mostrar y comparar pesos en kg sin ruido de coma flotante. */
export const redondear3 = (n: number): number => Math.round(n * 1000) / 1000;
