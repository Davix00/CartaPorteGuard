# Confirmaciones ("Mis confirmaciones")

Lo que la persona confirma (descripción → clave) se guarda **solo en su navegador** (IndexedDB) y el motor lo usa al clasificar y al validar listas. No se envían a ningún lado; si la persona quiere, puede compartir una para mejorar la herramienta, después de verla completa (ver [`../aportar/README.md`](../aportar/README.md)).

## Cómo se confirma

- **Uno por uno**: «Confirmar esta clave» en el resultado principal o «Usar esta» en otra clave.
- **Lista completa**: «Usar» en una fila o «Usar la sugerida en N» en bloque. «Deshacer» regresa la confirmación que había antes (o la borra si no había).
- **Importar** un CSV o JSON desde el panel.

## Qué cambia en los resultados

- **Misma descripción** (idéntica sin contar mayúsculas, acentos ni espacios): la clave confirmada va primero con «Confirmada por ti». En la lista, la fila queda en el estado «Confirmada por ti»; si la clave actual es otra, sale como incorrecta con «Confirmaste K para esta descripción: cámbiala». Material peligroso y claves inexistentes siguen teniendo prioridad.
- **Otra descripción que se lee como la misma pieza** (mismas palabras útiles para el motor, p. ej. «AMORTIGUADOR TRASERO PARA CAMION» si confirmaste «AMORTIGUADOR DELANTERO PARA CAMION»): su clave también va primero, pero se presenta como «Parecida a una que confirmaste: «…»», con «Confirmar esta clave» en lugar de «Quitar confirmación». En la lista sigue las reglas normales y solo se explica por qué va primero.
- **Filas iguales y parecidas en Lista completa**: al usar una clave en una fila (o en bloque), se vuelven a clasificar en el momento las demás filas con la misma descripción y las que el motor considera parecidas a ella, sin aplicarles la clave por su cuenta. Las iguales quedan «Confirmada por ti» si ya traen esa clave o piden cambiarla si traen otra; en las parecidas la clave sube (o va primero si se leen igual) y se explica como parecida. Solo esas filas se reclasifican: el criterio es el del motor (`IndiceConfirmaciones` sobre las lecturas que ya trae cada fila, en `lista/afectadas.ts`), así que con miles de filas no se traba. Si eso falla, aparece «Tus confirmaciones cambiaron: volver a validar».
- **Descripción parecida** (misma pieza y al menos la mitad de las palabras en común): la clave sube hasta 20 puntos y lo explica «Por qué esta clave» («Parecida a una que confirmaste: «…»»).
- Una confirmación con una clave que ya no está en el catálogo se ignora y se avisa.
- Sin confirmaciones todo queda igual que antes.

Detalle de la señal y sus pesos: sección «Confirmaciones (señal S)» del README raíz.

## Panel

| Archivo | Qué hace |
|---|---|
| `PanelConfirmaciones.tsx` | Diálogo: texto de privacidad, exportar CSV/JSON, borrar todas (con confirmación), importar y lista |
| `ImportarConfirmaciones.tsx` | Archivo o texto pegado → previo (nuevas, duplicadas, actualizadas, repetidas, inválidas con su fila) → combinar o reemplazar → resumen |
| `ListaConfirmaciones.tsx` | Búsqueda, páginas de 25 (las pide al worker) y borrar una con «Deshacer» |
| `BotonConfirmaciones.tsx`, `panel.ts` | Botón con el total y estado abierto/cerrado del panel (lo montan las pestañas) |
| `Dialogo.tsx` | `<dialog>` nativo modal (foco atrapado, Escape, clic fuera) |
| `formato.ts` | Lectura y escritura de CSV/JSON, sin React (pruebas en `formato.test.ts`) |
| `presentacion.ts` | Regla única de cómo se nombra una confirmación: «Confirmada por ti» solo para la misma descripción (pruebas en `presentacion.test.ts`) |
| `textos.ts` | Textos compartidos y descarga de archivos |

## Formatos

**CSV** (`descripcion,clave`): con o sin encabezado; separador coma, punto y coma o tabulador; comillas dobles al estilo Excel; UTF-8 con o sin BOM (si no es UTF-8 válido se lee como Windows-1252). Las claves se respetan como texto: `="02517170"`, `'25172003` o `25172003.0` se limpian y una clave de 7 dígitos recupera el cero inicial. Si la descripción trae comas sin comillas y solo hay dos columnas, se une.

**JSON** (lo que exporta el panel):

```json
{
  "tipo": "confirmaciones",
  "version": 1,
  "exportado": "2026-01-15T12:00:00.000Z",
  "total": 1,
  "confirmaciones": [{ "descripcion": "AMORTIGUADOR DELANTERO", "clave": "25172011", "fecha": "2026-01-10T09:30:00.000Z" }]
}
```

También acepta un arreglo de `{ descripcion, clave }` o de pares `[descripcion, clave]`. Un archivo con `version` mayor a la que conoce esta página se rechaza con un mensaje claro.

Cada fila se valida contra el catálogo cargado: las claves que no tienen 8 dígitos o que no existen se reportan como inválidas con su número de fila (la fila 1 es el encabezado, si lo hay). Si una descripción se repite en el archivo, cuenta la última.

## Almacenamiento

- Base IndexedDB `ccp-confirmaciones`, almacén `confirmaciones` (llave: descripción sin acentos ni mayúsculas). Lo maneja el worker (`worker/almacen.ts`), así que la interfaz no espera a la base.
- Las escrituras van en orden; las otras pestañas abiertas se enteran por `BroadcastChannel` y recargan.
- Si IndexedDB no está disponible, las confirmaciones viven solo mientras la página siga abierta y el panel lo avisa.
