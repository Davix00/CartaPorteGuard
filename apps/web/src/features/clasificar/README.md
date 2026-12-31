# Artículos, modo «Uno por uno»

Escribe la descripción de un artículo y obtén la clave c_ClaveProdServCP, por qué se eligió y qué exige el XML de material peligroso.

## Decisiones de UX

- **Clasifica mientras escribes** (350 ms después de la última tecla, desde 3 letras). El motor corre local en el worker y responde en milisegundos, así que el resultado aparece sin pulsar nada y se ve cómo cambia al afinar el texto. Enter o «Clasificar» lo fuerzan al instante.
- **Sin coincidencias mientras escribes** se muestra como aviso discreto («sigue escribiendo»), porque una palabra a medias es normal. Con Enter aparecen los consejos completos.
- **Descripción demasiado general**: si el texto no alcanza para saber qué es, no se da una clave. Se dice qué se entendió y qué no (a lo más 3 palabras de cada tipo, sin unidades, normas ni adjetivos sueltos), y cómo escribirlo. Si el producto está en la tabla, el ejemplo es suyo; si no, se avisa que es de otro. Si puede ser varias cosas, se elige el uso y se vuelve a clasificar solo con las claves de esa familia (con «Elegir otro uso» para regresar). Una sola palabra desconocida mientras escribes cuenta como «sigue escribiendo».
- **Clave aproximada**: cuando el SAT no tiene una clave propia (AdBlue), el título lo dice y un aviso explica qué es el producto y por qué se propone cada clave. Sustituye a los avisos de empate y de compatibilidad baja. Las claves de ese aviso no se repiten en «Otras claves posibles».
- **Búsquedas recientes** (localStorage, máximo 8, con «Borrar historial»): solo se guardan búsquedas confirmadas (Enter, ejemplo, reciente, copiar o elegir una clave), no cada palabra a medias. Al volver a una reciente se restaura la clave que habías elegido.
- **Ejemplos** solo con el campo vacío: con texto estorban y, en móvil, empujaban el resultado fuera de la pantalla. En móvil las recientes van en una fila con desplazamiento horizontal.
- **Elegir otra clave** la vuelve principal (con «Volver a la sugerida»), mueve el foco a su título y desplaza la vista hacia ella. También la **confirma** para esa descripción (ver [`../confirmaciones/README.md`](../confirmaciones/README.md)).
- **Confirmar esta clave** guarda descripción → clave solo en este navegador; la próxima vez esa clave va primero con «Confirmada por ti» y se puede quitar con «Quitar confirmación». Si una confirmación parecida subió la clave, lo dice la insignia «Parecida a una que confirmaste» y la fila «Tus confirmaciones» de «Por qué esta clave».
- **Compartir la clave**: si no se reconoció, era muy general, aproximada o dudosa, al confirmarla se invita a compartirla, debajo de los botones y sin interrumpir (ver [`../aportar/README.md`](../aportar/README.md)).
- **Empates**: si otras claves quedan a menos de 5 puntos de la sugerida, un aviso dice «elige tú» y las ofrece ahí mismo.
- **Por qué esta clave** explica los puntos, no el porcentaje. Va plegado; el encabezado ya dice lo principal en una frase («Es la pieza que leí y el diccionario la recomienda»).
- **Material peligroso**: con "0,1" se pregunta «¿Es material peligroso?» (por omisión «No», como el original) y solo con «Sí» aparecen los buscadores de clave ONU y embalaje. Sin texto, el buscador de ONU sugiere materiales que coinciden con las palabras del artículo, sin elegir ninguno. Las clases 1.x (explosivos) llevan advertencia.
- **Atributos XML**: se muestran tal cual se copian. En Carta Porte 3.1 la clave va en `BienesTransp` (no en `ClaveProdServ`, que es del Concepto del CFDI y usa otro catálogo).
- Al cambiar de pantalla y volver se conserva la búsqueda, la clave elegida y lo elegido de material peligroso (memoria del módulo, sin almacenamiento).

## Archivos

| Archivo | Qué hace |
|---|---|
| `ClasificarTab.tsx` | Orquesta estado, clasificación en vivo, confirmaciones y qué vista mostrar |
| `Buscador.tsx` | Campo, ejemplos, búsquedas recientes y botón «Mis confirmaciones» |
| `ResultadoPrincipal.tsx`, `Medidor.tsx` | Clave, compatibilidad, confianza, lectura, correcciones y «Confirmar esta clave» |
| `MaterialPeligroso.tsx`, `SelectorCatalogo.tsx` | Regla de material peligroso, buscadores de ONU y embalaje, atributos XML |
| `Desglose.tsx` | «Por qué esta clave» (con la fila «Tus confirmaciones» si alguna sumó) |
| `OtrasClaves.tsx` | Alternativas con % y «Usar esta» (que también confirma) |
| `Conocido.tsx` | «Descripción demasiado general» y el aviso de producto (qué es, claves aproximadas y por qué) |
| `Estados.tsx` | Inicio, esperando catálogo, sin resultados y errores |
| `useClasificacion.ts`, `useHistorial.ts`, `usePeligrosos.ts` | Hooks (worker y localStorage) |
| `atributos.ts`, `desglose.ts`, `historial.ts`, `lectura.ts`, `peligrosos.ts` | Lógica pura, con pruebas `*.test.ts` |
| `segunda-opinion.ts` | Punto de extensión documentado para la segunda opinión de IA (no implementada) |
