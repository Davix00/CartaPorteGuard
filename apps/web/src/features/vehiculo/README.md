# Sección «Vehículos»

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

`reglas/` no usa React. Reutiliza `esGrua`, `esPermisoGrua`, `remolquesDeConfiguracion`, `problemaPlaca` y `PBV_MAXIMO_T` del validador de XML, y `reglas.test.ts` pasa por ese validador un XML con cada resultado posible.

## Reglas que no se rompen

- **Nada se adivina.** Flete, carga útil y permiso siempre se preguntan. Sin una clave única no se muestra ninguna; si el catálogo no trae la combinación, se dice.
- **El texto manda sobre la duda del modelo** («M2 torton» es torton), pero si contradice una ficha confirmada («NP300 torton») no se toma ninguno: `lectura.conflicto` lo explica y se pregunta.
- **Una serie no es un modelo** («Hino 500», «ELF»): va con `serie(...)`, cede ante un modelo concreto y pregunta las ruedas.
- **Las grúas** tienen claves sin ejes (GPLUT, GPLAT, OTROSG) y solo se llega a ellas por el texto. El tipo A a D está en la placa de especificaciones (NOM-053-SCT-2-2023); el permiso sale de lo que dice el propio permiso. La grúa industrial no tiene clave y así se dice.
- **Un auto** usa VL, pero se le llama «Auto» y no se le habla de caja (`esAuto`).
- **Un modelo solo salta la pregunta de las ruedas** si `confirmado` es `true` y tiene una sola versión. Los tractocamiones siempre preguntan ejes.
- **Placa, permiso, año y seguro no se guardan** en el navegador, no van en la dirección ni se envían.
- **TPAF19** en un full solo se menciona como duda.

## Agregar un modelo

Agrega una entrada a `MODELOS`. Usa `si(...)` solo con una ficha o catálogo que diga o muestre las ruedas de atrás, y escribe en `dice` qué se ve ahí. Si no, usa `pregunta(...)`. Para un auto con fotos en My Car México basta `auto(...)`. Al revisar todas las fuentes, actualiza `CONSULTA`.

## Fuentes

Catálogos c_ConfigAutotransporte, c_TipoPermiso y c_SubTipoRem; Instructivo de autotransporte 3.1; preguntas frecuentes 19, 21 y 58; LCPAF art. 40; [RMF 2027](https://www.dof.gob.mx/nota_detalle.php?codigo=5809324&fecha=29/12/2026) (reglas 2.7.7.2.1 y 2.7.7.2.8, sin cambios de fondo frente a 2026); NOM-012-SCT-2-2017 (4.26); NOM-053-SCT-2-2023 (tablas 1 y 2, 6.1.4.2). Que la caja propia no es un remolque es una conclusión de esa NOM: el SAT no lo dice así.
