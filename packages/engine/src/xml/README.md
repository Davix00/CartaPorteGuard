# Validación de XML Carta Porte 3.1

Lógica pura (sin DOM ni dependencias) para revisar un CFDI con complemento
Carta Porte 3.1 **antes de timbrarlo**. Corre igual en el navegador y en Node.

```ts
import { leerCartaPorte, validarCartaPorte } from '@ccp/engine';

const lectura = leerCartaPorte(textoXml);          // árbol → DocumentoCartaPorte
if (lectura.ok) {
  const v = validarCartaPorte(lectura.documento, catalogos, clasificaciones);
  v.hallazgos; // { regla, severidad, seccion, donde, titulo, correccion, codigoSat? }[]
  v.resumen;   // conteos y estado ('ok' | 'advertencia' | 'error')
}
```

`validarTextoXml(texto, motor, catalogos)` hace todo el ciclo con un `Engine`
síncrono (útil en pruebas y en Node).

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `parser.ts` | Usa `DOMParser` si existe; si no, un parser XML estricto propio (espacios de nombres, entidades, CDATA, rechaza DOCTYPE con subconjunto interno). |
| `leer.ts` | Convierte el árbol en `DocumentoCartaPorte`. Ubica el complemento por espacio de nombres. |
| `reglas-mercancias.ts` | Totales y reglas por mercancía. |
| `comparar-claves.ts` | Relación entre la clave del XML y la sugerida (general, específica, sinónima, distinta). |
| `reglas-autotransporte.ts` | Permiso, vehículo, remolques, seguros y operador. |
| `datos-vehiculo.ts` | Grúas, permisos y peso creíble por configuración. Lo usa también la pestaña Vehículo. |
| `validar.ts` | Orquesta reglas, ordena hallazgos y calcula el resumen. |
| `__fixtures__/` | XML sintéticos (RFC de prueba `EKU9003173C9`); uno por regla principal. |

Las pruebas viven en `apps/web/src/features/xml/*.test.ts` porque la
configuración de Vitest del motor sólo incluye `test/**`.

## Severidad

- **Error**: el PAC lo rechazaría (código `CPxxx` de la Matriz de errores) o
  viola el XSD de Carta Porte 3.1.
- **Advertencia**: no lo rechaza el SAT, pero casi seguro es un error de captura.
  Cuando una regla no está respaldada por la guía oficial se queda aquí.
- **Nota**: información útil, sin acción obligatoria.

## Reglas y fuente

Fuentes: `CartaPorte31.xsd`, `Matriz_Errores_CCP_V31.xls` e
*Instructivo de llenado Autotransporte 3.1* del SAT.

### Documento

| Regla | Sev. | Fuente |
| --- | --- | --- |
| `version-carta-porte` (≠ 3.1) | Adv. | — |
| `sin-mercancias`, `sin-transporte` | Error | CP148 |
| `no-es-autotransporte` | Nota | — |

### Mercancías

| Regla | Sev. | Fuente |
| --- | --- | --- |
| `num-total-falta`, `num-total` | Error | CP154 |
| `peso-total-falta`, `peso-total` (tolerancia 0.001 kg; se omite si sólo es marítimo) | Error | CP149 |
| `clave-falta`, `clave-no-existe` | Error | XSD / c_ClaveProdServCP |
| `mp-sobra`, `mp-falta`, `mp-obligatorio`, `mp-valor` (columna `mp` 0 / 0,1 / 1) | Error | CP155 |
| `cve-falta`, `cve-sobra`, `cve-no-existe` | Error | CP156 |
| `embalaje-falta`, `embalaje-sobra`, `embalaje-no-existe` | Error | CP157 |
| `onu-explosivo` (clase 1.x en artículo no explosivo) | Error | Sistema original |
| `onu-sobra-probable`, `onu-info` | Adv. / Nota | Sistema original |
| `peso-falta`, `peso-cero`, `peso-decimales` (> 3) | Error | XSD (`minInclusive 0.001`) |
| `peso-relleno` (= 1 kg) | Adv. | Sistema original |
| `mala-clasificacion` (sugerida ≥ 75 % y ≥ 8 `puntos` del motor sobre la actual, y las dos claves son cosas distintas; ver abajo) | Adv. | Sistema original |
| `clave-mas-especifica` (la actual es la general de la clase, `XXXXXX00`, y la sugerida una hija) | Nota | — |
| `producto-sin-clave` (producto conocido sin clave propia en el SAT, como AdBlue: dice qué es, las claves aproximadas y por qué) | Nota | `data/productos-conocidos.ts` |
| `descripcion-general` (el texto no alcanza para saber qué es: dice qué se entendió y cómo escribirla) | Nota | — |
| `misma-pieza` (misma pieza con claves que se contradicen) | Adv. | Sistema original |

#### Cuándo una clave distinta no es una clave equivocada

`comparar-claves.ts` compara la clave del XML con la sugerida. No hay aviso si:

- la sugerida es la general de la clase de la actual (25171707 → 25171700), o esa
  general queda a menos de 8 puntos de la sugerida;
- la actual es la del sistema del vehículo y el texto nombra ese sistema antes que
  otro («Manguera para cámara de freno» con 25171700);
