/**
 * Reglas del nodo Autotransporte (IdentificacionVehicular, Seguros, Remolques)
 * y de la figura del operador.
 *
 * Fuentes: XSD CartaPorte31.xsd, Matriz de errores CCP 3.1 (CP182, CP183,
 * CP184, CP193, CP194, CP196) e Instructivo de llenado de autotransporte 3.1 del SAT.
 * Permiso y peso según el vehículo: Reglamento de Autotransporte Federal, NOM-011-1-SCT-2-2022
 * y NOM-012-SCT-2-2017; los datos están en datos-vehiculo.ts.
 * Lo que no rechaza el SAT es advertencia, nunca error (ver README de xml).
 */
import { esGrua, esPermisoGrua, PERMISO_CON_PELIGROSOS, PERMISOS_AJENOS_A_GRUA, PERMISOS_SIN_TOPE_NOM012, RANGO_PBV } from './datos-vehiculo.ts';
import type { CatalogosXml, DocumentoCartaPorte, Hallazgo } from './tipos.ts';
import { decimales, numero, redondear3, vacio } from './util.ts';

/** Peso bruto vehicular máximo creíble en toneladas (regla del original: más de 80 casi siempre es kg). */
export const PBV_MAXIMO_T = 80;

/** Año de modelo más antiguo que se acepta sin advertencia. */
export const ANIO_MINIMO_PLAUSIBLE = 1960;

/**
 * Número de remolques o semirremolques que indica la clave de c_ConfigAutotransporte.
 *
 * La nomenclatura del catálogo (NOM-012-SCT-2) es: letra del vehículo motor
 * (C camión, T tractocamión) y sus ejes, y luego una letra por cada unidad de
 * arrastre (S semirremolque, R remolque) con sus ejes. Por eso basta contar las
 * parejas `S<n>` / `R<n>`: C2 = 0, C2R2 = 1, T3S2 = 1, T3S2R4 = 2, T3S2S2 = 2.
 * Devuelve `null` para claves sin esa forma (VL, grúas, especializados).
 */
export function remolquesDeConfiguracion(clave: string): number | null {
  const m = /^[CT]\d((?:[SR]\d)*)$/.exec(clave.trim().toUpperCase());
  if (!m) return null;
  return (m[1] ?? '').match(/[SR]\d/g)?.length ?? 0;
}

/** Patrón del XSD para PlacaVM y Placa: 5 a 7 caracteres sin espacios, guiones ni ( ? ! . * ). */
const PLACA = /^[^(?!.*\s)-]{5,7}$/;

const VEH = 'Autotransporte/IdentificacionVehicular';
const SEG = 'Autotransporte/Seguros';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Diagnóstico de una placa según el patrón del SAT; `null` si es válida. */
export function problemaPlaca(valor: string): string | null {
  const v = valor.trim();
  if (PLACA.test(v)) return null;
  if (/[\s-]/.test(v)) return 'lleva guiones o espacios';
  if (v.length < 5 || v.length > 7) return `tiene ${v.length} caracteres (deben ser de 5 a 7)`;
  return 'lleva caracteres no permitidos ( ? ! . * )';
}

/** Placa sin guiones ni espacios, para sugerirla en la corrección. */
const limpiarPlaca = (v: string) => v.replace(/[\s-]/g, '').toUpperCase();

