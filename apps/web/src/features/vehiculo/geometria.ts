/**
 * Geometría del dibujo de un vehículo a partir de su clave de c_ConfigAutotransporte.
 *
 * La clave dice todo lo que hace falta: letra y ejes del vehículo motor (C camión, T tractocamión) y luego
 * una pareja por cada unidad de arrastre (S semirremolque, R remolque). Así el dibujo no puede contradecir
 * a la clave; geometria.test.ts compara ejes y llantas con el catálogo.
 */

export interface Eje {
  /** Centro del eje. */
  x: number;
  /** Llantas del eje, contando ambos lados. */
  llantas: 2 | 4;
}

export interface Unidad {
  tipo: 'camioneta' | 'camion' | 'tracto' | 'semirremolque' | 'remolque';
  /** Parte de la clave que le toca («T3», «S2»). */
  etiqueta: string;
  x: number;
  ancho: number;
  ejes: Eje[];
  /** No sale de la clave: sus ejes no se cuentan. */
  ilustrativo?: true;
}

export interface Geometria {
  ancho: number;
  unidades: Unidad[];
}

const MARGEN = 6;
const SEPARACION_EJES = 22;

/** `n` ejes juntos; el último queda en `ultimo`. */
const ejesTraseros = (ultimo: number, n: number, llantas: 2 | 4): Eje[] =>
  Array.from({ length: n }, (_, i) => ({ x: ultimo - (n - 1 - i) * SEPARACION_EJES, llantas }));

/**
 * Medidas del dibujo, o `null` si la clave no describe ejes (grúas, carga especializada).
 * `camioneta`: un C2 con cabina de camioneta (la misma F-350, pero con rueda trasera doble).
 * `aparte`: una camioneta (VL) que jala un remolque. La clave no dice cuántos ejes tiene, así que el
 * dibujo es ilustrativo: `contar` no lo suma.
 */
export function geometria(clave: string, camioneta = false, aparte = false): Geometria | null {
  if (clave === 'VL' || (camioneta && clave === 'C2')) {
    const remolque: Unidad = { tipo: 'remolque', etiqueta: '', x: 166, ancho: 110, ejes: [{ x: 232, llantas: 2 }], ilustrativo: true };
    return {
      ancho: aparte ? 282 : 156,
      unidades: [{ tipo: 'camioneta', etiqueta: clave, x: MARGEN, ancho: 144, ejes: [{ x: 36, llantas: 2 }, { x: 118, llantas: clave === 'VL' ? 2 : 4 }] }, ...(aparte ? [remolque] : [])],
    };
  }
  const m = /^([CT])(\d)((?:[SR]\d)*)$/.exec(clave);
  if (!m) return null;
  const ejesMotor = Number(m[2]);
  const arrastres = (m[3] ?? '').match(/[SR]\d/g) ?? [];
  const tracto = m[1] === 'T';

  const anchoMotor = tracto ? 122 : ejesMotor > 2 ? 190 : 164;
  const finMotor = MARGEN + anchoMotor;
  const ultimoMotor = tracto ? (ejesMotor > 2 ? 114 : 104) : finMotor - 24;
  const unidades: Unidad[] = [
    {
      tipo: tracto ? 'tracto' : 'camion',
      etiqueta: `${m[1]}${ejesMotor}`,
      x: MARGEN,
      ancho: anchoMotor,
      ejes: [{ x: 28, llantas: 2 }, ...ejesTraseros(ultimoMotor, ejesMotor - 1, 4)],
    },
  ];

  let fin = finMotor;
  arrastres.forEach((a, i) => {
    const n = Number(a[1]);
    const semi = a[0] === 'S';
    // El primer semirremolque va montado sobre el tractocamión; lo demás, detrás.
    const x = semi && i === 0 ? 84 : fin + 16;
    const ancho = arrastres.length > 1 ? 146 : semi ? 206 : 160;
    const ultimo = x + ancho - 20;
    const delanteros = semi ? 0 : Math.floor(n / 2);
    const ejes = [
      ...Array.from({ length: delanteros }, (_, k): Eje => ({ x: x + 20 + k * SEPARACION_EJES, llantas: 4 })),
      ...ejesTraseros(ultimo, n - delanteros, 4),
    ];
    unidades.push({ tipo: semi ? 'semirremolque' : 'remolque', etiqueta: a, x, ancho, ejes });
    fin = x + ancho;
  });
  return { ancho: fin + MARGEN, unidades };
}

/** Total de ejes y llantas que se dibujan. */
export function contar(g: Geometria): { ejes: number; llantas: number } {
  const ejes = g.unidades.filter((u) => !u.ilustrativo).flatMap((u) => u.ejes);
  return { ejes: ejes.length, llantas: ejes.reduce((n, e) => n + e.llantas, 0) };
}
