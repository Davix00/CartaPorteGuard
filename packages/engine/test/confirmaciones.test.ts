/** Confirmaciones de la persona: índice, señal exacta y parecida, y paridad sin ellas. */
import { describe, expect, it } from 'vitest';
import { BONO_EXACTA, BONO_PARECIDA, IndiceConfirmaciones, llaveConfirmacion, UMBRAL_PARECIDA, type ConfirmacionGuardada } from '../src/index.ts';
import publicos from './casos-publicos.json' with { type: 'json' };
import { cargarClasificador, type CasoEsperado } from './helpers.ts';

const motor = cargarClasificador();
const casos = (publicos.casos as CasoEsperado[]).map((c) => c.descripcion);
const existe = (c: string) => motor.lookup(c) !== null;

let reloj = 1_700_000_000_000;
const conf = (descripcion: string, clave: string, fecha = ++reloj): ConfirmacionGuardada => ({ llave: llaveConfirmacion(descripcion), descripcion, clave, fecha });
const indice = (...cs: ConfirmacionGuardada[]) => new IndiceConfirmaciones(motor, cs);

describe('sin confirmaciones el resultado no cambia', () => {
  const extra = ['PZA 3/4 12MM', 'AMORTIGUADOR DELANTERO', 'CONSTRUCTOR DE PRUEBA', ''];
  it.each([...casos, ...extra].map((d) => [d]))('%s', (d) => {
    const base = JSON.stringify(motor.classify(d, 80, '25172003'));
    expect(JSON.stringify(motor.classify(d, 80, '25172003', undefined))).toBe(base);
    expect(JSON.stringify(motor.classify(d, 80, '25172003', indice()))).toBe(base);
  });

  it('un índice vaciado vuelve a dar lo mismo', () => {
    const ix = indice(conf('AMORTIGUADOR DELANTERO', '25172011'));
    ix.vaciar();
    expect(JSON.stringify(motor.classify('AMORTIGUADOR DELANTERO', 8, undefined, ix))).toBe(JSON.stringify(motor.classify('AMORTIGUADOR DELANTERO')));
  });
});

describe('índice', () => {
  it('llave: sin mayúsculas, acentos ni espacios de más', () => {
    expect(llaveConfirmacion('  Válvula   DE freno ')).toBe('valvula de freno');
  });

  it('fijar devuelve la clave anterior; null borra', () => {
    const ix = indice();
    expect(ix.fijar('Balata delantera', '25171706')).toBeNull();
    expect(ix.fijar('BALATA  DELANTERA', '25171700')).toBe('25171706');
    expect(ix.size).toBe(1);
    expect(ix.obtener('balata delantera')?.clave).toBe('25171700');
    expect(ix.obtener('balata delantera')?.descripcion).toBe('BALATA DELANTERA');
    expect(ix.fijar('balata delantera', null)).toBe('25171700');
    expect(ix.size).toBe(0);
    expect(ix.fijar('   ', '25171706')).toBeNull();
    expect(ix.size).toBe(0);
  });

  it('lista de la más reciente a la más antigua y cargar ordena por fecha', () => {
    const ix = indice(conf('C', '25172003', 3), conf('A', '25172003', 1), conf('B', '25172003', 2));
    expect(ix.lista().map((c) => c.descripcion)).toEqual(['C', 'B', 'A']);
  });

  it('mismas palabras: gana la clave confirmada más veces; si empatan, la más reciente', () => {
    const ix = indice(conf('FILTRO DE AIRE 111', '40161505'), conf('FILTRO DE AIRE 222', '40161505'), conf('FILTRO DE AIRE 333', '40161500'));
    expect(ix.exacta('filtros de aire 999', motor.leer('filtros de aire 999').tokens, existe).aplicada).toEqual({
      clave: '40161505',
      descripcion: 'FILTRO DE AIRE 222',
      por: 'palabras',
    });
    ix.fijar('FILTRO DE AIRE 444', '40161500');
    expect(ix.exacta('filtro aire', motor.leer('filtro aire').tokens, existe).aplicada?.clave).toBe('40161500');
    // Al borrar, el voto se recalcula.
    ix.fijar('FILTRO DE AIRE 444', null);
    ix.fijar('FILTRO DE AIRE 333', null);
    expect(ix.exacta('filtro aire', motor.leer('filtro aire').tokens, existe).aplicada?.clave).toBe('40161505');
  });

  it('el mismo texto gana a las mismas palabras', () => {
    const ix = indice(conf('FILTRO DE AIRE 111', '40161505'), conf('FILTRO DE AIRE 222', '40161505'), conf('FILTRO DE AIRE 333', '40161500'));
    expect(ix.exacta('Filtro de aire 333', motor.leer('Filtro de aire 333').tokens, existe).aplicada).toEqual({
      clave: '40161500',
      descripcion: 'FILTRO DE AIRE 333',
      por: 'texto',
    });
  });

  it('parecidas solo con la misma pieza y sobre el umbral; memoria se invalida al cambiar', () => {
    const ix = indice(conf('SENSOR DE PRESION DE ACEITE DE MOTOR', '41111957'));
    const leer = motor.leer('SENSOR DE PRESION DE ACEITE');
    const p = ix.parecidas(leer.tokens, leer.head, existe);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ clave: '41111957', similitud: 0.75, proporcion: 1, bono: 15 });
    // Otra pieza con palabras en común: no cuenta.
    ix.fijar('TAPON DE SENSOR DE PRESION DE ACEITE', '25172408');
    expect(ix.parecidas(leer.tokens, leer.head, existe).map((x) => x.clave)).toEqual(['41111957']);
    // Misma pieza, pocas palabras en común (1 de 4): no cuenta.
    ix.fijar('SENSOR DE TEMPERATURA', '41112209');
    expect(ix.parecidas(leer.tokens, leer.head, existe).map((x) => x.clave)).toEqual(['41111957']);
    ix.fijar('SENSOR DE PRESION DE ACEITE DE MOTOR', null);
    expect(ix.parecidas(leer.tokens, leer.head, existe)).toEqual([]);
  });

  it('una sola pieza sin más palabras alcanza el umbral con una palabra extra', () => {
    const ix = indice(conf('MANGUERA HIDRAULICA', '40142020'), conf('MANGUERA HIDRAULICA DE ALTA PRESION', '40142020'));
    const leer = motor.leer('MANGUERA');
    expect(UMBRAL_PARECIDA).toBe(0.5);
    expect(ix.parecidas(leer.tokens, leer.head, existe)).toEqual([
      { clave: '40142020', descripcion: 'MANGUERA HIDRAULICA', similitud: 0.5, proporcion: 1, bono: 10 },
    ]);
  });
});