export function reglasAutotransporte(doc: DocumentoCartaPorte, cat: CatalogosXml, anioReferencia: number): Hallazgo[] {
  const at = doc.autotransporte;
  if (!at) return [];
  const permiso = at.permSCT?.trim() ?? '';
  const out: Hallazgo[] = [];
  const h = (x: Omit<Hallazgo, 'seccion'>) => out.push({ seccion: 'vehiculo', ...x });

  /* ---------- Permiso SICT ---------- */
  if (vacio(at.permSCT)) {
    h({
      regla: 'perm-falta',
      severidad: 'error',
      donde: { nodo: 'Autotransporte', atributo: 'PermSCT' },
      titulo: 'Falta el tipo de permiso de la SICT',
      correccion: 'Agrega PermSCT con la clave del permiso del camión (p. ej. TPAF01, carga general), o TPXX00 si el permiso es local o estatal.',
    });
  } else {
    const p = permiso;
    const perm = cat.autotransporte.tipoPermiso.find((x) => x.clave === p);
    if (!perm) {
      h({
        regla: 'perm-no-existe',
        severidad: 'error',
        donde: { nodo: 'Autotransporte', atributo: 'PermSCT' },
        titulo: `El tipo de permiso ${p} no existe en el catálogo del SAT`,
        detalle: 'PermSCT debe ser una clave de c_TipoPermiso.',
        correccion: 'Usa la clave del permiso que otorgó la SICT al camión (TPAF01 a TPAF20) o TPXX00 si es un permiso local o estatal.',
      });
    } else if (!perm.transporte.includes('01')) {
      h({
        regla: 'perm-no-autotransporte',
        severidad: 'advertencia',
        donde: { nodo: 'Autotransporte', atributo: 'PermSCT' },
        titulo: `El permiso ${p} no es de autotransporte`,
        detalle: `${perm.descripcion.replace(/\.?$/, '.')} El catálogo lo asigna a otro medio de transporte.`,
        correccion: 'Usa el permiso de la SICT que corresponde al camión (TPAF01 a TPAF20) o TPXX00 si es un permiso local o estatal.',
      });
    } else {
      const cruce = permisoContraVehiculo(doc, cat, p, perm.descripcion) ?? permisoContraCarga(doc, cat, p, perm.descripcion);
      if (cruce) h(cruce);
    }
  }
  if (vacio(at.numPermisoSCT)) {
    h({
      regla: 'num-perm-falta',
      severidad: 'error',
      donde: { nodo: 'Autotransporte', atributo: 'NumPermisoSCT' },
      titulo: 'Falta el número de permiso de la SICT',
      correccion: 'Agrega NumPermisoSCT con el número de permiso del camión (si el permiso es local o estatal, ese número).',
    });
  }

  /* ---------- Identificación vehicular ---------- */
  const iv = at.identificacion;
  let config: CatalogosXml['autotransporte']['configAutotransporte'][number] | undefined;
  if (!iv) {
    h({
      regla: 'ident-falta',
      severidad: 'error',
      donde: { nodo: VEH },
      titulo: 'Faltan los datos del vehículo',
      detalle: 'El nodo IdentificacionVehicular es obligatorio.',
      correccion: 'Agrega IdentificacionVehicular con ConfigVehicular, PesoBrutoVehicular, PlacaVM y AnioModeloVM.',
    });
  } else {
    // Configuración vehicular
    const c = iv.configVehicular?.trim() ?? '';
    if (!c) {
      h({
        regla: 'config-falta',
        severidad: 'error',
        donde: { nodo: VEH, atributo: 'ConfigVehicular' },
        titulo: 'Falta la configuración vehicular',
        correccion: 'Agrega ConfigVehicular con la clave del vehículo (p. ej. C2, C3, T3S2 o T3S2R4).',
      });
    } else {
      config = cat.autotransporte.configAutotransporte.find((x) => x.clave === c);
      if (!config) {
        h({
          regla: 'config-no-existe',
          severidad: 'error',
          donde: { nodo: VEH, atributo: 'ConfigVehicular' },
          titulo: `La configuración vehicular ${c} no existe en el catálogo del SAT`,
          detalle: 'ConfigVehicular debe ser una clave vigente de c_ConfigAutotransporte.',
          correccion: 'Usa la clave que corresponde al vehículo, por ejemplo C2, C3, T3S2 o T3S2R4.',
        });
      }
    }

    // Peso bruto vehicular (toneladas)
    const pbvTexto = iv.pesoBrutoVehicular;
    const pbv = numero(pbvTexto);
    if (vacio(pbvTexto) || Number.isNaN(pbv)) {
      h({
        regla: 'pbv-falta',
        severidad: 'error',
        donde: { nodo: VEH, atributo: 'PesoBrutoVehicular' },
        titulo: vacio(pbvTexto) ? 'Falta el peso bruto vehicular' : `PesoBrutoVehicular = "${pbvTexto}" no es un número`,
        correccion: 'Escribe el peso bruto vehicular en toneladas (peso del vehículo más la carga), por ejemplo 35.5.',
      });
    } else if (pbv < 0.01) {
      h({
        regla: 'pbv-cero',
        severidad: 'error',
        donde: { nodo: VEH, atributo: 'PesoBrutoVehicular' },
        titulo: `PesoBrutoVehicular = ${pbvTexto}: debe ser mayor que cero`,
        detalle: 'El SAT exige como mínimo 0.01 toneladas.',
        correccion: 'Escribe el peso bruto vehicular en toneladas, por ejemplo 35.5.',
      });
    } else {
      if (decimales(pbvTexto as string) > 2) {
        h({
          regla: 'pbv-decimales',
          severidad: 'error',
          donde: { nodo: VEH, atributo: 'PesoBrutoVehicular' },
          titulo: `PesoBrutoVehicular = ${pbvTexto} tiene más de 2 decimales`,
          detalle: 'El esquema del SAT admite hasta 2 decimales en este campo.',
          correccion: `Redondea a 2 decimales: ${pbv.toFixed(2)}.`,
        });
      }
      if (pbv > PBV_MAXIMO_T) {
        h({
          regla: 'pbv-en-kg',
          severidad: 'advertencia',
          donde: { nodo: VEH, atributo: 'PesoBrutoVehicular' },
          titulo: `PesoBrutoVehicular = ${pbvTexto}: parece que está en kilogramos`,
          detalle: `Este campo va en toneladas. ${pbvTexto} t no es creíble para ${c ? `un ${c}` : 'un camión'} (más de ${PBV_MAXIMO_T} t).`,
          correccion: `Escríbelo en toneladas: ${+(pbv / 1000).toFixed(2)} en lugar de ${pbvTexto}.`,
        });
      } else {
        const kg = doc.mercancias.reduce((a, m) => {
          const p = numero(m.pesoEnKg);
          return Number.isNaN(p) ? a : a + p;
        }, 0);
        // La NOM-012 no aplica a las grúas de arrastre: con su permiso no se usa el rango de la configuración.
        const rango = esPermisoGrua(permiso) ? undefined : RANGO_PBV.get(c);
        if (kg > pbv * 1000) {
          h({
            regla: 'pbv-menor-que-carga',
            severidad: 'advertencia',
            donde: { nodo: VEH, atributo: 'PesoBrutoVehicular' },
            titulo: 'La mercancía pesa más que el peso bruto vehicular',
            detalle: `Mercancías: ${formatoKg(kg)} kg (${+(kg / 1000).toFixed(3)} t). PesoBrutoVehicular: ${pbvTexto} t. El peso bruto vehicular es el peso del vehículo más la carga, así que debe ser mayor.`,
            correccion: 'Revisa PesoBrutoVehicular (en toneladas) y los PesoEnKg de las mercancías (en kilogramos).',
          });
        } else if (rango && pbv > rango.max && !PERMISOS_SIN_TOPE_NOM012.has(permiso)) {
          h({
            regla: 'pbv-mayor-que-maximo',
            severidad: 'advertencia',
            donde: { nodo: VEH, atributo: 'PesoBrutoVehicular' },
            titulo: `PesoBrutoVehicular = ${pbvTexto} t es demasiado para un ${c}`,
            detalle: `En caminos federales, lo más que la NOM-012-SCT-2-2017 llega a permitir para ${c} son ${rango.max} t, con el vehículo y la carga.`,
            correccion: 'Revisa si PesoBrutoVehicular está bien escrito (en toneladas) y si ConfigVehicular es la del vehículo.',
          });
        } else if (rango && redondear3(pbv * 1000) < redondear3(rango.min * 1000 + kg)) {
          const soloVacio = pbv < rango.min;
          h({
            regla: 'pbv-menor-que-vacio',
            severidad: 'advertencia',
            donde: { nodo: VEH, atributo: 'PesoBrutoVehicular' },
            titulo: soloVacio ? `PesoBrutoVehicular = ${pbvTexto} t es muy poco para un ${c}` : `PesoBrutoVehicular = ${pbvTexto} t parece no incluir el peso del vehículo`,
            detalle: soloVacio
              ? `Un ${c} vacío suele pesar bastante más de ${rango.min} t. El peso bruto vehicular es el peso del vehículo más la carga.`
              : `La mercancía pesa ${formatoKg(kg)} kg y solo quedan ${formatoKg(redondear3(pbv * 1000 - kg))} kg para el vehículo; un ${c} vacío suele pesar bastante más de ${rango.min} t.`,
            correccion: 'Revisa si PesoBrutoVehicular lleva la suma del vehículo vacío más la carga, en toneladas, y si ConfigVehicular es la del vehículo.',
          });
        }
      }
    }

    // Placa del vehículo motor
    if (vacio(iv.placaVM)) {
      h({
        regla: 'placa-falta',
        severidad: 'error',
        donde: { nodo: VEH, atributo: 'PlacaVM' },
        titulo: 'Falta la placa del vehículo',
        correccion: 'Agrega PlacaVM con la placa del camión, solo letras y números (sin guiones ni espacios).',
      });
    } else {
      const problema = problemaPlaca(iv.placaVM as string);
      if (problema) {
        const limpia = limpiarPlaca(iv.placaVM as string);
        h({
          regla: 'placa-formato',
          severidad: 'error',
          donde: { nodo: VEH, atributo: 'PlacaVM' },
          titulo: `La placa "${iv.placaVM}" ${problema}`,
          detalle: 'El SAT pide solo letras y números, de 5 a 7 caracteres, sin guiones ni espacios.',
          correccion: PLACA.test(limpia) ? `Escríbela así: ${limpia}.` : 'Escribe la placa tal como aparece en la tarjeta de circulación, sin guiones ni espacios.',
        });
      }
    }

    // Año modelo
    const anioTexto = iv.anioModeloVM?.trim() ?? '';
    if (!anioTexto) {
      h({
        regla: 'anio-falta',
        severidad: 'error',
        donde: { nodo: VEH, atributo: 'AnioModeloVM' },
        titulo: 'Falta el año modelo del vehículo',
        correccion: 'Agrega AnioModeloVM con el año del camión (4 cifras, p. ej. 2019).',
      });
    } else if (!/^(19|20)\d{2}$/.test(anioTexto)) {
      h({
        regla: 'anio-formato',
        severidad: 'error',
        donde: { nodo: VEH, atributo: 'AnioModeloVM' },
        titulo: `AnioModeloVM = "${anioTexto}" no es un año válido`,
        detalle: 'Debe ser un año de 4 cifras entre 1900 y 2099.',
        correccion: 'Escribe el año modelo del camión con 4 cifras, p. ej. 2019.',
      });
    } else {
      const anio = Number(anioTexto);
      if (anio > anioReferencia + 1) {
        h({
          regla: 'anio-futuro',
          severidad: 'advertencia',
          donde: { nodo: VEH, atributo: 'AnioModeloVM' },
          titulo: `El año modelo ${anio} es posterior a ${anioReferencia + 1}`,
          detalle: `El comprobante es de ${anioReferencia}; un vehículo puede ser a lo más modelo ${anioReferencia + 1}.`,
          correccion: 'Revisa el año modelo en la tarjeta de circulación.',
        });
      } else if (anio < ANIO_MINIMO_PLAUSIBLE) {
        h({
          regla: 'anio-antiguo',
          severidad: 'advertencia',
          donde: { nodo: VEH, atributo: 'AnioModeloVM' },
          titulo: `El año modelo ${anio} es muy antiguo`,
          correccion: 'Confirma el año modelo en la tarjeta de circulación; puede ser un error de captura.',
        });
      }
    }
  }

  /* ---------- Remolques ---------- */
  const rem = at.remolques;
  const nRem = rem?.length ?? 0;
  if (config) {
    const esperados = remolquesDeConfiguracion(config.clave);
    const queLleva = esperados ? plural(esperados, 'remolque o semirremolque', 'remolques o semirremolques') : 'remolque';
    if (config.remolque === '1' && nRem === 0) {
      h({
        regla: 'remolques-falta',
        severidad: 'error',
        codigoSat: 'CP184',
        donde: { nodo: 'Autotransporte/Remolques' },
        titulo: `Falta el remolque: la configuración ${config.clave} lo exige`,
        detalle: `${config.clave} = ${config.descripcion}. Lleva ${queLleva}.`,
        correccion: `Agrega el nodo Remolques con ${esperados && esperados > 1 ? `${esperados} nodos Remolque` : 'un nodo Remolque'} (SubTipoRem = tipo de caja y Placa), o corrige ConfigVehicular si el camión no arrastra remolque.`,
      });
    } else if (config.remolque === '0' && rem !== null) {
      h({
        regla: 'remolques-sobra',
        severidad: 'error',
        codigoSat: 'CP184',
        donde: { nodo: 'Autotransporte/Remolques' },
        titulo: `Sobra el remolque: la configuración ${config.clave} no lleva remolque`,
        detalle: `${config.clave} = ${config.descripcion}.`,
        correccion: 'Quita el nodo Remolques, o corrige ConfigVehicular si el camión sí arrastra un remolque (p. ej. C2R2 o T3S2).',
      });
    } else if (config.remolque === '1' && esperados !== null && esperados !== nRem && nRem <= 2) {
      h({
        regla: 'remolques-cantidad',
        severidad: 'advertencia',
        donde: { nodo: 'Autotransporte/Remolques' },
        titulo: `La configuración ${config.clave} lleva ${queLleva} y el XML trae ${nRem}`,
        detalle: `${config.clave} = ${config.descripcion}.`,
        correccion:
          nRem < esperados
            ? `Agrega el remolque que falta en Remolques, o corrige ConfigVehicular (con ${nRem} remolque la clave sería de un solo semirremolque, p. ej. T3S2).`
            : `Quita el remolque que sobra, o corrige ConfigVehicular a una configuración doble (p. ej. T3S2R4 o T3S2S2).`,
      });
    }
  }
  if (nRem > 2) {
    h({
      regla: 'remolques-maximo',
      severidad: 'error',
      donde: { nodo: 'Autotransporte/Remolques' },
      titulo: `Hay ${nRem} remolques; el máximo es 2`,
      correccion: 'Deja solo los remolques que realmente arrastra el camión (hasta 2).',
    });
  }
  for (const r of rem ?? []) {
    const donde = { nodo: 'Autotransporte/Remolques/Remolque', renglon: r.renglon };
    if (vacio(r.subTipoRem)) {
      h({
        regla: 'subtipo-falta',
        severidad: 'error',
        donde: { ...donde, atributo: 'SubTipoRem' },
        titulo: `Remolque ${r.renglon}: falta el subtipo de remolque`,
        correccion: 'Agrega SubTipoRem con el tipo de caja (p. ej. CTR004 Caja Cerrada o CTR021 Plataforma).',
      });
    } else if (!cat.autotransporte.subTipoRem.some((x) => x.clave === (r.subTipoRem as string).trim())) {
      h({
        regla: 'subtipo-no-existe',
        severidad: 'error',
        donde: { ...donde, atributo: 'SubTipoRem' },
        titulo: `Remolque ${r.renglon}: el subtipo ${r.subTipoRem} no existe en el catálogo del SAT`,
        detalle: 'SubTipoRem debe ser una clave de c_SubTipoRem.',
        correccion: 'Usa la clave del tipo de caja, p. ej. CTR004 Caja Cerrada, CTR006 Caja Refrigerada o CTR021 Plataforma.',
      });
    }
    if (vacio(r.placa)) {
      h({
        regla: 'placa-remolque-falta',
        severidad: 'error',
        donde: { ...donde, atributo: 'Placa' },
        titulo: `Remolque ${r.renglon}: falta la placa`,
        correccion: 'Agrega Placa con la placa del remolque, solo letras y números (sin guiones ni espacios).',
      });
    } else {
      const problema = problemaPlaca(r.placa as string);
      if (problema) {
        const limpia = limpiarPlaca(r.placa as string);
        h({
          regla: 'placa-remolque-formato',
          severidad: 'error',
          donde: { ...donde, atributo: 'Placa' },
          titulo: `Remolque ${r.renglon}: la placa "${r.placa}" ${problema}`,
          detalle: 'El SAT pide solo letras y números, de 5 a 7 caracteres, sin guiones ni espacios.',
          correccion: PLACA.test(limpia) ? `Escríbela así: ${limpia}.` : 'Escribe la placa tal como aparece en la tarjeta de circulación del remolque.',
        });
      }
    }
  }

  /* ---------- Seguros ---------- */
  const seg = at.seguros;
  const peligrosas = doc.mercancias.filter((m) => m.materialPeligroso === 'Sí').map((m) => m.renglon);
  if (!seg) {
    h({
      regla: 'seguros-falta',
      severidad: 'error',
      donde: { nodo: SEG },
      titulo: 'Faltan los datos del seguro',
      detalle: 'El nodo Seguros es obligatorio en autotransporte.',
      correccion: 'Agrega Seguros con AseguraRespCivil (aseguradora) y PolizaRespCivil (número de póliza de responsabilidad civil).',
    });
  } else {
    const campos: [keyof typeof seg, string, string, number][] = [
      ['aseguraRespCivil', 'AseguraRespCivil', 'el nombre de la aseguradora de responsabilidad civil', 50],
      ['polizaRespCivil', 'PolizaRespCivil', 'el número de póliza de responsabilidad civil', 30],
    ];
    for (const [k, a, que, max] of campos) {
      if (vacio(seg[k])) {
        h({
          regla: 'resp-civil-falta',
          severidad: 'error',
          donde: { nodo: SEG, atributo: a },
          titulo: `Falta ${que}`,
          detalle: 'El seguro de responsabilidad civil es obligatorio.',
          correccion: `Agrega ${a} con ${que}.`,
        });
      } else {
        longitud(h, seg[k] as string, a, max);
      }
    }
    for (const [v, a, max] of [
      [seg.aseguraMedAmbiente, 'AseguraMedAmbiente', 50],
      [seg.polizaMedAmbiente, 'PolizaMedAmbiente', 30],
      [seg.aseguraCarga, 'AseguraCarga', 50],
      [seg.polizaCarga, 'PolizaCarga', 30],
    ] as const) {
      if (!vacio(v)) longitud(h, v as string, a, max);
    }

    const conMedAmb = seg.aseguraMedAmbiente !== null || seg.polizaMedAmbiente !== null;
    if (peligrosas.length && vacio(seg.aseguraMedAmbiente)) {
      h({
        regla: 'med-ambiente-falta',
        severidad: 'error',
        codigoSat: 'CP182',
        donde: { nodo: SEG, atributo: 'AseguraMedAmbiente' },
        titulo: 'Falta el seguro de daños al medio ambiente',
        detalle: `${peligrosas.length === 1 ? 'La mercancía' : 'Las mercancías'} ${peligrosas.join(', ')} ${peligrosas.length === 1 ? 'es material peligroso' : 'son material peligroso'} (MaterialPeligroso="Sí").`,
        correccion: 'Agrega AseguraMedAmbiente (aseguradora) y PolizaMedAmbiente (número de póliza) del seguro de daños al medio ambiente.',
      });
    } else if (peligrosas.length && vacio(seg.polizaMedAmbiente)) {
      h({
        regla: 'poliza-med-ambiente-falta',
        severidad: 'error',
        codigoSat: 'CP183',
        donde: { nodo: SEG, atributo: 'PolizaMedAmbiente' },
        titulo: 'Falta el número de póliza del seguro de medio ambiente',
        correccion: 'Agrega PolizaMedAmbiente con el número de póliza de la aseguradora indicada en AseguraMedAmbiente.',
      });
    } else if (!peligrosas.length && conMedAmb) {
      h({
        regla: 'med-ambiente-sobra',
        severidad: 'error',
        codigoSat: 'CP182',
        donde: { nodo: SEG, atributo: seg.aseguraMedAmbiente !== null ? 'AseguraMedAmbiente' : 'PolizaMedAmbiente' },
        titulo: 'Sobra el seguro de medio ambiente: ninguna mercancía es material peligroso',
        detalle: 'Estos datos solo van cuando al menos una mercancía lleva MaterialPeligroso="Sí".',
        correccion: 'Quita AseguraMedAmbiente y PolizaMedAmbiente, o revisa si alguna mercancía sí es material peligroso.',
      });
    }

    if (vacio(seg.aseguraCarga) !== vacio(seg.polizaCarga)) {
      const falta = vacio(seg.aseguraCarga) ? 'AseguraCarga' : 'PolizaCarga';
      h({
        regla: 'seguro-carga-incompleto',
        severidad: 'advertencia',
        donde: { nodo: SEG, atributo: falta },
        titulo: 'El seguro de la carga está incompleto',
        detalle: 'Es opcional, pero si se declara conviene poner la aseguradora y el número de póliza.',
        correccion: `Agrega ${falta}${falta === 'AseguraCarga' ? ' (aseguradora de la carga)' : ' (número de póliza de la carga)'}, o quita el dato que quedó solo.`,
      });
    }
  }

  /* ---------- Operador ---------- */
  const operadores = (doc.figuras ?? []).filter((f) => f.tipo === '01');
  if (!operadores.length) {
    h({
      regla: 'operador-falta',
      severidad: 'error',
      codigoSat: doc.figuras ? 'CP194' : 'CP193',
      donde: { nodo: 'FiguraTransporte/TiposFigura', atributo: 'TipoFigura' },
      titulo: 'Falta el operador (chofer)',
      detalle: 'En autotransporte debe haber al menos una figura de transporte con TipoFigura = 01 (Operador).',
      correccion: 'Agrega en FiguraTransporte un TiposFigura con TipoFigura="01", RFCFigura, NombreFigura y NumLicencia del operador.',
    });
  }
  operadores.forEach((f) => {
    if (vacio(f.licencia)) {
      h({
        regla: 'licencia-falta',
        severidad: 'error',
        codigoSat: 'CP196',
        donde: { nodo: 'FiguraTransporte/TiposFigura', atributo: 'NumLicencia' },
        titulo: `Falta la licencia del operador${f.nombre ? ` ${f.nombre}` : ''}`,
        correccion: 'Agrega NumLicencia con el número de licencia federal del operador.',
      });
    }
  });

  return out;
}

