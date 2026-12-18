# Sistema de diseño de ClaveCarga

Herramienta de trabajo para personal de oficina: clara, alegre y legible. Una sola acción principal por bloque, resultados que aparecen sin saltos y estados con texto (nunca solo color).

Todo vive en `apps/web/src/ui/` (componentes) y `apps/web/src/index.css` (tokens). Las pestañas importan desde `../../ui/index.ts`.

## Marca

- **Nombre:** ClaveCarga. **Subtítulo:** «La clave SAT correcta para tu Carta Porte 3.1». En el encabezado se escribe «Clave» en `ink` y «Carga» en `primary`.
- **Una sola fuente:** `apps/web/src/app/marca.ts` (`MARCA`): nombre, subtítulo, descripción, autor, año y enlaces. El encabezado y el pie la importan; `vite.config.ts` la inyecta en `index.html` (`<title>`, descripción, Open Graph) con los marcadores `%MARCA_…%` (un marcador sin valor detiene el build). «Clasificador» ya no es el nombre del producto; sí se usa como verbo («Clasificar artículo») y en el código (`Clasificador` del motor, paquetes y repo no cambian).
- **Logo y favicon:** documento con palomita en blanco sobre el coral de marca `#E94F37` (`fill-brand`); no llevan letras.
- **Pie:** privacidad, versión de los catálogos y «© 2026 David Galavíz García» con enlaces a portafolio, GitHub y al código (AGPL-3.0).

## Principios

1. **Lo importante primero.** La clave sugerida, el número de errores o el resumen van arriba y en grande; el detalle, debajo.
2. **Semáforo con palabras.** Verde agua = ok, ámbar = advertencia, carmesí = error (azul = información); siempre con ícono y texto (`<Badge tone="error">CP155</Badge>`).
3. **Sin sorpresas.** Las animaciones son de 140–220 ms, solo opacidad y desplazamientos cortos; con "reducir movimiento" se quitan los desplazamientos.
4. **Teclado completo.** Todo control es alcanzable con Tab, tiene foco visible (contorno primario de 2 px) y un objetivo táctil de 44 px.
5. **Nada sale del navegador.** Ningún componente carga recursos externos (sin fuentes web ni CDN).

## Tokens

Colores semánticos: cambian solos con el tema (`[data-theme]` en `<html>`). Úsalos como utilidades de Tailwind (`bg-surface`, `text-ink-muted`, `border-line`…). **No uses colores sueltos** (`bg-gray-100`, `#fff`).

Paleta de marca: crema `#F6F7EB`, coral `#E94F37`, carbón `#393E41`, azul `#3F88C5` y verde agua `#44BBA4`. El modo oscuro es **negro** (sin grises azulados).

| Token | Uso | Claro | Oscuro |
|---|---|---|---|
| `canvas` | Fondo de la página | `#f6f7eb` crema | `#000000` |
| `surface` | Campos, tablas, tarjetas sólidas | `#ffffff` | `#111111` |
| `surface-2` | Rellenos sutiles, hover, encabezado de tabla | `#eeefe3` | `#1b1b1b` |
| `ink` | Texto principal | `#393e41` carbón | `#ededed` |
| `ink-muted` | Texto secundario, etiquetas | `#53585b` | `#a6a6a6` |
| `line` | Divisores y bordes decorativos | `#e0e1d4` | `#262626` |
| `line-strong` | Bordes de controles (≥ 3:1) | `#808586` | `#767676` |
| `brand` / `on-brand` | Coral exacto de marca: logo, manchas del fondo. **Sin texto encima** (blanco da 3.7:1) | `#e94f37` / blanco | igual |
| `primary` | Acción principal, foco, pestaña activa, enlaces, acentos | `#c03a25` coral profundo | `#ff7b63` coral luminoso |
| `primary-hover` | Hover del botón primario | `#a23020` | `#ff9884` |
| `on-primary` | Texto sobre `primary` | `#ffffff` | `#0a0a0a` |
| `primary-soft` | Pestaña activa, selección, círculos de ícono | `#feede5` | `#2b130e` |
| `info` / `info-soft` | Información secundaria («Sin clave», avisos info). **Nunca como principal** | `#2d6ba1` / `#e4eef7` | `#6fa8dc` / `#0f1e2b` |
| `ok` / `ok-soft` | Semáforo verde agua (texto e íconos) | `#17735f` / `#ddf2ec` | `#4fc9b1` / `#0c2420` |
| `warn` / `warn-soft` | Semáforo ámbar | `#8a5300` / `#fbefd3` | `#f2b84b` / `#2a1f0b` |
| `error` / `error-soft` | Semáforo rojo: carmesí frambuesa, distinto del coral | `#a31440` / `#fce3eb` | `#ff6b8e` / `#2e0d16` |
| `ok-fill` / `warn-fill` | Rellenos decorativos de barras (medidor, distribución); nunca texto | `#44bba4` / `#e9a23b` | `#44bba4` / `#f2b84b` |
| `overlay` | Hover de filas | carbón 5 % | blanco 5 % |
| `glass`, `glass-strong`, `glass-line` | Vidrio (ver abajo) | blanco 62 % / crema 80 % / blanco 60 % | blanco 6 % / negro 72 % / blanco 10 % |

