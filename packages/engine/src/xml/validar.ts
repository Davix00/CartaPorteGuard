/** Validación completa de un CFDI con complemento Carta Porte 3.1. */
import type { Clasificador } from '../classify/engine.ts';
import { CANDIDATAS_COMPARADAS } from './comparar-claves.ts';
import { clavesDelDocumento, entradasClasificacion, leerCartaPorte } from './leer.ts';
import type { OpcionesLectura } from './parser.ts';
import { reglasAutotransporte } from './reglas-autotransporte.ts';
import { reglasMercancias } from './reglas-mercancias.ts';
import type { CatalogosXml, ClasificacionXml, ClaveXml, DocumentoCartaPorte, Hallazgo, LecturaDocumento, ResumenValidacion, Severidad, ValidacionXml } from './tipos.ts';
import { numero, redondear3 } from './util.ts';

/** Candidatas que se evalúan por mercancía (igual que el original). */
export const LIMITE_CANDIDATAS_XML = CANDIDATAS_COMPARADAS;

const ORDEN: Record<Severidad, number> = { error: 0, advertencia: 1, info: 2 };
const SECCION = { documento: 0, mercancias: 1, vehiculo: 2 } as const;

/**
 * Valida un documento ya leído.
 *
 * @param clasificaciones Resultado de clasificar cada mercancía, en el orden de
 *   `doc.mercancias` (`api.classifyMany(entradasClasificacion(doc), { limite: 5, forzarClave: false, conCabeza: true })`
 *   o `clasificarMercancias(motor, …)`). Sin él se omiten las reglas de mala clasificación y misma pieza.
 */
export function validarCartaPorte(doc: DocumentoCartaPorte, catalogos: CatalogosXml, clasificaciones?: readonly (ClasificacionXml | undefined)[]): ValidacionXml {
  const hallazgos: Hallazgo[] = [...reglasDocumento(doc), ...reglasMercancias(doc, catalogos, clasificaciones), ...reglasAutotransporte(doc, catalogos, anioDe(doc))];
  // Mercancías: totales primero y luego por renglón (errores antes que advertencias).
  // Vehículo: el orden de las reglas (permiso, vehículo, remolques, seguros, operador). El sort es estable.
  hallazgos.sort(
    (a, b) =>
      SECCION[a.seccion] - SECCION[b.seccion] ||
      (a.seccion === 'mercancias' ? (a.donde.renglon ?? 0) - (b.donde.renglon ?? 0) || ORDEN[a.severidad] - ORDEN[b.severidad] : 0),
  );
  return { documento: doc, hallazgos, resumen: resumir(doc, hallazgos) };
}

/** Año de referencia para el año modelo: el de la fecha del comprobante, o el actual. */
function anioDe(doc: DocumentoCartaPorte): number {
  const m = /^(\d{4})-/.exec(doc.comprobante.fecha ?? '');
  return m ? Number(m[1]) : new Date().getFullYear();
}

function reglasDocumento(doc: DocumentoCartaPorte): Hallazgo[] {
  const out: Hallazgo[] = [];
  const v = doc.cartaPorte.version;
  if (v !== '3.1') {
    out.push({
      regla: 'version-carta-porte',
      severidad: 'advertencia',
      seccion: 'documento',
      donde: { nodo: 'CartaPorte', atributo: 'Version' },
      titulo: v ? `Este XML usa Carta Porte ${v}` : 'No se indica la versión de Carta Porte',
      detalle: 'Las reglas de esta herramienta son de la versión 3.1, obligatoria desde el 17 de julio de 2024.',
      correccion: 'Genera el comprobante con el complemento Carta Porte 3.1.',
    });
  }
  if (!doc.totales || !doc.mercancias.length) {
    out.push({
      regla: 'sin-mercancias',
      severidad: 'error',
      codigoSat: 'CP148',
      seccion: 'mercancias',
      donde: { nodo: 'Mercancias' },
      titulo: 'El XML no trae mercancías',
      correccion: 'Agrega al menos un nodo Mercancia dentro de Mercancias.',
    });
  }
  if (doc.totales && !doc.autotransporte) {
    out.push(
      doc.otrosTransportes.length
        ? {
            regla: 'no-es-autotransporte',
            severidad: 'info',
            seccion: 'vehiculo',
            donde: { nodo: 'Mercancias' },
            titulo: 'Este XML no es de autotransporte',
            detalle: `Trae ${doc.otrosTransportes.join(', ')}. Solo se revisaron las mercancías.`,
            correccion: 'Si el traslado es por carretera, agrega el nodo Autotransporte.',
          }
        : {
            regla: 'sin-transporte',
            severidad: 'error',
            codigoSat: 'CP148',
            seccion: 'vehiculo',
            donde: { nodo: 'Mercancias/Autotransporte' },
            titulo: 'Faltan los datos del transporte',
            detalle: 'No hay nodo Autotransporte (ni marítimo, aéreo o ferroviario).',
            correccion: 'Agrega Autotransporte con el permiso SICT, IdentificacionVehicular, Seguros y, si aplica, Remolques.',
          },
    );
  }
  return out;
}