describe('señal en el motor', () => {
  it('misma descripción: la clave confirmada va primero con S = 25', () => {
    const sin = motor.classify('AMORTIGUADOR DELANTERO', 8);
    expect(sin.list[0]?.code).toBe('25172003');
    const r = motor.classify('Amortiguador  delantero', 8, undefined, indice(conf('AMORTIGUADOR DELANTERO', '25172011')));
    expect(r.list[0]?.code).toBe('25172011');
    expect(r.list[0]?.parts.S).toBe(BONO_EXACTA);
    expect(r.list[0]?.confirmacion).toEqual({ tipo: 'exacta', descripcion: 'AMORTIGUADOR DELANTERO', por: 'texto' });
    expect(r.confirmada).toEqual({ clave: '25172011', descripcion: 'AMORTIGUADOR DELANTERO', por: 'texto' });
    expect(r.confirmadaIgnorada).toBeUndefined();
    // Las demás no cambian de puntaje.
    const otra = r.list.find((c) => c.code === '25172003');
    expect(otra?.score).toBe(sin.list[0]?.score);
    expect(otra?.parts.S).toBeUndefined();
  });

  it('mismas palabras útiles (otra descripción que el motor lee igual): también va primero', () => {
    const ix = indice(conf('MANGUERA HIDRAULICA 1/2 X 2M GATES', '40142020'));
    const r = motor.classify('Mangueras hidráulicas 3/4', 8, undefined, ix);
    expect(motor.classify('Mangueras hidráulicas 3/4').list[0]?.code).toBe('40142000');
    expect(r.list[0]?.code).toBe('40142020');
    expect(r.list[0]?.confirmacion).toMatchObject({ tipo: 'exacta', por: 'palabras' });
  });

  it('la clave confirmada va primero aunque tenga menos puntos que otra', () => {
    const r = motor.classify('FILTRO DE AIRE', 8, undefined, indice(conf('FILTRO DE AIRE', '40161513')));
    expect(r.list[0]?.code).toBe('40161513');
    expect((r.list[0]?.score ?? 0) < (r.list[1]?.score ?? 0)).toBe(true);
  });

  it('una clave confirmada que no existe en el catálogo se ignora y se avisa', () => {
    const ix = indice(conf('AMORTIGUADOR DELANTERO', '99999999'));
    const r = motor.classify('AMORTIGUADOR DELANTERO', 8, undefined, ix);
    expect(r.confirmada).toBeUndefined();
    expect(r.confirmadaIgnorada).toEqual({ clave: '99999999', descripcion: 'AMORTIGUADOR DELANTERO', por: 'texto' });
    const { confirmadaIgnorada: _, ...resto } = r;
    expect(JSON.stringify(resto)).toBe(JSON.stringify(motor.classify('AMORTIGUADOR DELANTERO')));
  });

  it('si el mismo texto tiene una clave inexistente, se usa la de las mismas palabras y se avisa', () => {
    const ix = indice(conf('AMORTIGUADOR DELANTERO 4421', '25172011'), conf('AMORTIGUADOR DELANTERO', '99999999'));
    const r = motor.classify('AMORTIGUADOR DELANTERO', 8, undefined, ix);
    expect(r.list[0]?.code).toBe('25172011');
    expect(r.confirmada?.por).toBe('palabras');
    expect(r.confirmadaIgnorada?.clave).toBe('99999999');
  });

  it('descripción parecida: la clave sube con un bono acotado y explicado', () => {
    const sin = motor.classify('SENSOR DE PRESION DE ACEITE', 8);
    const antes = sin.list.findIndex((c) => c.code === '41111957');
    const r = motor.classify('SENSOR DE PRESION DE ACEITE', 8, undefined, indice(conf('SENSOR DE PRESION DE ACEITE DE MOTOR', '41111957')));
    const despues = r.list.findIndex((c) => c.code === '41111957');
    const c = r.list[despues];
    expect(despues).toBeLessThan(antes);
    expect(c?.parts.S).toBe(15);
    expect(c?.score).toBe((sin.list[antes]?.score ?? 0) + 15);
    expect(c?.confirmacion).toEqual({ tipo: 'parecida', descripcion: 'SENSOR DE PRESION DE ACEITE DE MOTOR', similitud: 0.75, proporcion: 1 });
    expect(r.confirmada).toBeUndefined();
    // Acotado: no supera a la recomendación del diccionario con la misma evidencia de texto.
    expect(r.list[0]?.code).toBe('41111927');
  });

  it('el bono de parecidas nunca pasa de 20 y se reparte si las confirmaciones no coinciden', () => {
    expect(BONO_PARECIDA).toBe(20);
    const ix = indice(conf('SENSOR DE PRESION DE ACEITE DE MOTOR', '41111957'), conf('SENSOR DE PRESION DE ACEITE DE CAJA', '41111959'));
    const r = motor.classify('SENSOR DE PRESION DE ACEITE', 20, undefined, ix);
    const a = r.list.find((c) => c.code === '41111957');
    const b = r.list.find((c) => c.code === '41111959');
    expect(a?.parts.S).toBe(8);
    expect(b?.parts.S).toBe(8);
    expect(a?.confirmacion).toMatchObject({ proporcion: 0.5 });
    for (const d of casos) for (const c of motor.classify(d, 80, undefined, ix).list) expect(c.parts.S ?? 0).toBeLessThanOrEqual(BONO_EXACTA);
  });

  it('una parecida trae su clave aunque el texto no la encuentre', () => {
    const ix = indice(conf('MOFLE CROMADO DOBLE', '25173703'));
    const sin = motor.classify('MOFLE CROMADO', 80);
    expect(sin.list.some((c) => c.code === '25173703')).toBe(false);
    const r = motor.classify('MOFLE CROMADO', 80, undefined, ix);
    expect(r.list.find((c) => c.code === '25173703')?.confirmacion?.tipo).toBe('parecida');
  });

  it('descripción sin palabras útiles: solo cuenta la confirmación del mismo texto', () => {
    expect(motor.classify('PZA 3/4 12MM').list).toEqual([]);
    const r = motor.classify('pza 3/4  12mm', 8, undefined, indice(conf('PZA 3/4 12MM', '31161500')));
    expect(r.list).toHaveLength(1);
    expect(r.list[0]).toMatchObject({ code: '31161500', parts: { H: 0, D: 0, S: BONO_EXACTA }, confirmacion: { tipo: 'exacta', por: 'texto' } });
  });

  it('lo confirmado no se castiga por familia ajena', () => {
    const r = motor.classify('GUANTE DE NITRILO', 80, undefined, indice(conf('GUANTE DE NITRILO', '42132203')));
    expect(r.list[0]?.code).toBe('42132203');
    expect(r.list[0]?.why).not.toContain('Familia ajena a refacciones');
  });
});