### Botón primario: por qué el coral es más profundo

Blanco sobre el coral de marca `#E94F37` da 3.7:1 (no pasa AA para texto de 15 px). Se eligió **un coral más profundo del mismo matiz para el fondo del botón** (`#C03A25`, blanco 5.4:1) en claro, y en oscuro **un coral más luminoso con texto casi negro** (`#FF7B63` + `#0A0A0A`, 7.8:1). El coral exacto queda para el logo y las manchas, donde no hay texto encima.

### Error frente al color de marca

Como el principal es rojo-coral, el error usa un **carmesí frambuesa** (matiz ~341°, más oscuro en claro y más rosado en oscuro), no un rojo puro: un rojo como `#C62828` queda a ΔE2000 4.7 del coral profundo (indistinguible). Con `#A31440` / `#FF6B8E` la diferencia es ΔE2000 17.5 (claro) y 16.0 (oscuro). Además el error **siempre** lleva ícono ✕ y texto («Clave incorrecta», «Con errores»), y su fondo `error-soft` es rosado frente al durazno de `primary-soft`.

Semáforo de «Validar lista» (7 estados → 5 tonos): incorrecta, inexistente y material peligroso = `error` (✕); dudosa = `warn` (⚠); sin clave = `info` azul (ⓘ); servicio = neutral gris (○); correcta = `ok` verde agua (✓). Diferencia mínima entre tonos: ΔE2000 21.7 (claro) y 24.5 (oscuro).

### Contraste verificado (WCAG 2.1 AA)

Medido con los valores de `index.css`, incluido el **peor caso del vidrio** (tarjeta sobre el centro de una mancha):

| Par | Claro | Oscuro |
|---|---|---|
| `ink` sobre lienzo / vidrio (peor) | 6.91 / 9.18 | 14.63 / 12.40 |
| `ink-muted` sobre lienzo / vidrio (peor) | 4.60 / 6.11 | 7.04 / 5.96 |
| `primary`, `info`, `ok`, `warn`, `error` sobre vidrio (peor) | ≥ 4.60 | ≥ 5.35 |
| Semáforo sobre su `*-soft` | ≥ 4.77 | ≥ 6.53 |
| Texto del botón primario (`on-primary` / `primary`) | 5.42 | 7.79 |
| `line-strong` (bordes de control) sobre vidrio (peor) | 3.17 | 3.20 |
| Foco (`primary`) sobre lienzo o vidrio (peor) | 3.46 | 5.71 |

El texto de color (`primary`, semáforo) va siempre sobre vidrio, `surface` o su `*-soft`; directo sobre el lienzo solo va `ink` / `ink-muted`.

### Vidrio esmerilado

- **Dónde:** contenedores — `Card` (por omisión), encabezado fijo, aviso de carga y toasts. **Nunca** en filas, celdas o elementos repetidos. Uso: `vidrio border border-glass-line` (o `vidrio-fuerte` para lo que pasa sobre texto: encabezado y toasts).
- **Receta:** fondo translúcido (`--glass`), `backdrop-filter: blur(20px) saturate(1.4)` (`--glass-filter`), borde de 1 px translúcido y `shadow-card`.
- **Tablas largas:** `<Card surface="solid">` (p. ej. resultados de «Validar lista»): superficie opaca para no recalcular el desenfoque detrás de cientos de filas. La tabla misma siempre es `bg-surface`.
- **Fondo:** `.fondo-manchas` (en `App.tsx`) pinta tres manchas fijas con degradados radiales: coral arriba a la izquierda, verde agua a la derecha y carbón abajo; en oscuro, sutiles sobre negro. **No se animan**: cualquier movimiento detrás de `backdrop-filter` obliga a recalcular el desenfoque en cada cuadro.
- **Accesibilidad:** con `prefers-reduced-transparency: reduce` los tokens de vidrio se vuelven sólidos (`surface` / `line`), sin desenfoque, y las manchas se ocultan. Sin soporte de `backdrop-filter` también se usan superficies sólidas.
- **Encabezado:** fijo (`sticky`) desde 640 px; en móvil se desplaza con la página para no quitar espacio. `scroll-padding-top` evita que tape lo que se enfoca.

### Tipografía

