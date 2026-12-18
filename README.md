# ClaveCarga

**La clave SAT correcta para tu Carta Porte 3.1.**

Herramienta web para asignar la clave `c_ClaveProdServCP` del complemento Carta Porte 3.1 y validar XML (mercancías y autotransporte). **Todo se procesa en el navegador**: los archivos no se suben a ningún servidor.

Tres pestañas: **Clasificar artículo**, **Validar lista** y **Validar XML**.

## Requisitos y comandos

Node 22.18 o superior (los scripts `.ts` corren con el soporte nativo de TypeScript de Node).

| Comando | Qué hace |
|---|---|
| `npm install` | Instala todo (npm workspaces) |
| `npm run dev` | App en modo desarrollo (Vite) |
| `npm run build` | Compila la app en `apps/web/dist` |
| `npm run test` | Pruebas (Vitest): motor, paridad y worker |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript estricto en todos los paquetes |
| `npm run data -- ruta/CatalogosCartaPorte31.xls` | Regenera los datos desde el Excel del SAT |

## Estructura

```
packages/engine/            Motor de clasificación (TypeScript puro, sin React ni DOM)
  src/classify/             normalize (fold, toks, stem) · spelling (lev, KNOWN) · engine (Clasificador) · material-peligroso
  src/data/diccionario.ts   Diccionario experto (fuente versionada)
  src/types.ts              Tipos de los JSON de datos
  scripts/generar-datos.ts  Excel del SAT → apps/web/public/data/*.json
  test/                     Paridad, casos públicos y pruebas unitarias
apps/web/                   App React 19 + Vite + Tailwind 4 + motion
  public/data/              JSON generados (se versionan)
  src/app/                  Shell: encabezado, tema, pestañas, carga, pie; marca.ts (nombre y textos del producto)
  src/ui/                   Sistema de diseño (ver DESIGN.md)
  src/worker/               Catálogo en Web Worker + cliente tipado + useCatalogo()
  src/features/clasificar/  Pestaña "Clasificar artículo"
  src/features/lista/       Pestaña "Validar lista"
  src/features/xml/         Pestaña "Validar XML"
```

### Quién toca qué (fase 2)

| Pestaña | Carpeta propia | Puede usar (sin modificar) |
|---|---|---|
| Clasificar artículo | `apps/web/src/features/clasificar/` | `ui/`, `worker/`, `@ccp/engine` |
| Validar lista | `apps/web/src/features/lista/` | `ui/`, `worker/`, `@ccp/engine`, `xlsx` |
| Validar XML | `apps/web/src/features/xml/` | `ui/`, `worker/`, `@ccp/engine` |

Cada pestaña exporta un componente sin props (`ClasificarTab`, `ListaTab`, `XmlTab`) que `App.tsx` ya monta. Si una pestaña necesita algo nuevo en `ui/` o en el worker, mejor proponerlo que editarlo en paralelo. Las pruebas de lógica de cada pestaña van junto a su código como `*.test.ts` (Vitest las encuentra solas).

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
const r = motor.classify('COMPRESOR PWR PRO PARA KENWORTH T680', 8 /* límite */, claveActual /* opcional: se evalúa siempre */);
// r = { tokens, head, dict, fixes, list: [{ code, desc, sim, mp, score, parts: { H, T, C, X, D, P }, why }] }
motor.headOf('BOLSA DE AIRE 1R14'); // 'bolsa aire'
motor.lookup('25172003');           // { code, desc, sim, mp } | null
mpInfo('0,1');                      // { tono: 'advertencia', etiqueta, descripcion, xml }
```

Puntaje 1–99 = H pieza principal (40) + T otros términos (20) + C cobertura (10) + X giro de autotransporte (10) + D diccionario (25) − P penalizaciones. Es un port fiel del motor original; cualquier cambio de comportamiento debe pasar las pruebas de paridad.

## Catálogo en Web Worker (`apps/web/src/worker`)

```tsx
const { api, carga, listo } = useCatalogo();
await api.classify(descripcion, { limite: 8, forzar: clave });
await api.classifyMany(items /* { descripcion, clave? }[] */, { limite: 80, top: 3, forzarClave: true, conCabeza: false, onProgress, signal });
await api.lookup(clave); await api.lookupMany(claves); await api.headOf(descripciones);
await api.buscarPeligrosos('aerosol', 40); await api.peligrosos();
await api.autotransporte(); await api.mercancias(); await api.info();
```

Las llamadas se pueden hacer desde el primer render: el worker las atiende al terminar de cargar. `classifyMany` informa avance cada 250 artículos y se cancela con un `AbortSignal`. Para "Validar XML", el original usaba `limite: 5` sin forzar la clave actual (`forzarClave: false`) y `conCabeza: true` para detectar la misma pieza con claves distintas.

## Pruebas de paridad

- `packages/engine/test/paridad.test.ts` compara el motor contra la salida del `engine.js` original sobre casos privados que **no** están en el repo (ruta en `CCP_PARIDAD`). Si el archivo no existe, la prueba se omite con un aviso.
- `packages/engine/test/casos-publicos.json`: 77 descripciones genéricas con el resultado del motor original, verificadas en cada `npm run test`.
- `packages/engine/scripts/linea-base-original.mjs` regenera esas salidas con el motor original.

## Autor

© 2026 David Galavíz García · [Portafolio](https://davidgalaviz.vercel.app) · [GitHub](https://github.com/Davix00)

## Licencia

Copyright © 2026 David Galavíz García. Distribuido bajo la licencia GNU AGPL-3.0; ver [LICENSE](LICENSE).
