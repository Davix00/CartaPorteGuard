# Sistema de diseño

Herramienta de trabajo para personal de oficina: clara, calmada y legible. Una sola acción principal por bloque, resultados que aparecen sin saltos y estados con texto (nunca solo color).

Todo vive en `apps/web/src/ui/` (componentes) y `apps/web/src/index.css` (tokens). Las pestañas importan desde `../../ui/index.ts`.

## Principios

1. **Lo importante primero.** La clave sugerida, el número de errores o el resumen van arriba y en grande; el detalle, debajo.
2. **Semáforo con palabras.** Verde = ok, ámbar = advertencia, rojo = error; siempre con ícono y texto (`<Badge tone="error">CP155</Badge>`).
3. **Sin sorpresas.** Las animaciones son de 140–220 ms, solo opacidad y desplazamientos cortos; con "reducir movimiento" se quitan los desplazamientos.
4. **Teclado completo.** Todo control es alcanzable con Tab, tiene foco visible (contorno primario de 2 px) y un objetivo táctil de 44 px.
5. **Nada sale del navegador.** Ningún componente carga recursos externos (sin fuentes web ni CDN).

## Tokens

Colores semánticos: cambian solos con el tema (`[data-theme]` en `<html>`). Úsalos como utilidades de Tailwind (`bg-surface`, `text-ink-muted`, `border-line`…). **No uses colores sueltos** (`bg-gray-100`, `#fff`).

| Token | Uso | Claro | Oscuro |
|---|---|---|---|
| `canvas` | Fondo de la página | `#f3f5f7` | `#0e1114` |
| `surface` | Tarjetas, campos | `#ffffff` | `#161a1f` |
| `surface-2` | Rellenos sutiles, hover, encabezado de tabla | `#eceff3` | `#1e2329` |
| `ink` | Texto principal | `#15191e` | `#e8ebef` |
| `ink-muted` | Texto secundario, etiquetas | `#4f5966` | `#a0a9b4` |
| `line` | Divisores y bordes decorativos | `#dde2e8` | `#2a3038` |
| `line-strong` | Bordes de controles (≥ 3:1) | `#7c8794` | `#66707c` |
| `primary` | Acción principal, foco, selección | `#0a6a64` | `#5fc9be` |
| `primary-hover` | Hover del botón primario | `#08554f` | `#82d8cf` |
| `on-primary` | Texto sobre `primary` | `#ffffff` | `#04211e` |
| `primary-soft` | Fondo de selección / info | `#e1f0ee` | `#123330` |
| `ok` / `ok-soft` | Semáforo verde | `#16683a` / `#e3f2e8` | `#6dd39a` / `#132a1d` |
| `warn` / `warn-soft` | Semáforo ámbar | `#875100` / `#fbefd6` | `#f0c05c` / `#2f2511` |
| `error` / `error-soft` | Semáforo rojo | `#b3261e` / `#fbe8e6` | `#ff9389` / `#35191b` |
| `overlay` | Hover de filas | negro 4 % | blanco 4 % |

**Contraste verificado (WCAG 2.1 AA)** en ambos temas: texto `ink`/`ink-muted`/`primary`/semáforo ≥ 4.5:1 sobre `canvas`, `surface`, `surface-2` y su fondo `*-soft` (mínimo medido 5.49:1); `on-primary` sobre `primary` ≥ 6.4:1; `line-strong` ≥ 3.1:1 para bordes de controles.

### Tipografía

- Sans: `Segoe UI Variable Text`, `Segoe UI`, `system-ui`… (fuentes del sistema: en Windows de oficina se ve nítida y no hay descargas).
- Mono: `Cascadia Mono`, `Consolas`, `ui-monospace`… para claves, números ONU y XML; siempre con cifras tabulares.
- Escala: cuerpo 16 px / 1.55; secundario `text-sm` (14 px); etiquetas de tabla `text-xs` en mayúsculas; título de tarjeta 16–18 px semibold; clave sugerida `text-4xl` mono.

### Espaciado, forma y profundidad

