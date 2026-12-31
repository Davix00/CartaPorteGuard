/**
 * Texto como lo escribe una empresa: producto + marca + medida + empaque.
 * El conjunto completo está en texto-real.csv y se mide con scripts/banco.ts;
 * aquí se fija lo que nunca debe volver a pasar.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { acierta, filaBanco, leerCsv, NINGUNA, parteDeFila } from '../scripts/banco.ts';
import { MERCANCIAS } from '../src/data/mercancias.ts';
import { PRODUCTOS_CONOCIDOS } from '../src/data/productos-conocidos.ts';
import { Clasificador, type EntradaDiccionario, type FilaCatalogo } from '../src/index.ts';

const datos = new URL('../../../apps/web/public/data/', import.meta.url);
const json = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, datos), 'utf8')) as T;
const catalogo = json<FilaCatalogo[]>('catalogo.json');
const claves = new Set(catalogo.map((f) => f[0]));
const motor = new Clasificador(catalogo, json<EntradaDiccionario[]>('diccionario.json'));
const filas = leerCsv(readFileSync(new URL('texto-real.csv', import.meta.url), 'utf8')).map(filaBanco);

/** Antes salía otra cosa, casi siempre con porcentaje alto. */
const CASOS: [texto: string, claves: string][] = [
  ['croquetas para perro dog chow', '10121801'],
  ['triplay de pino 15mm', '11122001'],
  ['urea agricola 46%', '10171601'],
  ['colchon matrimonial spring air', '56101508'],
  ['toluene drum', '12191500'],
  ['amoxicilina suspension', '51101511'],
  ['paracetamol 500mg tabletas', '51142001'],
  ['pechuga de pollo congelada', '50112010 50111515'],
  ['aguacate hass caja 10kg', '50401700'],
  ['arroz super extra morelos 1kg', '50221101'],
  ['sabritas adobadas', '50192109'],
  ['lamina galvanizada cal 26', '30102004'],
  ['carton corrugado', '14121503 24112500'],
  ['cuaderno profesional scribe', '14111514'],
  ['tubo pvc sanitario 4 pulgadas', '40171517'],
  ['cable thw calibre 12', '26121634 26121613'],
  ['lavadora whirlpool 20kg', '52141601'],
  ['tenis nike air', '53111900'],
  ['alimento balanceado para cerdo', '10121500 10122100'],
  ['azucar estandar 50kg', '50161509'],
  ['huevo blanco 30 pzas', '50131612'],
  ['jeringa 5ml', '42142609 42142608'],
  ['office chairs', '56112104 56112102'],
  ['plastic bottles 500ml', '24122002'],
  ['carne molida de res', '50111513'],
  ['leche entera 1 l', '50131706'],
  ['acido clorhidrico', '47131831'],
  ['jaladera para cajon', '31162800 56101900'],
  ['soga de polipropileno', '31151503'],
  ['bisagra de libro 3 pulg', '31162403'],
  ['bisagra', '31162403'],
  ['bisagra puerta kenworth', '25174807'],
  ['crucero cardan spicer 1810', '25173810'],
  ['caja de cambios fuller 18 vel', '25173812'],
  ['tractocamion usado kenworth 2015', '25102100'],
  ['ventana de quinta rueda', '25181708'],
  ['ventana de aluminio 1.20 x 1.00', '30171600'],
  ['cofre freightliner cascadia', '25172606'],
  ['estribo para montar', '10141605'],
  ['patines de hielo', '49151602'],
  ['spring brake 30/30', '25171700'],
  ['soldadura 6013 1/8', '23271810'],
  ['tabla roca 1/2', '30161503 30161509'],
  ['raid mata moscas', '10191509'],
  ['llanta 205/55 r16', '25172504'],
  ['llanta 11r22.5', '25172503'],
  ['llanta 235/75r17.5', '25172503'],
  ['caja de carton', '24121503'],
  ['chile jalapeño', '50405625'],
  ['chiles jalapeños lata 220 g', '50171901'],
  ['estiercol de vaca', '10171501'],
  ['fabuloso lavanda 5 l', '47131805 47131801'],
  ['polipasto de cadena 1 ton', '24101600'],
  // La misma palabra es una refacción si el texto habla de un camión…
  ['birlo', '31161600'],
  ['birlos', '31161600'],
  ['birlo de rueda', '31161600'],
  ['birlos de seguridad para rin', '25172114'],
  ['tuerca para birlo', '31161700'],
  ['corbata para llanta', '25172500'],
  ['puerta de cabina kw', '25172203'],
  ['kenworth t680 tapete', '25174418'],
  ['disco de clutch 15.5 ceramico', '26112003'],
  ['refrigerante rojo elc', '25174004'],
  ['zapata de quinta rueda', '25181708'],
  ['ventilador fan clutch horton', '25174001'],
  ['enfriador de aceite isx', '25174000'],
  ['lona para plataforma', '30151901'],
  ['cable electrico 7 vias remolque', '26121800'],
  ['balatas 4707 con herraje', '25171712'],
  ['escalera para camion', '25174809'],
  ['cama baja 3 ejes', '25181717'],
  // …y es lo de siempre si no.
  ['corbata de seda', '53102502'],
  ['puerta de madera', '30171504'],
  ['ventilador de pedestal', '40101604'],
  ['refrigerante r134a', '24131513'],
  ['refrigerante para aire acondicionado de camion', '24131513'],
  ['zapato', '53111600'],
  ['escalera de aluminio', '30191501'],
  ['trompeta yamaha', '60131101'],
  ['pera anjou caja', '50305402'],
  ['silla de ruedas', '42192210'],
  ['vidrio laminado para camion', '30171705'],
  ['frenos de disco freightliner', '25171708'],
  ['cambio de aceite', '15121500'],
];

