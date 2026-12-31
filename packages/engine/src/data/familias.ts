/**
 * Familias del catálogo con nombres de todos los días, para preguntar «¿para qué
 * es?» cuando una palabra puede ser varias cosas. El catálogo no trae nombre de
 * familia: estos son nuestros.
 *
 * Gana el prefijo más largo. Varias familias pueden compartir nombre: para quien
 * elige son lo mismo («Empaque o sello» está en tres).
 */
const FAMILIAS: Readonly<Record<string, string>> = {
  10: 'Animales, plantas y campo',
  1012: 'Alimento para animales',
  1017: 'Fertilizantes y plaguicidas',
  11: 'Materia prima',
  1112: 'Madera',
  1116: 'Telas',
  12: 'Productos químicos',
  13: 'Plástico y hule como materia prima',
  14: 'Papel y cartón',
  15: 'Combustibles y lubricantes',
  20: 'Maquinaria de minería y pozos',
  21: 'Maquinaria del campo',
  22: 'Maquinaria de construcción',
  23: 'Maquinaria industrial',
  2410: 'Equipo para mover carga',
  2411: 'Cajas, envases y tanques',
  2412: 'Cajas, envases y tanques',
  2413: 'Refrigeración industrial',
  2414: 'Material para empacar',
  25: 'Pieza de vehículo',
  2510: 'Vehículos',
  2511: 'Barcos',
  2512: 'Trenes',
  2513: 'Aviones',
  2516: 'Bicicletas',
  2519: 'Equipo para vehículos',
  2520: 'Aviones',
  26: 'Material eléctrico y energía',
  2610: 'Motor y sus piezas',
  261115: 'Transmisión de fuerza',
  261118: 'Transmisión de fuerza',
  261120: 'Pieza de vehículo',
  2612: 'Cable eléctrico',
  27: 'Herramientas',
  2712: 'Hidráulica y neumática',
  2713: 'Hidráulica y neumática',
  30: 'Construcción',
  3017: 'Puertas y ventanas',
  3018: 'Baño y plomería',
  31: 'Piezas de metal o plástico',
  3115: 'Cuerdas, cadenas y cables de acero',
  3116: 'Tornillería y ferretería',
  3117: 'Baleros y engranes',
  3118: 'Empaque o sello',
  3119: 'Lijas y abrasivos',
  3120: 'Pegamentos y cintas',
  3121: 'Pinturas',
  3140: 'Empaque o sello',
  3141: 'Empaque o sello',
  32: 'Electrónica',
  39: 'Material eléctrico',
  3910: 'Iluminación',
  3911: 'Iluminación',
  40: 'Tubería, válvulas y bombas',
  4010: 'Ventilación y clima',
  4016: 'Filtros',
  41: 'Laboratorio y medición',
  42: 'Equipo médico',
  43: 'Computadoras y teléfonos',
  44: 'Oficina',
  45: 'Fotografía e imprenta',
  46: 'Seguridad y protección',
  47: 'Limpieza',
  48: 'Equipo para tiendas y restaurantes',
  49: 'Deportes',
  50: 'Alimentos y bebidas',
  5016: 'Dulces y chocolates',
  51: 'Medicinas',
  52: 'Casa y cocina',
  53: 'Ropa, calzado y cuidado personal',
  54: 'Joyería y relojes',
  55: 'Libros e impresos',
  56: 'Muebles',
  60: 'Escuela, arte, música y juguetes',
};

/** Nombre de la familia a la que pertenece una clave. */
export function familiaDe(clave: string): string | null {
  for (const n of [6, 4, 2]) {
    const f = FAMILIAS[clave.slice(0, n)];
    if (f) return f;
  }
  return null;
}
