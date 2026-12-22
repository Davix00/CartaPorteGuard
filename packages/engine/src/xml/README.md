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
| `reglas-autotransporte.ts` | Permiso, vehículo, remolques, seguros y operador. |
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
| `mala-clasificacion` (sugerida ≥ 75 % y ≥ 8 `puntos` del motor sobre la actual) | Adv. | Sistema original |
| `misma-pieza` (misma pieza con claves distintas) | Adv. | Sistema original |

### Vehículo y remolques

| Regla | Sev. | Fuente |
| --- | --- | --- |
| `perm-falta`, `num-perm-falta` | Error | XSD (obligatorios) |
| `perm-no-existe` | Error | c_TipoPermiso |
| `perm-no-autotransporte` | Adv. | c_TipoPermiso (descripción); por confirmar |
| `ident-falta`, `config-falta`, `config-no-existe` | Error | XSD / c_ConfigAutotransporte |
| `pbv-falta`, `pbv-cero`, `pbv-decimales` (> 2) | Error | XSD (toneladas, `minInclusive 0.01`) |
| `pbv-en-kg` (> 80 t) | Adv. | Heurística |
| `pbv-menor-que-carga` (carga kg > PBV × 1000) | Adv. | Instructivo: PBV = vehículo + carga |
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
