/**
 * Faltas de ortografía y palabras que se confunden: lo que se corrige, lo que
 * nunca se toca y que corregir no dé más seguridad que escribir bien.
 */
import { describe, expect, it } from 'vitest';
import { sonido } from '../src/classify/spelling.ts';
import { cargarClasificador } from './helpers.ts';

const motor = cargarClasificador();
const primera = (q: string) => motor.classify(q, 1).list[0];

describe('la falta no cambia el artículo', () => {
  it.each([
    ['cerbeza corona', '50202201', 'cerveza corona'],
    ['zapatoz de seguridad', '46181605', 'zapatos de seguridad'],
    ['tabuete', '56101514', 'taburete'],
    ['sandaias', '53111800', 'sandalias'],
    ['corres redonda', '26111803', 'correas redonda'],
    ['clavfs de 2 pulgadas', '31162000', 'clavos de 2 pulgadas'],
    ['refrijerador mabe', '52141501', 'refrigerador mabe'],
    ['jabon en polbo ariel', '47131811', 'jabon en polvo ariel'],
    ['tornilos hexagonales', '31161520', 'tornillos hexagonales'],
    ['Caisas para hombre de algodón', '53101602', 'Camisas para hombre de algodón'],
    ['Leche entera en povo de 900 gramos', '50131704', 'Leche entera en polvo de 900 gramos'],
    ['Pivotes (ejes) para asientoos', '56112303', 'Pivotes (ejes) para asientos'],
    ['Corrers en V de hule', '26111801', 'Correas en V de hule'],
    ['yantas para camion 295/80r22.5', '25172503', 'llantas para camion 295/80r22.5'],
    ['coclhon individual', '56101508', 'colchon individual'],
    ['cavle uso rudo', '26121545', 'cable uso rudo'],
  ])('%s → %s', (mal, clave, bien) => {
    const r = primera(mal);
    expect(r?.code).toBe(clave);
    expect(r?.score ?? 100).toBeLessThanOrEqual(primera(bien)?.score ?? 0);
  });
});

describe('no se corrige', () => {
  it.each([
    // Marcas que se parecen a una palabra.
    'grupo bimbo', 'dico', 'lala', 'mabe', 'levis', 'ray ban', 'gruma', 'torrey',
    // Bien escritas aunque el catálogo no las traiga, cortadas o en inglés.
    'arpilla', 'escamas', 'sarten antiadherente', 'refrig', 'amort', 'bubble', 'clamshell',
    // Números de parte.
    'XK-9 4471', 'ref. abanco-1234', 'cerbez-22',
    // Basura.
    'asdfgh', 'XQZW RTYP', 'qwerty', 'lkjhg',
  ])('%s', (q) => expect(motor.classify(q).fixes).toEqual([]));

  it.each(['asdfgh', 'XQZW RTYP', 'lkjhg qwerty'])('basura «%s» → nada', (q) => expect(motor.classify(q).list).toEqual([]));

  it('una marca inventada antes del artículo no le quita el lugar', () => {
    expect(primera('zapral cemento gris 50 kg')?.code).toBe('30111601');
    expect(primera('lecher tornillo hexagonal')?.desc).toMatch(/^Tornillo/);
  });
});

it('sonido: las confusiones comunes suenan igual', () => {
  for (const [a, b] of [['cerbeza', 'cerveza'], ['zapatoz', 'sapatos'], ['refrijerador', 'refrigerador'], ['yanta', 'llanta'], ['arina', 'harina'], ['pantalom', 'pantalon'], ['inpermeable', 'impermeable'], ['qeso', 'queso'], ['wiski', 'whisky']] as const)
    expect(sonido(a), a).toBe(sonido(b));
  expect(sonido('caro')).not.toBe(sonido('carro'));
  expect(sonido('chile')).not.toBe(sonido('quile'));
});

describe('palabras que se confunden', () => {
  it.each([
    ['válvula neumática 5/2 festo', '40141603'],
    ['válvulas neumáticas', '40141603'],
    ['válvula de neumático tr413', '25171905'],
    ['medias de nylon para dama', '53102400'],
    ['media flecha', '25173801'],
    ['hidrocortisona crema 1%', '51181706'],
    ['clomipramina 25 mg tira 10', '51141614'],
    ['acetazolamida 250 mg tira 10', '51141501'],
    ['botas vaqueras de piel', '53111500'],
    ['botas de seguridad con casquillo', '46181604'],
    ['grupo bimbo pan blanco', '50181901'],
    ['grupo bimbo leche entera en polvo', '50131704'],
    ['muebles dico comedor 6 sillas', '56101543'],
    ['muebles preciosos camas matrimoniales de madera', '56101515'],
    ['muebles preciosos bancos de madera', '56112109'],
    ['muebles de oficina', '56101700'],
    ['gabinete metalico de archivo 4 gavetas', '56101702'],
    ['gabinetes de archivo metálicos', '56101702'],
    ['botones para ropa regular maquila', '53141505'],
    ['transferencia de 500 litros diesel', '15101505'],
    ['cemento gris transferencia', '30111601'],
    ['tiras reactivas', '41116201'],
    ['cinta adhesiva rollo', '31201500'],
    ['papel carta', '14111507'],
  ])('%s → %s', (q, clave) => {
    const r = primera(q);
    expect(r?.code).toBe(clave);
    expect(r?.score).toBeGreaterThanOrEqual(70);
  });

  it('«botas de trabajo» muestra la duda y ofrece las botas comunes', () => {
    const { list } = motor.classify('botas de trabajo');
    expect(list[0]?.code).toBe('46181604');
    expect(list[0]?.score).toBeLessThan(80);
    expect(list.slice(0, 3).map((c) => c.code)).toContain('53111500');
  });

  it('«biocombustibles sólidos» no tiene clave propia: porcentaje bajo', () => {
    expect(primera('biocombustibles sólidos')?.code).toBe('15101600');
    expect(primera('biocombustibles sólidos')?.score).toBeLessThan(50);
  });
});
