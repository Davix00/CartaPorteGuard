# Pestaña «Vehículo»

La persona escribe su vehículo («np 300 con caja», «t 680 portacontenedor») o elige un dibujo, contesta lo que falta y recibe los datos del nodo `Autotransporte` de Carta Porte 3.1, cada uno con su motivo. Se descarga al abrirla (`lazy` en `App.tsx`).

| Archivo | Qué hace |
| --- | --- |
| `reglas/modelos.ts` | Modelos comunes en México, sus ruedas de atrás, fuente y fecha de consulta |
| `reglas/leer.ts` | Texto libre → lo que se sabe, con su origen (texto o ficha) |
| `reglas/preguntas.ts` | Qué falta preguntar y en qué orden |
| `reglas/configurar.ts` | Clave, remolques, permiso y errores comunes |
| `reglas/campos.ts` | Revisa y compara placas, permiso, año, peso y seguro |
| `reglas/remolques.ts` | Tipos de c_SubTipoRem y cómo se dibujan |
| `sesion.ts` | Estado en memoria mientras la página está abierta |
| `geometria.ts`, `DibujoVehiculo.tsx` | Dibujo armado desde la clave |
| `VehiculoTab.tsx`, `Entrada.tsx`, `Preguntas.tsx`, `Resultado.tsx`, `Datos.tsx` | Pantalla |

`reglas/` no usa React. Reutiliza `remolquesDeConfiguracion`, `problemaPlaca` y `PBV_MAXIMO_T` del validador de XML, y `reglas.test.ts` pasa por ese validador un XML con cada resultado posible.

## Reglas que no se rompen

- **Nada se adivina.** Flete, carga útil y permiso siempre se preguntan. Sin una clave única no se muestra ninguna; si el catálogo no trae la combinación, se dice.
- **Un modelo solo salta la pregunta de las ruedas** si `confirmado` es `true` y tiene una sola versión. Los tractocamiones siempre preguntan ejes.
- **Placa, permiso, año y seguro no se guardan** en el navegador, no van en la dirección ni se envían.
- **TPAF19** en un full solo se menciona como duda.

## Agregar un modelo

Agrega una entrada a `MODELOS`. Usa `si(...)` solo con una ficha o catálogo que diga o muestre las ruedas de atrás, y escribe en `dice` qué se ve ahí. Si no, usa `pregunta(...)`. Al revisar todas las fuentes, actualiza `CONSULTA`.

## Fuentes

Catálogos c_ConfigAutotransporte, c_TipoPermiso y c_SubTipoRem; Instructivo de autotransporte 3.1; preguntas frecuentes 19, 21 y 58; LCPAF art. 40; NOM-012-SCT-2-2017 (4.26). Que la caja propia no es un remolque es una conclusión de esa NOM: el SAT no lo dice así.