function resumir(doc: DocumentoCartaPorte, hallazgos: readonly Hallazgo[]): ResumenValidacion {
  const cuenta = (s: Severidad) => hallazgos.filter((h) => h.severidad === s).length;
  const conObservaciones = new Set(hallazgos.filter((h) => h.seccion === 'mercancias' && h.severidad !== 'info' && h.donde.renglon).map((h) => h.donde.renglon));
  const errores = cuenta('error');
  const advertencias = cuenta('advertencia');
  return {
    errores,
    advertencias,
    notas: cuenta('info'),
    mercancias: doc.mercancias.length,
    mercanciasSinObservaciones: doc.mercancias.filter((m) => !conObservaciones.has(m.renglon)).length,
    pesoMercanciasKg: redondear3(doc.mercancias.reduce((a, m) => a + (Number.isNaN(numero(m.pesoEnKg)) ? 0 : numero(m.pesoEnKg)), 0)),
    estado: errores ? 'error' : advertencias ? 'advertencia' : 'ok',
  };
}

/* ------------------------------------------------------------------ */
/* Con el motor en el mismo proceso (Node, un backend futuro o pruebas). */

/**
 * Clasifica las mercancías igual que el worker con
 * `classifyMany(items, { limite: 5, forzarClave: false, conCabeza: true })`.
 */
export function clasificarMercancias(motor: Clasificador, entradas: readonly { descripcion: string; clave?: string }[]): ClasificacionXml[] {
  return entradas.map(({ descripcion, clave }) => {
    const r = motor.classify(descripcion, LIMITE_CANDIDATAS_XML);
    const c = clave?.trim() ?? '';
    return {
      top: r.list.slice(0, 3),
      actual: c ? { candidato: r.list.find((x) => x.code === c) ?? null } : null,
      cabeza: motor.headOf(descripcion),
      ...(r.producto ? { producto: r.producto } : {}),
      ...(r.aproximada ? { aproximada: true as const } : {}),
      ...(r.general ? { general: r.general } : {}),
    };
  });
}

/** Filas de c_ClaveProdServCP de las claves dadas (para `CatalogosXml.claves`). */
export function clavesDe(motor: Clasificador, claves: readonly string[]): Record<string, ClaveXml | null> {
  const out: Record<string, ClaveXml | null> = {};
  for (const c of claves) out[c] = motor.lookup(c);
  return out;
}

/** Resultado de validar el texto de un XML: la validación o el motivo por el que no se pudo leer. */
export type ResultadoTextoXml = { ok: true; validacion: ValidacionXml } | Extract<LecturaDocumento, { ok: false }>;

/**
 * Lee y valida el texto de un XML con el motor en el mismo proceso.
 * Pensado para un backend futuro (`POST /api/ccp/validar-xml`) y para las pruebas.
 */
export function validarTextoXml(
  texto: string,
  motor: Clasificador,
  catalogos: Omit<CatalogosXml, 'claves'>,
  opciones?: OpcionesLectura,
): ResultadoTextoXml {
  const lectura = leerCartaPorte(texto, opciones);
  if (!lectura.ok) return lectura;
  const doc = lectura.documento;
  const validacion = validarCartaPorte(doc, { ...catalogos, claves: clavesDe(motor, clavesDelDocumento(doc)) }, clasificarMercancias(motor, entradasClasificacion(doc)));
  return { ok: true, validacion };
}