/** No dicen qué mercancía es, o el motor no puede estar seguro: porcentaje bajo o nada. */
const DUDOSOS = ['mercancia general', 'mercancia en transito', 'cloralex 950 ml', 'varios', 'carga consolidada', 'granada', 'foco para refrigerador',
  // El catálogo no tiene clave propia: se da la más cercana, con porcentaje bajo.
  'patin tipo holland 28 ton', 'nopal limpio en bolsa', 'urea automotriz def', 'pallets varios productos',
  // La marca es de camión y lo que se encuentra, no.
  'perilla eaton', 'contrapesos de balanceo', 'manija puerta freightliner', 'mesa plegable para trailer', 'silla para cabina'];

describe('texto real', () => {
  it.each(CASOS)('%s → %s', (texto, esperadas) => {
    expect(esperadas.split(' ')).toContain(motor.classify(texto, 1).list[0]?.code);
  });

  // Una descripción completa del catálogo manda sobre el nombre común que contiene.
  it.each([
    ['CAJAS DE ARENA PARA PATIOS DE RECREO', '49241507'],
    ['MUEBLES PRECIOSOS BIOMBOS DE POCA ALTURA O PANELES PARA JUGAR', '56121605'],
    ['SULFATO DE COBRE 25 KG', '51211624'],
    ['VIDRIO TEMPLADO 6MM', '30171706'],
    ['BOLSA DE HIELO 5 KG', '50202302'],
    ['TALCO MENNEN 200G', '53131614'],
    ['TALCO INDUSTRIAL GRANEL 25 KG', '11101518'],
  ])('%s → %s (catálogo o nombre común)', (texto, clave) => {
    expect(motor.classify(texto, 1).list[0]?.code).toBe(clave);
  });

  it.each(DUDOSOS)('«%s» no se muestra como seguro', (texto) => {
    expect(motor.classify(texto, 1).list[0]?.score ?? 0).toBeLessThanOrEqual(50);
  });

  it.each(['', '   ', 'asdfgh', '123', 'XK-9 4471', '...'])('basura «%s» → nada', (texto) => {
    expect(motor.classify(texto).list).toEqual([]);
  });

  it('el conjunto tiene 300 filas o más, sin repetir y con claves que existen', () => {
    expect(filas.length).toBeGreaterThanOrEqual(300);
    expect(new Set(filas.map((f) => f.descripcion.toLowerCase())).size).toBe(filas.length);
    expect(filas.filter((f) => !f.validas.length || !f.categoria)).toEqual([]);
    expect(filas.flatMap((f) => f.validas).filter((c) => c !== NINGUNA && !claves.has(c))).toEqual([]);
  });

  it('no baja lo ganado en la parte de ajuste, y lo que se muestra con 80 % o más acierta', () => {
    const r = filas.filter((f) => parteDeFila(f) === 'ajuste').map((f) => ({ f, top: motor.classify(f.descripcion, 1).list }));
    const bien = r.filter((x) => acierta(x.f, x.top));
    expect(bien.length / r.length).toBeGreaterThan(0.95);
    const seguras = r.filter((x) => (x.top[0]?.score ?? 0) >= 80);
    expect(seguras.filter((x) => acierta(x.f, x.top)).length / seguras.length).toBeGreaterThan(0.95);
  });
});

describe('mercancias.ts', () => {
  const grupos = MERCANCIAS.flatMap(([, principal, reglas]) => [principal, ...(reglas ?? []).map(([, c]) => c)]);

  it('todas las claves existen en el catálogo', () => {
    expect([...new Set(grupos.flatMap((g) => g.split(/[ =?]/)).filter((c) => c && !(c.startsWith('@') ? PRODUCTOS_CONOCIDOS.some((p) => `@${p.id}` === c) : claves.has(c))))]).toEqual([]);
  });

  it('cada entrada tiene nombres y al menos una clave, y sus reglas compilan', () => {
    for (const [nombres, principal, reglas] of MERCANCIAS) {
      expect(nombres.split('|').every((n) => n.replace('*', '').trim().length > 1), nombres).toBe(true);
      expect(!!principal || !!reglas?.length, nombres).toBe(true);
      for (const [re] of reglas ?? []) expect(() => new RegExp(re)).not.toThrow();
    }
  });
});
