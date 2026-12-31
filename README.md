# CartaPorteGuard

[![CI](https://github.com/Davix00/CartaPorteGuard/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Davix00/CartaPorteGuard/actions/workflows/ci.yml)

**Clasifica, valida y timbra sin sustos.**

Herramienta web para asignar la clave `c_ClaveProdServCP` del complemento Carta Porte 3.1 y validar XML (mercancías y autotransporte). **Lo que analizas se queda en el navegador**: los artículos, las listas y los XML no se suben a ningún servidor. Lo único que sale es lo que la persona revisa y decide enviar: un reporte de error o la clave de un artículo que la herramienta no supo clasificar.

El menú tiene cuatro secciones:

- **Artículos**, con dos modos: **Uno por uno** (`#clasificar`) y **Lista completa** (`#lista`).
- **Vehículos** (`#vehiculo`): configuración, permiso, peso, placas, remolques y seguro; ver [`features/vehiculo`](apps/web/src/features/vehiculo/README.md).
- **XML** (`#xml`): revisión antes de timbrar.
- **Reportar** (`#reportar`): avisar de una clave equivocada o un catálogo desactualizado. Llega por correo y necesita dos variables en Vercel; ver [`features/reportar`](apps/web/src/features/reportar/README.md).

Si la herramienta no estaba segura de un artículo y la persona confirma su clave, la invita a compartirla para mejorar. El motor no aprende solo: cada aporte lo revisa y agrega una persona; ver [`features/aportar`](apps/web/src/features/aportar/README.md).

## Requisitos y comandos

Node 22.18 o superior (los scripts `.ts` corren con el soporte nativo de TypeScript de Node).

| Comando | Qué hace |
|---|---|
| `npm install` | Instala todo (npm workspaces) |
| `npm run dev` | App en modo desarrollo (Vite) |
| `npm run build` | Compila la app en `apps/web/dist` |
| `npm run test` | Pruebas (Vitest): motor, paridad y worker |
| `npm run lint` | ESLint |
| `npm run revisar:xml` | Revisa una carpeta de XML privados y da solo conteos (ver «Lotes de XML privados») |
| `npm run aportes -- ruta/al/archivo.txt` | Lee aportes pegados en un archivo: cuáles se repiten, qué claves no existen y qué responde hoy el motor |
| `npm run banco` | Mide el motor contra listas con clave esperada (ver «Banco de pruebas») |
| `npm run banco:empaques` | Mide productos con su empaque, bien escritos y con faltas (`packages/engine/test/productos.txt`) |
| `npm run banco:avisos` | Mide los avisos de clave del revisor de XML con ejemplos inventados (`packages/engine/test/avisos.csv`) |
| `npm run banco:generar` | Genera una lista sintética nueva desde el catálogo |
| `npm run typecheck` | TypeScript estricto en todos los paquetes |
| `npm run data -- ruta/CatalogosCartaPorte31.xls` | Regenera los datos desde el Excel del SAT |
| `npm run og` | Regenera la imagen para compartir (`og.png`) y el `apple-touch-icon.png` con Edge sin ventana (ver abajo) |

## Estructura

```
packages/engine/            Motor de clasificación (TypeScript puro, sin React ni DOM)
  src/classify/             normalize (fold, toks, stem) · spelling (sonido, Correctora) · frases · ingles · engine (Clasificador) · calibracion · confirmaciones · material-peligroso
  src/data/diccionario.ts   Diccionario experto (fuente versionada)
  src/data/productos-conocidos.ts  Marcas y apodos que el catálogo no trae (AdBlue, tumbaburros): qué son y qué claves les quedan
  src/data/nombres-comunes.ts  Nombres de todos los días que el catálogo escribe de otra forma («sosa cáustica»)
  src/types.ts              Tipos de los JSON de datos
  scripts/generar-datos.ts  Excel del SAT → apps/web/public/data/*.json
  test/                     Paridad, casos públicos y pruebas unitarias
apps/web/                   App React 19 + Vite + Tailwind 4 + motion
  public/data/              JSON generados (se versionan)
  public/og.png             Imagen para compartir 1200×627 (og:image); con apple-touch-icon.png, salen de scripts/og
  scripts/og/               Plantillas HTML + generar.ts de las imágenes para compartir (npm run og)
  scripts/paginas/          Plugin de Vite: portada ya pintada en el HTML, páginas estáticas, sitemap.xml y robots.txt
  src/paginas/              Guías y claves por mercancía (ver «Páginas para buscadores»)
  src/app/                  Shell: encabezado, tema, menú, carga, pie; marca.ts (nombre y textos del producto); sheetjs.ts (Excel bajo demanda)
  src/ui/                   Sistema de diseño (ver DESIGN.md)
  src/worker/               Catálogo en Web Worker + cliente tipado + useCatalogo() + confirmaciones en IndexedDB
  src/features/clasificar/  Artículos, modo «Uno por uno»
  src/features/confirmaciones/  Panel "Mis confirmaciones" (importar, exportar, buscar y borrar)
  src/features/lista/       Artículos, modo «Lista completa»
  src/features/xml/         Sección «XML»
  src/features/vehiculo/    Sección «Vehículos»
  src/features/reportar/    Sección «Reportar» y diálogo junto a los resultados
  src/features/aportar/     Compartir la clave de un artículo que la herramienta no supo clasificar
  api/reportar.ts           Función de Vercel que manda los reportes y los aportes por correo
```

### Quién toca qué (fase 2)

| Pantalla | Carpeta propia | Puede usar (sin modificar) |
|---|---|---|
| Artículos, uno por uno | `apps/web/src/features/clasificar/` | `ui/`, `worker/`, `@ccp/engine` |
| Artículos, lista completa | `apps/web/src/features/lista/` | `ui/`, `worker/`, `@ccp/engine`, `xlsx` |
| XML | `apps/web/src/features/xml/` | `ui/`, `worker/`, `@ccp/engine` |

Cada pantalla exporta un componente sin props (`ClasificarTab`, `ListaTab`, `XmlTab`, `VehiculoTab`, `ReportarTab`) que `App.tsx` ya monta. `VehiculoTab` se descarga al abrirla. El título y la frase de cada sección, y el título del documento de cada pantalla, están en `src/paginas/titulos.ts`; una pantalla nueva también va en `src/app/pestanas.ts` y en el script de `index.html`. Los hash de las pantallas no se renombran: hay enlaces publicados que los usan. Si una pantalla necesita algo nuevo en `ui/` o en el worker, mejor proponerlo que editarlo en paralelo. Las pruebas de lógica de cada pantalla van junto a su código como `*.test.ts` (Vitest las encuentra solas).

## Vista previa al compartir

`index.html` trae Open Graph y la tarjeta grande de X con URL absolutas a `MARCA.sitio` (`src/app/marca.ts`): `og:url`, `og:image` (1200×627, PNG), su `alt`, `twitter:card=summary_large_image` y `<link rel="canonical">`. La descripción para compartir es `MARCA.descripcionCorta` (≤ 155 caracteres).

La imagen es una plantilla HTML (`apps/web/scripts/og/og.html`) que toma los tokens y las manchas del tema claro de `src/index.css`, el escudo de `public/favicon.svg` y los textos de `marca.ts`. Para regenerarla tras cambiar la plantilla o la marca:

```sh
npm run og     # escribe apps/web/public/og.png y apple-touch-icon.png y verifica medidas y peso
```

Usa Edge (o Chrome) en modo sin ventana; si no está en su ruta habitual, indica el ejecutable en la variable `NAVEGADOR`. Las fuentes son las del sistema, así que genera en Windows 11 para que salga igual que la app. LinkedIn guarda la vista previa en caché: tras publicar una imagen nueva, pide que la vuelva a leer en su [Post Inspector](https://www.linkedin.com/post-inspector/).

## Páginas para buscadores

`npm run build` pinta la portada dentro de `index.html` y escribe cada guía como HTML estático (`dist/<ruta>/index.html`), sin JavaScript de React. También genera `sitemap.xml` y `robots.txt`. En `npm run dev` las páginas se ven en las mismas rutas.

- **Agregar una mercancía:** su ruta y nombre van en `CARGAS` (`src/paginas/rutas.ts`) y su contenido en `src/paginas/cargas.ts`. En los textos, `{30111601}` escribe la clave con su descripción, `{=30111601}` solo la clave y `{mp:30111601}` su valor de material peligroso. Todo sale de `catalogo.json`; una clave que no existe detiene el build.
- **Reglas de Carta Porte:** solo las que confirma un documento del SAT, enlazado desde `src/paginas/fuentes.ts`.
- **Cambiar de dominio:** `MARCA.sitio` en `src/app/marca.ts`. De ahí salen las URL canónicas, Open Graph, los datos estructurados, el sitemap y robots.txt.
- **Google Search Console:** pega el código de «Etiqueta HTML» (solo el valor de `content`) en `MARCA.verificacionGoogle`, o pon el archivo `google….html` en `apps/web/public/`. Tras publicar, envía `sitemap.xml`.

`src/paginas/paginas.test.ts` revisa claves, títulos, enlaces internos, datos estructurados y sitemap.

## Datos

`npm run data` lee `CatalogosCartaPorte31.xls` (no se versiona; por omisión `sat/CatalogosCartaPorte31.xls` o la variable `CCP_SAT_XLS`) y escribe en `apps/web/public/data/`:

| Archivo | Contenido |
|---|---|
| `catalogo.json` | c_ClaveProdServCP vigente: `[clave, descripción, palabras similares, material peligroso]` |
| `peligrosos.json` | `{ mp: [clave ONU, descripción, clase], emb: [clave, descripción] }` |
| `diccionario.json` | Diccionario experto (valida que todas sus claves existan en el catálogo) |
| `autotransporte.json` | c_ConfigAutotransporte (ejes, llantas, remolque), c_SubTipoRem, c_TipoPermiso, c_FiguraTransporte, c_ParteTransporte |
| `mercancias.json` | c_ClaveUnidadPeso, c_CveTransporte, c_RegimenAduanero, c_DocumentoAduanero, c_TipoMateria, c_SectorCOFEPRIS, c_FormaFarmaceutica, c_CondicionesEspeciales |
| `meta.json` | Versión (hash del contenido), versión SAT del catálogo, conteos y tamaños |

La versión de `meta.json` se inyecta en el build y va como `?v=` en las URL de los datos; el worker además los guarda en Cache Storage, así que la segunda visita no descarga nada.

## Motor (`@ccp/engine`)

```ts
import { Clasificador, mpInfo, atributosXml, confianza } from '@ccp/engine';

const motor = new Clasificador(catalogo, diccionario);
const r = motor.classify('COMPRESOR PWR PRO PARA KENWORTH T680', 8 /* límite */, claveActual /* opcional: se evalúa siempre */, confirmaciones /* opcional */);
// r = { tokens, head, dict, fixes, list: [{ code, desc, sim, mp, score, puntos, parts: { H, T, C, X, D, P, L?, S? }, why, confirmacion? }], confirmada?, confirmadaIgnorada? }
motor.headOf('BOLSA DE AIRE 1R14'); // 'bolsa aire'
motor.lookup('25172003');           // { code, desc, sim, mp } | null
mpInfo('0,1');                      // { tono: 'advertencia', etiqueta, descripcion, xml }
```

Cada candidata trae dos medidas:

- `puntos` (1–99) = H pieza principal (40) + T otros términos (20) + C cobertura (10) + X giro de autotransporte (10) + D diccionario (25) + L descripción del catálogo completa en el texto (30) + S tus confirmaciones − P penalizaciones. Ordenan las claves y sirven para comparar dos entre sí. Un texto idéntico a una descripción del catálogo va siempre primero.
- `score` (1–99 %) = qué tan seguido acierta una lectura así, calibrado con el banco de pruebas (`calibracion.ts`). Se reparte entre las claves cercanas, así que entre todas no pasan de 100 %. `empatadas(list)` da las que quedan a menos de `PUNTOS_EMPATE` (5) puntos de la primera: ahí conviene que elija la persona.

Las marcas al inicio no cuentan como pieza, no hay que elegir un giro (sale del texto) y un texto que solo trae números o códigos no devuelve nada.

### Confirmaciones (señal S)

El original tenía una señal de historial alimentada con datos de una empresa; aquí no existe. En su lugar, `classify` acepta un `IndiceConfirmaciones` con lo que **la persona** confirmó (descripción → clave), guardado solo en su navegador:

```ts
import { IndiceConfirmaciones } from '@ccp/engine';
const confirmaciones = new IndiceConfirmaciones(motor, guardadas /* { llave, descripcion, clave, fecha }[] */);
confirmaciones.fijar('AMORTIGUADOR DELANTERO', '25172011'); // null borra
motor.classify('Amortiguador delantero', 8, undefined, confirmaciones).list[0].code; // '25172011'
```

- **Misma descripción o misma lectura**: si confirmaste la misma descripción (solo cambian mayúsculas, acentos o espacios; `por: 'texto'`) o una que el motor lee igual (mismas palabras útiles; `por: 'palabras'`), esa clave va **primero**, con S = 25 (`BONO_EXACTA`) y `confirmacion.tipo = 'exacta'`. Si varias descripciones con las mismas palabras tienen claves distintas, gana la más confirmada (y si empatan, la más reciente). La app solo dice «Confirmada por ti» con `por: 'texto'`; la otra se presenta como parecida, porque puede cambiar algo más que números o marcas (p. ej. DELANTERO por TRASERO). Regla en `apps/web/src/features/confirmaciones/presentacion.ts`.
- **Descripción parecida** (misma pieza principal y ≥ 50 % de palabras en común, `UMBRAL_PARECIDA`): S = 20 × similitud × proporción, hasta 20 (`BONO_PARECIDA`). Es menor que el peso del diccionario (25) a propósito: una parecida sube una clave, pero por sí sola no le gana a la recomendación principal del diccionario con la misma evidencia de texto.
- Una confirmación cuya clave no está en el catálogo cargado se ignora y se informa en `confirmadaIgnorada`.
- Sin índice o con el índice vacío, la salida es la misma que sin esta señal (lo verifica `confirmaciones.test.ts`).
- El índice agrupa por palabras y pieza principal con un índice invertido por palabra: buscar parecidas no recorre todas las confirmaciones (10,000 se indexan en ~0.2 s).

## Catálogo en Web Worker (`apps/web/src/worker`)

```tsx
const { api, carga, listo } = useCatalogo();
await api.classify(descripcion, { limite: 8, forzar: clave });
await api.classifyMany(items /* { descripcion, clave? }[] */, { limite: 80, top: 3, forzarClave: true, conCabeza: false, onProgress, signal });
await api.lookup(clave); await api.lookupMany(claves); await api.headOf(descripciones);
await api.buscarPeligrosos('aerosol', 40); await api.peligrosos();
await api.autotransporte(); await api.mercancias(); await api.info();
// Confirmaciones (IndexedDB del navegador; useEstadoConfirmaciones() da total y versión)
await api.confirmar([{ descripcion, clave /* null borra */ }]);
await api.listarConfirmaciones(busqueda, desde, cuantas); await api.borrarConfirmaciones();
await api.analizarImportacion(texto, nombre); await api.aplicarImportacion(ficha, 'combinar' | 'reemplazar');
await api.exportarConfirmaciones('csv' | 'json');
```

El worker carga las confirmaciones de IndexedDB en paralelo con el catálogo y las aplica en `classify` y `classifyMany`. Los cambios se escriben en orden y se avisan a las otras pestañas abiertas (BroadcastChannel). Si IndexedDB no está disponible (p. ej. navegación privada estricta), funcionan solo mientras la página siga abierta y el panel lo avisa.

Las llamadas se pueden hacer desde el primer render: el worker las atiende al terminar de cargar. `classifyMany` informa avance cada 250 artículos y se cancela con un `AbortSignal`. Para la sección «XML», el original usaba `limite: 5` sin forzar la clave actual (`forzarClave: false`) y `conCabeza: true` para detectar la misma pieza con claves distintas.

## Pruebas de paridad

- `packages/engine/test/paridad.test.ts` cuenta en cuántos casos privados cambia la primera clave frente al motor original y falla si son más de 11: avisa si las refacciones reales se mueven. Los casos **no** están en el repo (ruta en `CCP_PARIDAD`) y los mensajes solo dicen su número. Si el archivo no existe, la prueba se omite con un aviso. En CI (GitHub Actions: lint, tipos, pruebas y build en cada push a `main` y en cada PR) `CCP_PARIDAD` no se define, así que ahí siempre aparece como omitida.
- `packages/engine/test/casos-publicos.json`: 77 descripciones genéricas con su resultado esperado (el del motor original, salvo las mejoras anotadas en su `nota`), verificadas en cada `npm run test`.
- `packages/engine/test/carga-general.test.ts`: carga general, claves hermanas, marcas inventadas, ortografía, inglés, empates y textos sin información.
- `packages/engine/scripts/linea-base-original.mjs` regenera esas salidas con el motor original.

### Lotes de XML privados

`CCP_XML_PRIVADOS` es la carpeta con los XML, fuera del repo. El comando entra a las subcarpetas, ignora los archivos que empiezan con «._» y pasa cada XML por el mismo revisor que la sección «XML»:

```powershell
$env:CCP_XML_PRIVADOS = 'D:\ruta\a\los\xml'; npm run revisar:xml
```

Solo imprime cuántos archivos hay, cuántos salen sin errores, con errores o sin revisar, y cuántas veces sale cada regla, por su identificador (ver [`src/xml`](packages/engine/src/xml/README.md)) y su código del SAT. Nunca imprime nombres, RFC, UUID, placas, descripciones ni rutas, tampoco si algo falla. Sin la variable, se omite.

### Nombres comunes

`packages/engine/src/data/mercancias.ts` dice qué clave le toca a lo que la gente llama «tenis», «pantalla» o «croquetas». El motor lo lee directo, sin `npm run data`. Una descripción completa del catálogo escrita en el texto gana sobre el nombre común, y si el nombre es tal cual una descripción del mismo segmento, esa clave va primero.

`packages/engine/src/data/productos-conocidos.ts` hace lo mismo con marcas y apodos, y además dice qué es cada producto y de dónde se comprobó. Si el SAT no tiene una clave propia para él (AdBlue), la tabla lo marca como `aproximada`, dice por qué se propone cada clave y el porcentaje se queda en 45 % o menos.

Cuando el texto no alcanza para saber qué es, `classify` devuelve `general` (`src/classify/general.ts`) y ninguna clave pasa de 35 %. Hay tres niveles: `conocido` (está en la tabla y trae cómo escribirlo), `parcial` (alguna palabra coincide: trae qué se entendió, qué no y hasta cuatro usos para elegir) y `nada`. Se decide con lo que el motor entendió, no con una lista de casos. Para clasificar con un uso ya elegido se pasa su nombre en `uso` y sus claves en `force`.

«Corbata», «puerta», «ventilador» o «disco» son una refacción solo si el resto del texto habla de un camión o de una de sus partes: lo decide `packages/engine/src/data/vehiculo.ts`. Con eso cuentan las entradas `v` de `diccionario.ts`, y «puerta» pasa a «Puertas de automotores» si el catálogo tiene la refacción. Si no la tiene, lo que salga de otro ramo no pasa de 50 %.

### Ortografía y palabras que se confunden

Una palabra que no existe se cambia por la que suena igual («yanta», «cerbeza», «arina») o por la que está a una letra de distancia, dos si tiene ocho o más (`src/classify/spelling.ts`). Cuánto se exige depende de dónde está (`#corregir` en `engine.ts`): si es el artículo basta que una opción sea clara; si justo después viene otro artículo suele ser una marca, y solo se corrige si suena igual o si esa palabra lo confirma («cepiyo dental»); después del artículo, si el catálogo usa las dos juntas («leche en povo»). Si dos opciones quedan cerca, el porcentaje baja. Un texto corregido se muestra con menos porcentaje que el mismo texto bien escrito.

Nunca se cambia lo que está en el catálogo, en el diccionario, en el glosario de inglés o en `src/data/palabras-protegidas.ts` (marcas y palabras de factura), ni una abreviatura o un número de parte. Si una marca se corrige por error, agrégala ahí.

`src/data/ruido.ts` dice qué palabras no son el artículo aunque el catálogo las conozca: el ramo de una empresa («Muebles Dico comedor» es un comedor) y las de empaque u operación («tira 10», «transferencia»).

### Empaques

«EMPAQUE de PRODUCTO» es el producto: «cubeta de pintura» es pintura. `src/data/empaques.ts` lista los empaques y, tras los dos puntos, los materiales y usos con los que el empaque sí es el artículo («cubeta de plástico», «tambor de freno», «pipa de fumar»). El empaque mal escrito («tamvor», «caga») y las palabras pegadas («cajade», «sosacáustica») se arreglan antes de leer el producto (`src/classify/empaque.ts`, `#separar` y `#sinEmpaque` en `engine.ts`). Si no se reconoce lo que trae, el porcentaje queda bajo.

`packages/engine/test/productos.txt` tiene 424 productos con sus claves aceptables, revisadas contra el catálogo; `npm run banco:empaques -- --n=12 --detalle` les pone empaque y una o dos faltas con semilla fija y da los aciertos por empaque y por categoría. El vocabulario se ajustó con esa misma lista: un producto que no está en ella acertará menos.

### Banco de pruebas

La cifra principal es `packages/engine/test/texto-real.csv`: 1,337 descripciones escritas a mano como las teclea una empresa (producto + marca + medida), en ocho tandas; de la 4 a la 7 son refacciones de tractocamión, las de la 6 y la 7 llevan palabras que también son otra cosa («corbata», «puerta») y la 8 son faltas de ortografía de todos los ramos. `npm run banco` siempre la mide; `--sin-real` la omite. Los textos y el vocabulario del motor tienen el mismo autor, así que un texto nuevo acertará menos: las tandas `texto_real_3`, `texto_real_5` y `texto_real_7` se escribieron con el vocabulario ya cerrado, y su primera medición fue de 85 %, 65 % y 50 %. La `texto_real_8` se escribió antes de rehacer la ortografía: el motor anterior acertaba 60 %.

`clave_esperada` admite varias claves separadas por coma (la primera decide la parte) o `ninguna` si el texto no dice qué es: ahí lo correcto es callar o quedar abajo de 50 %.

`CCP_BANCO="lista1.csv,lista2.csv" npm run banco` mide aciertos (primera, primeras 3, familia), textos sin respuesta y calibración por grupo y categoría. Las listas van fuera del repo: CSV con `;` y columnas `descripcion`, `clave_esperada`, `grupo`, `categoria`. Cada clave esperada cae siempre en la misma parte, de ajuste (60 %) o reservada (40 %); `--fallas=N` solo enseña fallas de la parte de ajuste. `node packages/engine/scripts/calibrar.ts` ajusta el porcentaje con esa misma parte.

## Autor

© 2026 David Galavíz García · [Portafolio](https://www.davidgalaviz.com) · [GitHub](https://github.com/Davix00)

## Licencia

Copyright © 2026 David Galavíz García. Distribuido bajo la licencia GNU AGPL-3.0; ver [LICENSE](LICENSE).
