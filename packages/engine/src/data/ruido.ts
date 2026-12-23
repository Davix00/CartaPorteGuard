/**
 * Palabras que no dicen qué es la mercancía aunque el catálogo las conozca: el
 * ramo dentro del nombre de una empresa («Muebles Dico», «Grupo Bimbo») y las de
 * empaque u operación que van sueltas («tira 10», «transferencia»).
 */

/** Primera palabra del nombre de una empresa. Lo que se vende se nombra después. */
export const RAMOS: ReadonlySet<string> = new Set(
  (
    'grupo muebles muebleria aceros alimentos lacteos carnes maderas maderera plasticos pinturas cementos textiles telas vinos bebidas electronica ferreteria papeleria farmacia farmacias calzado ' +
    'zapateria jugueteria refaccionaria autopartes refacciones colchones materiales quimicos quimica laboratorio laboratorios productos industrias comercializadora distribuidora empacadora abarrotes dulceria vidrios herramientas'
  ).split(' '),
);

/** Cómo viene o qué se hace con la mercancía. Solo se quita si va suelta y el texto ya nombró un artículo. */
export const OPERACION: ReadonlySet<string> = new Set('transferencia traspaso traslado tira tiras blister carta pipa pipas termo'.split(' '));

/** «TRANSFERENCIA DE 500 L DIESEL», «TRASLADO DE CEMENTO»: el artículo es lo que sigue. */
export const TRAMITE = /^\s*(?:transferencia|traspaso|traslado|embarque|flete|entrega|envio)s?\s+(?:de\s+)?(?!calor|energia|datos|bancaria|electronica|termic)(?=\S)/;
