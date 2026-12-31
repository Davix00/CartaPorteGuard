/**
 * Empaques, unidades y medidas con las que se nombra una mercancía: «EMPAQUE de
 * PRODUCTO» es el producto. Si lo que sigue es de qué está hecho o para qué
 * sirve («tarima de madera», «tambor de freno», «pipa de fumar»), el artículo sí
 * es el empaque: esas palabras van después de los dos puntos.
 */
const PLASTICOS = 'plastico|polietileno|polipropileno|pvc|hdpe|pead|nylon';
const METALES = 'metal|acero|aluminio|lamina|hierro|fierro|hojalata|alambre|cobre';
const GENERALES = 'segunda|uso|usada|desecho|repuesto|reciclaje|lujo|almacenamiento|almacenaje|transporte|exhibicion|proteccion|seguridad';

const LISTA = `
tarima: madera|${PLASTICOS}|metal|acero|aluminio|carga|exportacion|pino
pallet: madera|${PLASTICOS}|metal|acero|aluminio|carga|exportacion|pino
caja: carton|${PLASTICOS}|${METALES}|madera|corrugado|cambio|velocidad|transmision|direccion|herramienta|fusible|registro|inglete|dinero|musica|conexion|breaker|distribucion|empaque|embalaje|regalo|archivo|trailer|remolque|camion|torton|volteo|carga|control|acrilico|cristal|unicel|muelle
caja master:
cajon: madera|${PLASTICOS}|${METALES}|herramienta|escritorio|cocina|carton|arena|cajonera|bolear
bolsa: papel|kraft|${PLASTICOS}|${METALES}|tela|manta|yute|lona|rafia|ixtle|celofan|mano|dama|mujer|regalo|basura|dormir|compra|mandado|viaje|asa|camiseta|cierre|aire|burbuja|empaque|embalaje|colostomia|herramienta|orina|sangre|ziploc|piel|cuero|malla|agua|mensajero|mensajeria|vacio|playa|pan|boutique|suspension|cabina|carton
bolsa sellada:
saco: dormir|boxeo|box|vestir|rafia|yute|ixtle|papel|kraft|${PLASTICOS}|manta|tela|mezclilla|lino|lana|casimir|hombre|dama|caballero|nino|gala|sport|direccion|aire|empaque
costal: rafia|yute|ixtle|papel|kraft|${PLASTICOS}|manta|tela|box|boxeo|empaque|malla
supersaco: rafia|${PLASTICOS}|lona
costalilla: rafia|${PLASTICOS}
bulto:
paquete:
paca:
fardo:
atado:
manojo:
tula: lona|tela|piel|cuero|viaje|${PLASTICOS}|manta
lote: terreno
rollo: primavera
resma:
ciento:
millar:
docena:
par:
pieza:
juego: mesa|sala|comedor|te|azar|video|computadora|geometria|destreza|construccion|bano|jardin|muebles|consola|futbol|pelota|nintendo|xbox|playstation|bebe|nino|dado|dardo
kilo:
tonelada:
litro:
galon: ${PLASTICOS}
garrafon: ${PLASTICOS}|policarbonato|vidrio|cristal|pet
garrafa: ${PLASTICOS}|vidrio|cristal|${METALES}
bidon: ${PLASTICOS}|${METALES}
porron: ${PLASTICOS}
cubeta: ${PLASTICOS}|${METALES}|albanil|limpieza|trapeador|hielo|laboratorio
tambor: freno|${PLASTICOS}|${METALES}|eje|rueda|maza|masa|lavadora|secadora|imagen|impresora|toner|bateria|carton|fibra|embrague|clutch|lija|remolque|camion|tractor|trailer|torton|zapata|elevador|musica|juguete|guerra|cuero|madera
tambo: ${PLASTICOS}|${METALES}|basura|fibra|carton
barril: madera|${PLASTICOS}|${METALES}|roble|encino|polvora|conexion|manguera|laton|bronce
tote: ${PLASTICOS}
contenedor: basura|${PLASTICOS}|${METALES}|carga|carton|madera|vidrio|agua|comida|alimento|liquido|granel|maritimo|pies|unicel|residuo|desecho|desperdicio|reciclable|filtro|muestra|hielo
pipa: fumar|madera|vidrio|cristal|barro|${METALES}|camion|agua residual|brezo|crack
cisterna: ${PLASTICOS}|${METALES}|concreto
huacal: madera|${PLASTICOS}
guacal: madera|${PLASTICOS}
reja: ${METALES}|madera|ventilacion|arado|herreria|ventana|puerta|jardin|patio|perimetral|${PLASTICOS}|ciclonica
jaba: ${PLASTICOS}|madera
canasta: ${PLASTICOS}|mimbre|${METALES}|madera|palma|ropa|basquetbol|basquet|picnic|navidad|autoservicio|supermercado|bicicleta|freidora|carrizo|basura|regalo
charola: ${PLASTICOS}|${METALES}|unicel|foam|carton|vidrio|madera|bateria|pintura|pintor|hornear|horno|motor|carter|aceite|goteo|cable|servicio|pastel|melamina|cama|hielo|laboratorio|mayo
lata: ${METALES}|aerosol|conserva
frasco: vidrio|cristal|${PLASTICOS}|laboratorio|boca
botella: vidrio|cristal|${PLASTICOS}|pet|gas|oxigeno|${METALES}|spray|atomizador|dama|deportiva
estuche: ${PLASTICOS}|${METALES}|piel|cuero|madera|carton|tela|lente|anteojo|guitarra|violin|celular|laptop|tablet|viaje|herramienta|joyeria|joya|reloj|pistola|rifle|aseo|manicure|geometria|lapiz|camara|curacion|diagnostico|maquillaje
jaula: ${METALES}|madera|${PLASTICOS}|rodamiento|perro|gato|pajaro|hamster|conejo|ganado
corral: ${METALES}|madera|bebe|manejo|${PLASTICOS}
`;