- el SAT describe lo mismo con las dos (winche y cabrestante; `data/equivalentes.ts`);
- el texto trae completo el nombre de la clave actual y es la pieza que se leyó. No
  basta si el texto es de un vehículo y la clave es de algo que los vehículos no
  llevan: «radiador para tractocamión» no es el 40101801 de calefacción, ni un
  «tambor de freno» un instrumento. Tornillería, baleros, mangueras, válvulas y
  eléctrico sí valen igual para un camión que para otra máquina.

La decisión completa (umbrales, clave confirmada, qué cuenta como duda) está en
`juzgarClave`. **Es la única regla**: la usan estas reglas y «Lista completa»
(`apps/web/src/features/lista/revisar.ts`), también en su descarga a Excel.
`igual-que-xml.test.ts` pasa todo el banco de avisos por las dos. Una clave que la
persona confirmó para la misma descripción manda: si el XML trae otra, se avisa.

Tampoco hay `mala-clasificacion` ni `clave-mas-especifica` si la clave sugerida es solo la
más cercana (`aproximada`) o si la descripción es demasiado general (`general`): no hay
con qué decir que la actual está mal.

`misma-pieza` usa la misma comparación: una pieza con la clave general y otra con
la específica no se contradicen.

### Vehículo y remolques

| Regla | Sev. | Fuente |
| --- | --- | --- |
| `perm-falta`, `num-perm-falta` | Error | XSD (obligatorios) |
| `perm-no-existe` | Error | c_TipoPermiso |
| `perm-no-autotransporte` | Adv. | c_TipoPermiso (descripción); por confirmar |
| `perm-sin-peligrosos` (TPAF01, 02, 08 o 10 con `MaterialPeligroso="Sí"`) | Adv. | [1] art. 5; [2] arts. 9, 10 y 41; exención en [3] 1.2 |
| `perm-grua-sin-grua` (TPAF12 o TPAF13 con una configuración que no es de grúa) | Adv. | [4] PermSCT; [5] sección Autotransporte, pregunta 14 |
| `grua-sin-perm-grua` (grúa con TPAF01, 03, 04, 08, 09, 10, 14 o 20) | Adv. | [2] arts. 6 y 11; [5] sección Autotransporte, pregunta 14 |
| `ident-falta`, `config-falta`, `config-no-existe` | Error | XSD / c_ConfigAutotransporte |
| `pbv-falta`, `pbv-cero`, `pbv-decimales` (> 2) | Error | XSD (toneladas, `minInclusive 0.01`) |
| `pbv-en-kg` (> 80 t) | Adv. | Heurística |
| `pbv-menor-que-carga` (carga kg > PBV × 1000) | Adv. | Instructivo: PBV = vehículo + carga |
| `pbv-mayor-que-maximo` (PBV > máximo de la configuración) | Adv. | [6] tabla B-2, 6.1.2.2 y 6.5.2.2.1.2 |
| `pbv-menor-que-vacio` (PBV < mínimo de la configuración + carga) | Adv. | [4] y [6] 4.22 (PBV = vehículo + carga); mínimo propio a partir de [7] |
| `placa-falta`, `placa-formato` (sin guiones ni espacios, 5–7) | Error | XSD `[^(?!.*\s)-]{5,7}` |
| `anio-falta`, `anio-formato` | Error | XSD `(19\|20)\d{2}` |
| `anio-futuro` (> año del CFDI + 1), `anio-antiguo` (< 1960) | Adv. | Heurística |
| `remolques-falta`, `remolques-sobra` | Error | CP184 |
| `remolques-cantidad` | Adv. | Deducida del catálogo (ver abajo) |
| `remolques-maximo` (> 2) | Error | XSD `maxOccurs=2` |
| `subtipo-falta`, `subtipo-no-existe` | Error | c_SubTipoRem |
| `placa-remolque-falta`, `placa-remolque-formato` | Error | XSD |
| `seguros-falta`, `resp-civil-falta`, `seguro-formato` | Error | XSD (longitudes 3–50 / 3–30) |
| `med-ambiente-falta`, `med-ambiente-sobra` | Error | CP182 |
| `poliza-med-ambiente-falta` | Error | CP183 |
| `seguro-carga-incompleto` | Adv. | Instructivo (opcional) |
| `operador-falta` | Error | CP193 / CP194 |
| `licencia-falta` | Error | CP196 |

### Remolques esperados por configuración

`remolquesDeConfiguracion(clave)` cuenta los pares `S<n>` (semirremolque) y
`R<n>` (remolque) de la clave de `c_ConfigAutotransporte`:

| Clave | Esperados |
| --- | --- |
| `C2`, `C3` | 0 |
| `C2R2`, `T3S2`, `T3S3` | 1 |
| `T3S2R4`, `T3S2S2`, `T3S1R2` | 2 |
| `VL`, `OTROEVGP`, `OTROSG`, grúas (`GPLUT*`, `GPLAT*`) | sin conteo (`null`) |

Se verificó contra todo el catálogo: toda clave que sigue el patrón y tiene
`remolque = '1'` da 1 o 2, y toda la que tiene `remolque = '0'` da 0.