type SinSeccion = Omit<Hallazgo, 'seccion'>;
const EN_PERMISO = { nodo: 'Autotransporte', atributo: 'PermSCT' };
const sinPunto = (s: string) => s.replace(/\.$/, '');

/**
 * Permiso de arrastre sin grúa, o grúa con un permiso de otro servicio.
 * El instructivo pide que PermSCT corresponda con el vehículo que se usa.
 */
function permisoContraVehiculo(doc: DocumentoCartaPorte, cat: CatalogosXml, permiso: string, descripcion: string): SinSeccion | null {
  const clave = doc.autotransporte?.identificacion?.configVehicular?.trim() ?? '';
  const config = cat.autotransporte.configAutotransporte.find((x) => x.clave === clave);
  // OTROEVGP no dice qué vehículo es: no se puede descartar una grúa.
  if (!config || clave === 'OTROEVGP') return null;
  if (esPermisoGrua(permiso) && !esGrua(clave)) {
    return {
      regla: 'perm-grua-sin-grua',
      severidad: 'advertencia',
      donde: EN_PERMISO,
      titulo: `El permiso ${permiso} es de grúas, pero la configuración ${clave} no es de grúa`,
      detalle: `${permiso} = ${sinPunto(descripcion)}. ${clave} = ${sinPunto(config.descripcion)}.`,
      correccion: 'Si el vehículo es una grúa, revisa si ConfigVehicular debe ser GPLUT, GPLAT (con su tipo, A a D) u OTROSG. Si no lo es, revisa si PermSCT es el permiso de este vehículo.',
    };
  }
  if (esGrua(clave) && PERMISOS_AJENOS_A_GRUA.has(permiso)) {
    return {
      regla: 'grua-sin-perm-grua',
      severidad: 'advertencia',
      donde: EN_PERMISO,
      titulo: `La configuración ${clave} es de grúa, pero el permiso ${permiso} es de otro servicio`,
      detalle: `${clave} = ${sinPunto(config.descripcion)}. ${permiso} = ${sinPunto(descripcion)}.`,
      correccion: 'Revisa en el permiso de la SICT para qué servicio es: los de arrastre son TPAF12 y TPAF13. Si el vehículo no es una grúa, corrige ConfigVehicular.',
    };
  }
  return null;
}

