/**
 * XML de ejemplo para probar la pestaña sin un CFDI real. Son los mismos XML
 * sintéticos de las pruebas del motor; se cargan solo cuando se piden.
 */
const ARCHIVOS = import.meta.glob<string>(
  '../../../../../packages/engine/src/xml/__fixtures__/{correcto,claves-por-revisar,cp155-material-peligroso,t3s2-sin-remolque,peso-vehicular-en-kg,vehiculo-datos-invalidos}.xml',
  { query: '?raw', import: 'default' },
);

export interface Ejemplo {
  archivo: string;
  etiqueta: string;
}

export const EJEMPLOS: readonly Ejemplo[] = [
  { archivo: 'correcto.xml', etiqueta: 'Sin errores' },
  { archivo: 'claves-por-revisar.xml', etiqueta: 'Claves por revisar' },
  { archivo: 'cp155-material-peligroso.xml', etiqueta: 'Material peligroso (CP155)' },
  { archivo: 't3s2-sin-remolque.xml', etiqueta: 'T3S2 sin remolque' },
  { archivo: 'peso-vehicular-en-kg.xml', etiqueta: 'Peso vehicular en kg' },
  { archivo: 'vehiculo-datos-invalidos.xml', etiqueta: 'Vehículo con errores' },
];

/** Texto de un XML de ejemplo. */
export async function cargarEjemplo(archivo: string): Promise<string> {
  const ruta = Object.keys(ARCHIVOS).find((k) => k.endsWith(`/${archivo}`));
  const cargar = ruta ? ARCHIVOS[ruta] : undefined;
  if (!cargar) throw new Error(`No existe el ejemplo ${archivo}`);
  return cargar();
}