- CP184 (error) usa sólo la columna `remolque`: `'1'` exige el nodo
  `Remolques`, `'0'` lo prohíbe y `'0,1'` (VL, OTROEVGP) admite ambos.
- La cantidad (`remolques-cantidad`) es advertencia porque la guía no la fija
  de forma explícita.

### Permiso según el vehículo y la carga

La matriz de errores no compara `PermSCT` con nada, así que todo es advertencia. El instructivo solo
pide que el permiso corresponda con el vehículo que se usa.

- Sale un solo aviso de permiso: el de la grúa gana al de material peligroso.
- La NOM-011-1-SCT-2-2022 exime del permiso a ciertas cantidades. Si el seguro ambiental o la
  descripción citan esa norma, como pide el instructivo (apéndices, nota 7), no se avisa.
- No se revisa, por falta de fuente: TPAF19 en un full, y cuál de TPAF12 o TPAF13 lleva una grúa.
  Tampoco se avisa por un permiso de peligrosos sin carga peligrosa.
- El XML no trae marca ni modelo: ningún aviso dice cuál es el vehículo real.

### Peso bruto creíble por configuración

Toneladas. De los avisos de peso sale solo uno, en este orden: `pbv-en-kg`, `pbv-menor-que-carga`,
`pbv-mayor-que-maximo`, `pbv-menor-que-vacio`.

| Clave | Mín. | Máx. | Clave | Mín. | Máx. |
| --- | --- | --- | --- | --- | --- |
| `C2` | 2 | 19 | `T2S1R2` | 5 | 52 |
| `C3` | 3 | 31 | `T2S1R3` | 5 | 60 |
| `C2R2` | 2 | 37.5 | `T2S2R2` | 6 | 60 |
| `C2R3` | 2 | 44.5 | `T3S1R2` | 5 | 60.5 |
| `C3R2` | 3 | 44.5 | `T3S1R3` | 5 | 67.5 |
| `C3R3` | 3 | 51.5 | `T3S2R2` | 8 | 67.5 |
| `T2S1` | 5 | 30 | `T3S2R3` | 8 | 71 |
| `T2S2` | 6 | 38 | `T3S2R4` | 12 | 75.5 |
| `T2S3` | 6 | 45.5 | `T2S2S2` | 6 | 57 |
| `T3S1` | 5 | 38.5 | `T3S2S2` | 8 | 65.5 |
| `T3S2` | 8 | 46.5 | `T3S3S2` | 9 | 68 |
| `T3S3` | 9 | 54 | | | |

- **Máximo**: columna ET y A de la tabla B-2 [6], la más alta. Los fulls suman 1.5 t por eje motriz y
  1 t por eje de carga (6.1.2.2). `C3` usa las 31 t de una revolvedora (6.5.2.2.1.2); los demás
  C3 llegan a 27.5 t, así que entre 27.5 y 31 no se avisa.
- **Mínimo**: criterio propio, no un límite legal. Es la mitad del peso promedio en vacío que midió el
  IMT [7], sin decimales. Las configuraciones con pocas mediciones toman el de una más chica.
- **Sin rango**: `VL` (la NOM-012 define el camión desde seis llantas), grúas (la NOM-012 las excluye y la
  NOM-053-SCT-2-2023 habla del peso de diseño, no del peso al circular) y `OTROEVGP`.
- **Sin máximo**: permisos TPAF05, 06, 11 y 15, por la NOM-040-SCT-2 de objetos de gran peso.

### Enlaces

Consultados el 26 de diciembre de 2026.

1. [Reglamento para el Transporte Terrestre de Materiales y Residuos Peligrosos](https://www.ordenjuridico.gob.mx/Documentos/Federal/html/wo88960.html)
2. [Reglamento de Autotransporte Federal y Servicios Auxiliares](https://www.ordenjuridico.gob.mx/Documentos/Federal/html/wo88294.html)
3. [NOM-011-1-SCT-2-2022](https://platiica.economia.gob.mx/wp-content/uploads/sites/2/PDF_Normas_Publicas/011-1sct22022.pdf)
4. [Instructivo de llenado, autotransporte 3.1 (SAT)](http://omawww.sat.gob.mx/tramitesyservicios/paginas/documentos/Instructivo_ComplementoCartaPorte_Autotransporte_31.pdf)
5. [Preguntas frecuentes de autotransporte (SAT)](https://www.sat.gob.mx/minisitio/CartaPorte/documentos/PreguntasFrecuentes_Autotransporte.pdf)
6. [NOM-012-SCT-2-2017 (DOF, 26 de diciembre de 2017)](https://www.dof.gob.mx/nota_detalle.php?codigo=5508944&fecha=26/12/2017)
7. [Instituto Mexicano del Transporte, Documento Técnico 71, tablas 2.9 y 3.7](https://imt.mx/archivos/Publicaciones/DocumentoTecnico/dt71.pdf)

[Matriz de errores 3.1 (SAT)](http://omawww.sat.gob.mx/tramitesyservicios/Paginas/documentos/Matriz_Errores_CCP_V31.xls)