- Escala de Tailwind (4 px). Tarjetas `p-5 sm:p-6`, separación entre bloques `space-y-6`, contenido a `max-w-6xl` con `px-4 sm:px-6`.
- Radios: `rounded-control` (10 px) para botones y campos; `rounded-card` (14 px) para tarjetas y tablas.
- Sombras: `shadow-card` (tarjetas), `shadow-raised` (toasts, elementos flotantes). Bordes de 1 px `line` en todas las superficies.

### Movimiento (`ui/motion.ts`)

| Preset | Uso |
|---|---|
| `aparecer` (`oculto` → `visible` → `salida`) | Bloques de resultados |
| `escalonar` | Contenedor de listas que aparecen en cascada (40 ms) |
| `panel` | Cambio de pestaña (ya aplicado en `App.tsx`) |
| `transicionSuave` / `transicionRapida` | 220 / 140 ms, curva `cubic-bezier(.2,.8,.2,1)` |

`<MotionConfig reducedMotion="user">` (en `main.tsx`) y una regla CSS global respetan `prefers-reduced-motion`.

### Tema

`Sistema` (por omisión, sigue `prefers-color-scheme` en vivo), `Claro` u `Oscuro`; se recuerda en `localStorage["ccp-tema"]` (con try/catch). Un script en línea de `index.html` lo aplica antes de pintar; la lógica de React está en `src/app/tema.ts` (mantener ambos iguales).

## Componentes (`src/ui`)

| Componente | Para qué | Notas |
|---|---|---|
| `Button` | Acciones. `variant`: `primary` (una por bloque), `secondary`, `ghost`, `danger`. `size`: `sm` 36 px, `md` 44 px, `lg` 52 px. `icon`, `loading`, `fullWidth`, `wrap` | `loading` desactiva y muestra `Spinner` |
| `Card`, `CardHeader` | Agrupar contenido; `tone="primary"` realza el resultado principal; `padding="none"` para tablas | `CardHeader`: `title`, `description`, `actions` |
| `Badge` | Semáforo `ok` / `advertencia` / `error` (+ `info`, `neutral`) con ícono | Coincide con `TonoSemaforo` del motor: `<Badge tone={mpInfo(mp).tono}>` |
| `Callout` | Aviso en línea (empate técnico, compatibilidad baja, error de lectura) | `tone="error"` usa `role="alert"` |
| `CopyButton` | Copiar clave o atributos XML con confirmación (ícono ✓ + "Copiado" 1.6 s) | `toastMessage` opcional; respaldo sin `navigator.clipboard` |
| `Dropzone` | Arrastrar, elegir o **pegar** archivos (`onFiles`); también texto pegado (`onText`) | `accept=".xlsx,.csv"`, `pasteScope="document"` para Ctrl+V en toda la página, `compact` cuando ya hay archivo |
| `Table` + `Column<T>` | Tabla responsiva: tabla desde 768 px; tarjetas con etiquetas en móvil | `primary` marca la columna título de la tarjeta; pagina antes con `Pagination` |
| `Pagination` | Anterior · Página X de Y · Siguiente | Desde 0 |
| `EmptyState` | Qué falta y qué hacer | `icon`, `title`, `description`, `action` |
| `ProgressBar` | Avance determinado (0–1) o indeterminado | `role="progressbar"` |
| `TextInput`, `TextArea` | Campos con etiqueta, ayuda y error | `size="lg"` para la búsqueda; `mono` para XML |
| `Tabs`, `TabPanel` | Pestañas WAI-ARIA (flechas, Inicio, Fin) | Ya usadas por el shell |
| `SegmentedControl` | Una opción entre pocas (radiogroup): tema, filtros | `iconOnly` conserva el nombre accesible |
| `ToastProvider` / `useToast()` | Avisos breves abajo al centro | `notify({ message, tone })`, máx. 3 |
| `Icon` | Íconos de línea propios (24 px, trazo 1.75) | Decorativos: acompáñalos de texto o `aria-label` |

Patrones de copy: verbos en infinitivo para acciones ("Clasificar", "Validar lista", "Copiar clave"), segunda persona en ayudas ("Arrastra tu archivo…"), números con `toLocaleString('es-MX')`, porcentajes como `95 %`.
