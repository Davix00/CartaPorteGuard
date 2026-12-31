# Ayudar a mejorar

Cuando la herramienta no supo dar la clave y la persona la encontró por su cuenta, puede compartirla. Junto con los [reportes de error](../reportar/README.md), es lo único que sale del navegador, y solo cuando la persona pulsa «Enviar».

**El motor no aprende solo.** Un aporte es un correo: no cambia ningún resultado, ni de quien lo envía ni de nadie. Entra a la herramienta cuando una persona lo revisa, lo agrega al código con su prueba y se publica.

## Cuándo se ofrece

En «Uno por uno», al confirmar o elegir una clave, si la herramienta no estaba segura (`ofertaDe` en `aporte.ts`):

| Motivo | Cuándo |
|---|---|
| no reconocido | No conoce el producto o no hubo coincidencias |
| muy general | La descripción no alcanzaba para dar una clave |
| aproximada | El SAT no tiene clave propia y se sugirió la más cercana |
| dudosa | La clave sugerida tenía confianza baja |

Es un bloque debajo de «Confirmar esta clave», no una ventana. En un resultado claro no aparece. Donde no hay ninguna clave que confirmar («demasiado general» y «sin coincidencias») hay un botón discreto, «Ya sé cuál es la clave: compartirla», que abre lo mismo con la clave por llenar.

Con «No, gracias», o después de enviarla, no se vuelve a ofrecer para esa descripción. `decididas.ts` lo recuerda en `localStorage["ccp-aportes"]` con una huella, sin la descripción; si el navegador no deja guardar, vale para esa visita.

## Qué se envía

La descripción y la clave, que se pueden editar, y lo que agrega la herramienta. El texto completo está a la vista y es exactamente el que sale:

```
Aporte de clave: formato 1
Descripción: ZORBITRAN DE PRUEBA
Clave elegida: 40151500
Clave que sugería: ninguna
Motivo: no reconocido
Versión del motor: 0.1.0 (abc1234)
Versión de los catálogos: c_ClaveProdServCP v1.0 rev. 0 (17/06/2024), datos …
```

Siempre las mismas siete líneas, en ese orden. Nada de la lista, el XML ni otras confirmaciones. El asunto es `[CartaPorteGuard] Aporte: <clave> · <descripción>`; para separarlos, filtra por `[CartaPorteGuard] Aporte:`.

| Se exige | En pantalla (`validar`) | En el servidor (`api/reportar.ts`) |
|---|---|---|
| Descripción con palabras, de 3 a 300 caracteres, en un renglón | Sí | Sí |
| Clave de 8 dígitos | Sí | Sí |
| La clave existe en el catálogo | Sí, y muestra su descripción | No: el catálogo no está en la función. Lo comprueba `npm run aportes` |
| Las siete líneas, sin nada más | Las arma `componer` | Sí |

`personales.ts` señala lo que parezca un dato personal en la descripción. Usa la misma `Entrega`, la misma función y los mismos frenos que los reportes: el límite de cinco por hora y el cupo de correos son de los dos juntos. Si no sale, lo escrito se queda y se puede copiar.

Si cambias una línea del texto, cambia también `APORTE` en `api/reportar.ts` y `packages/engine/scripts/aportes.ts`, y sube el número de formato. Las pruebas avisan si dejan de coincidir.

## De un aporte a la herramienta

1. **Juntar.** Copia el texto de los correos, uno tras otro, en un archivo **fuera del repo**, que es público. No importa si quedan encabezados, citas (`>`) o firmas.
2. **Quitar repetidos y comprobar las claves.**

   ```bash
   npm run aportes -- ruta/al/archivo.txt
   ```

   Junta los que son la misma descripción y los separa: claves que no existen, la misma descripción con claves distintas, por revisar y los que el motor ya resuelve. De cada uno dice qué responde hoy. Solo imprime; no guarda nada.
3. **Decidir.** Que alguien la haya elegido no la hace correcta. Compara la clave con su descripción y sus vecinas en el catálogo. Descarta lo que traiga marcas, clientes o números de parte: solo interesa el nombre común del producto.
4. **Agregarla a la tabla que toca**, con el nombre genérico: `packages/engine/src/data/mercancias.ts` para nombres comunes, `productos-conocidos.ts` para lo que necesita explicación o no tiene clave propia y `diccionario.ts` para refacciones (después, `npm run data`).
5. **Agregar su prueba**, con una descripción inventada y nunca la del correo, y correr `npm run test`, `npm run banco`, `npm run banco:empaques` y `npm run banco:avisos`. Ningún banco debe bajar.
6. **Publicar.** Hasta entonces nada cambia para nadie.

## Archivos

| Archivo | Qué hace |
|---|---|
| `aporte.ts` | Cuándo se ofrece, qué se exige y el texto que se arma |
| `sesion.ts`, `panel.ts` | Estado fuera de React; busca la clave, valida y envía |
| `decididas.ts` | A qué descripciones ya no se invita |
| `Invitacion.tsx` | La invitación y el botón «Ya sé cuál es la clave» |
| `DialogoAportar.tsx` | Los dos campos, el texto que saldrá y el resultado del envío |