export interface Empaque {
  /** Palabras del nombre: «caja master». */
  palabras: readonly string[];
  /** Con estas después de «de», el empaque es el artículo. */
  suyo: ReadonlySet<string>;
}

export const EMPAQUES: readonly Empaque[] = LISTA.trim()
  .split('\n')
  .map((l) => {
    const [nombre = '', resto = ''] = l.split(':');
    return { palabras: nombre.trim().split(' '), suyo: new Set(`${resto.trim()}|${GENERALES}`.split('|')) };
  })
  // «Caja master» antes que «caja».
  .sort((a, b) => b.palabras.length - a.palabras.length);

/** Empaques que no son otra cosa: sin «de» también dicen que lo que sigue es el producto («COSTAL CEMENTO»). */
export const SIN_DE: ReadonlySet<string> = new Set('supersaco costal huacal guacal tarima pallet bulto fardo garrafon galon bidon'.split(' '));

/** «Paca de lata de aluminio»: las latas en paca van a reciclaje, salvo que diga que son nuevas. */
export const PACA_DE_LATAS = /^([^a-z0-9]*(?:\d+\s+)?(?:pacas?|fardos?)\s+(?:de\s+)?)(?:latas?|botes?)\s+(?:de\s+)?aluminio\b(?!.*\bnuev[ao]s?\b)/;

/** Materiales con los que se hace el empaque, pero que también viajan: si traen otra seña, son el producto («tarima de madera aserrada», «saco de papel prensado»). */
export const SENA_DE_PRODUCTO = /^(?:al agua|aserrad|cepillad|triturad|molid|compactad|prensad|recuperad|empacad|de demolicion|de desecho|de desperdicio|de recicla|interior|higienic|bond|sanitari|granulad|acanalad|metalic|electronic|en polvo|en (?:hoja|rollo|barra|placa|lingote))/;
