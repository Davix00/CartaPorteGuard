# Reportar un error

Junto con los [aportes de claves](../aportar/README.md), es lo único de la herramienta que sale del navegador, y solo cuando la persona pulsa «Enviar». Hay dos entradas al mismo formulario: la sección **Reportar** (`#reportar`, en el menú y en el pie de todas las páginas) y un diálogo que se abre **junto a un resultado**, ya lleno.

| Desde | Con qué se abre |
|---|---|
| Artículos, uno por uno: sin resultado, confianza baja o «¿No es la correcta?» | La descripción y la clave sugerida; si eligió otra, también esa como la esperada |
| Lista completa: sin coincidencias o clave dudosa | La descripción de esa fila y la primera sugerida |
| Lista completa: la clave no existe en el catálogo | `c_ClaveProdServCP` y esa clave |
| XML: «Posible clave equivocada» o un valor que no está en su catálogo (`xml/reportable.ts`) | La descripción y la clave sugerida, o el catálogo y el valor |

Nunca se agregan el resto de la lista, el XML, RFC, nombres, placas ni direcciones. Lo único que pone la herramienta son las dos líneas de versión, a la vista.

## Pasos

1. **Datos**, según el tipo (`reporte.ts`).
2. **Revisar**: el texto completo, editable. Lo que se ve es lo que se envía. `personales.ts` señala lo que parece RFC, CURP, correo, placa o teléfono; los nombres y las direcciones no se pueden detectar, y se dice.
3. **Enviado**. Si no sale (fallo, límite, cupo o sin configurar), el texto se queda y se puede copiar.

El estado vive en `sesion.ts`, fuera de React, y nada se guarda en disco.

## Cómo se envía

`Entrega` (`entrega.ts`) es la única puerta. Publicada, la app llama a `POST /api/reportar` (`apps/web/api/reportar.ts`, función de Vercel), que manda un correo con [Resend](https://resend.com/docs/api-reference/emails/send-email). En `npm run dev` la entrega es simulada; `?entrega=fallo`, `limite`, `cupo` o `no-disponible` muestran esos estados.

El correo lleva dos versiones de lo mismo: `text`, el texto exacto que la persona revisó, y `html`, ese texto con el logo, «CartaPorteGuard» y «Aporte» o «Reporte» arriba. Lo que escribió la persona se escapa: nunca entra como etiqueta, enlace ni imagen (Gmail puede volver enlace, por su cuenta, una dirección web escrita). Lo único que carga de fuera es `apple-touch-icon.png` del propio sitio; con las imágenes bloqueadas se lee igual. Cada dato va en su renglón, sin tablas, para que al copiar el correo y pegarlo como texto lo lea `npm run aportes`.

### Ponerlo en marcha

En Vercel, proyecto → Settings → Environment Variables, para Production:

| Variable | Qué es |
|---|---|
| `RESEND_API_KEY` | Clave de Resend con permiso «Sending access». Márcala como secreta |
| `REPORT_EMAIL_TO` | A dónde llegan los reportes |
| `REPORT_EMAIL_FROM` | Opcional. Por omisión `CartaPorteGuard <onboarding@resend.dev>`, que solo puede escribir a la dirección de la cuenta de Resend. Para otro destino, verifica un dominio y pon aquí un remitente suyo |

Después hay que volver a publicar: las variables no cambian lo ya publicado. Sin las dos primeras, la función responde 503 y el formulario dice que los reportes no están disponibles; lo demás funciona igual. Ninguna lleva el prefijo `VITE_`, que las metería en el JavaScript público.

Para separar los correos, filtra por el asunto `[CartaPorteGuard]`; los aportes de claves llegan con `[CartaPorteGuard] Aporte:`.

### Qué frena y qué no

- Solo acepta JSON del mismo sitio, de hasta 16 KB y 3,000 caracteres, con el campo oculto vacío y al menos 3 segundos desde que se abrió el formulario. Eso detiene robots simples: quien escriba uno para este sitio puede cumplirlo todo.
- Cinco envíos por hora (reportes y aportes juntos) y por dirección IP, **en la memoria de cada instancia**. Vercel puede tener varias a la vez, las apaga cuando no hay tráfico y cada región cuenta aparte: el límite se puede exceder o reiniciar, y no detiene a quien cambie de dirección.
- El tope real es el cupo gratuito de Resend: 100 correos al día (se renueva a medianoche UTC) y 3,000 al mes. Un abuso puede agotarlo; entonces el formulario lo dice y deja copiar el texto.
- Si hace falta más, una regla de [límite de peticiones del Firewall de Vercel](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) para `/api/reportar` cuenta fuera de la función.

La función no guarda reportes ni direcciones IP, no pone la IP en el correo y en el registro solo anota el código de error de Resend.

## Catálogos que se pueden reportar

Los que la herramienta consulta (`catalogos.ts`): `c_ClaveProdServCP`, `c_MaterialPeligroso`, `c_TipoEmbalaje`, `c_ConfigAutotransporte`, `c_SubTipoRem` y `c_TipoPermiso`. Todos salen del mismo Excel del SAT.

Para saber si cambiaron: descarga `CatalogosCartaPorte31.xls` del SAT y córrelo con `npm run data -- ruta/al.xls carpeta-temporal`. Si la versión que imprime es la del pie de página, no hay cambios. En el Excel, la fila 3 de cada hoja trae versión, revisión y fecha; `meta.json` solo guarda las de `c_ClaveProdServCP`.