describe('rendimiento del índice', () => {
  it('10,000 confirmaciones: se indexan y consultan sin recorrerlas todas', () => {
    const piezas = ['filtro', 'manguera', 'sensor', 'valvula', 'balata', 'amortiguador', 'bomba', 'tapon', 'abrazadera', 'foco'];
    const extras = ['aire', 'aceite', 'presion', 'combustible', 'freno', 'motor', 'cabina', 'hidraulica', 'agua', 'escape', 'radiador', 'direccion'];
    const claves = ['40161505', '40142020', '41111957', '25171700', '25172003', '40151601', '25172408', '31162414'];
    const lista: ConfirmacionGuardada[] = [];
    for (let i = 0; i < 10_000; i++) {
      const d = `${piezas[i % piezas.length]} ${extras[i % extras.length]} ${extras[(i * 7) % extras.length]} ${i}`;
      lista.push(conf(d, claves[i % claves.length] as string, i));
    }
    const t0 = performance.now();
    const ix = indice(...lista);
    const tIndice = performance.now() - t0;
    expect(ix.size).toBe(10_000);
    const t1 = performance.now();
    for (let i = 0; i < 2_000; i++) motor.classify(`${piezas[i % piezas.length]} ${extras[(i * 3) % extras.length]} X${i}`, 80, undefined, ix);
    const tConsultas = performance.now() - t1;
    console.info(`[confirmaciones] índice de 10,000 en ${tIndice.toFixed(0)} ms; 2,000 clasificaciones en ${tConsultas.toFixed(0)} ms`);
    expect(tIndice).toBeLessThan(5_000);
    expect(tConsultas).toBeLessThan(5_000);
  });
});