/** Leyenda o número con que el SAT pide declarar las cantidades que no requieren el permiso (NOM-011-1-SCT-2-2022). */
const NOM_011 = /NOM[\s-]*0?11(?!\d)|\b0?11122022\b/i;

/** Material peligroso con un permiso que no lo menciona. */
function permisoContraCarga(doc: DocumentoCartaPorte, cat: CatalogosXml, permiso: string, descripcion: string): SinSeccion | null {
  const otro = PERMISO_CON_PELIGROSOS.get(permiso);
  if (!otro) return null;
  const seg = doc.autotransporte?.seguros;
  if (NOM_011.test(seg?.aseguraMedAmbiente ?? '') || NOM_011.test(seg?.polizaMedAmbiente ?? '')) return null;
  const n = doc.mercancias.filter((m) => m.materialPeligroso === 'Sí' && !NOM_011.test(m.descripcion ?? '')).map((m) => m.renglon);
  if (!n.length) return null;
  const nombre = cat.autotransporte.tipoPermiso.find((x) => x.clave === otro)?.descripcion ?? '';
  return {
    regla: 'perm-sin-peligrosos',
    severidad: 'advertencia',
    donde: EN_PERMISO,
    titulo: `El permiso ${permiso} no menciona materiales peligrosos y la carga sí los lleva`,
    detalle: `${n.length === 1 ? `La mercancía ${n[0]} lleva` : `Las mercancías ${n.join(', ')} llevan`} MaterialPeligroso="Sí". ${permiso} = ${sinPunto(descripcion)}.`,
    correccion: `Revisa si tu permiso ampara materiales peligrosos; la clave podría ser ${otro} (${sinPunto(nombre)}). Si van en cantidades exentas por la NOM-011-1-SCT-2-2022, no se requiere ese permiso: decláralo como indica el instructivo del SAT.`,
  };
}

function longitud(h: (x: Omit<Hallazgo, 'seccion'>) => void, valor: string, atributo: string, max: number) {
  const v = valor.trim();
  if (v.length >= 3 && v.length <= max && !v.includes('|')) return;
  h({
    regla: 'seguro-formato',
    severidad: 'error',
    donde: { nodo: SEG, atributo },
    titulo: v.includes('|') ? `${atributo} contiene el carácter "|"` : `${atributo} debe tener de 3 a ${max} caracteres (tiene ${v.length})`,
    correccion: v.includes('|') ? 'Quita el carácter "|"; el SAT no lo permite.' : `Escribe ${atributo} completo, entre 3 y ${max} caracteres.`,
  });
}

const formatoKg = (n: number) => n.toLocaleString('es-MX', { maximumFractionDigits: 3 });
