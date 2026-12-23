# Pestaña «Vehículo» (maqueta, fase 1)

Del vehículo que la persona escribe o elige a los datos del nodo `Autotransporte` de Carta Porte 3.1.
**No está conectada al sitio**: `App.tsx` no la importa y `npm run build` no incluye su página.

Para verla: `npm run dev` y abrir `/maqueta-vehiculo.html` (`?ejemplo=camioneta`, `tracto` o `preguntas`).
Solo conoce tres ejemplos y cinco dibujos; placas, permisos, pólizas y pesos son inventados.

| Archivo | Qué es | En la fase 2 |
|---|---|---|
| `geometria.ts`, `DibujoVehiculo.tsx` | Dibujo a partir de la clave; una prueba compara ejes y llantas con el catálogo | Se queda |
| `Entrada.tsx`, `Preguntas.tsx`, `Resultado.tsx`, `VehiculoTab.tsx` | Pantallas | Se quedan; los datos inventados pasan a ser campos |
| `maqueta.ts`, `datos-inventados.ts` | Datos fijos y reglas mínimas | Se sustituyen |
| `PaginaMaqueta.tsx`, `maqueta-main.tsx`, `apps/web/maqueta-vehiculo.html` | Página suelta para revisar | Se borran |

## Plan de la fase 2

1. **Reglas y lectura del texto, sin React**, en `packages/engine/src/vehiculo/`: `modelos.ts` (datos), `leer.ts` (texto → lo que se sabe y lo que falta), `preguntas.ts` (qué preguntar) y `configurar.ts` (respuestas → datos del nodo, cada uno con su motivo y su fuente). Reutiliza `remolquesDeConfiguracion`, `problemaPlaca` y `PBV_MAXIMO_T` del validador, para que las dos pestañas nunca se contradigan.
2. **Lista de modelos**: se captura a mano desde las fichas técnicas públicas de cada fabricante, empezando por unos 40 modelos comunes en México. Cada modelo guarda las versiones que existen (ejes, rueda trasera sencilla o doble), la URL de la ficha y la fecha de consulta. Si hay más de una versión, se pregunta. Un modelo desconocido lleva a los dibujos, nunca a una clave supuesta. Las palabras genéricas (rabón, torton, tráiler, full) van en una lista aparte.
3. **Pantalla**: campos propios para placa, año, permiso y seguro, revisados al escribir y sin guardarse; las 31 opciones de `c_SubTipoRem`; camino con remolque aparte (VL con uno, C2R2, C2R3, C3R2, C3R3); los demás fulls (T3S2S2, T2S1R2…); grúas y carga especializada; aviso si llevas material peligroso (TPAF03 o TPAF07 y seguro ambiental).
4. **Conexión**: `pestanas.ts`, `App.tsx`, el script de pestañas de `index.html` y `ui/Tabs.tsx` (ícono arriba del texto en celular).

**Cómo se probaría**
- Tabla de textos reales → clave esperada o pregunta esperada, incluidos los ambiguos y los mal escritos.
- Todas las combinaciones de respuestas: cada resultado se convierte en un XML y pasa por el validador de «Validar XML» sin errores de autotransporte.
- Límites: 3.99, 4 y 8 t; persona física y moral; peso capturado en kilos.
- Cada modelo tiene fuente y todas sus claves existen en el catálogo.
- Teclado, lector de pantalla y capturas a 320, 390 y 1440 px, en claro y oscuro.