- Sans: `Segoe UI Variable Text`, `Segoe UI`, `system-ui`… (fuentes del sistema: en Windows de oficina se ve nítida y no hay descargas).
- Mono: `Cascadia Mono`, `Consolas`, `ui-monospace`… para claves, números ONU y XML; siempre con cifras tabulares.
- Escala: cuerpo 16 px / 1.55; secundario `text-sm` (14 px); etiquetas de tabla `text-xs` en mayúsculas; título de tarjeta 16–18 px semibold; clave sugerida `text-4xl` mono.

### Espaciado, forma y profundidad

- Escala de Tailwind (4 px). Tarjetas `p-5 sm:p-6`, separación entre bloques `space-y-6`, contenido a `max-w-6xl` con `px-4 sm:px-6`.
- Radios: `rounded-control` (10 px) para botones y campos; `rounded-card` (14 px) para tarjetas y tablas.
- Sombras: `shadow-card` (tarjetas), `shadow-raised` (toasts, elementos flotantes). Bordes de 1 px: `glass-line` en vidrio y `line` en superficies sólidas.

### Movimiento (`ui/motion.ts`)

| Preset | Uso |
|---|---|
| `aparecer` (`oculto` → `visible` → `salida`) | Bloques de resultados |
| `escalonar` | Contenedor de listas que aparecen en cascada (40 ms) |
| `panel` | Cambio de pestaña (ya aplicado en `App.tsx`) |
| `transicionSuave` / `transicionRapida` | 220 / 140 ms, curva `cubic-bezier(.2,.8,.2,1)` |

`<MotionConfig reducedMotion="user">` (en `main.tsx`) y una regla CSS global respetan `prefers-reduced-motion`.

### Tema

`Sistema` (por omisión, sigue `prefers-color-scheme` en vivo), `Claro` u `Oscuro`; se recuerda en `localStorage["ccp-tema"]` (con try/catch). Un script en línea de `index.html` lo aplica antes de pintar; la lógica de React está en `src/app/tema.ts` (mantener ambos iguales, también el color de la barra del navegador `theme-color`: `#f6f7eb` en claro y `#000000` en oscuro).

## Componentes (`src/ui`)

| Componente | Para qué | Notas |
|---|---|---|
| `Button` | Acciones. `variant`: `primary` (una por bloque), `secondary`, `ghost`, `danger`. `size`: `sm` 36 px, `md` 44 px, `lg` 52 px. `icon`, `loading`, `fullWidth`, `wrap` | `loading` desactiva y muestra `Spinner` |
| `Card`, `CardHeader` | Agrupar contenido (vidrio); `tone="primary"` realza el resultado principal; `padding="none"` para tablas; `surface="solid"` para tablas largas | `CardHeader`: `title`, `description`, `actions` |
| `Badge` | Semáforo `ok` / `advertencia` / `error` (+ `info` azul, `neutral`) con ícono | Coincide con `TonoSemaforo` del motor: `<Badge tone={mpInfo(mp).tono}>` |
| `Callout` | Aviso en línea (empate técnico, compatibilidad baja, error de lectura) | `tone="error"` usa `role="alert"` |
| `CopyButton` | Copiar clave o atributos XML con confirmación (ícono ✓ + "Copiado" 1.6 s) | `toastMessage` opcional; respaldo sin `navigator.clipboard` |
| `Dropzone` | Arrastrar, elegir o **pegar** archivos (`onFiles`); también texto pegado (`onText`) | `accept=".xlsx,.csv"`, `pasteScope="document"` para Ctrl+V en toda la página, `compact` cuando ya hay archivo |
| `Table` + `Column<T>` | Tabla responsiva: tabla desde 768 px; tarjetas con etiquetas en móvil | `primary` marca la columna título de la tarjeta; pagina antes con `Pagination` |
| `Pagination` | Anterior · Página X de Y · Siguiente | Desde 0 |
| `EmptyState` | Qué falta y qué hacer | `icon`, `title`, `description`, `action` |
| `ProgressBar` | Avance determinado (0–1) o indeterminado | `role="progressbar"` |
| `TextInput`, `TextArea` | Campos con etiqueta, ayuda y error | `size="lg"` para la búsqueda; `mono` para XML |
| `Tabs`, `TabPanel` | Pestañas WAI-ARIA (flechas, Inicio, Fin) | Activa: `primary-soft` + texto `primary` |
| `SegmentedControl` | Una opción entre pocas (radiogroup): tema, filtros | `iconOnly` conserva el nombre accesible |
| `ToastProvider` / `useToast()` | Avisos breves abajo al centro | `notify({ message, tone })`, máx. 3 |
| `Icon` | Íconos de línea propios (24 px, trazo 1.75) | Decorativos: acompáñalos de texto o `aria-label` |

Patrones de copy: verbos en infinitivo para acciones ("Clasificar", "Validar lista", "Copiar clave"), segunda persona en ayudas ("Arrastra tu archivo…"), números con `toLocaleString('es-MX')`, porcentajes como `95 %`.
