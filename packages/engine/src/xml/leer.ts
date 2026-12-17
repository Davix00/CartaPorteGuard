/** Del árbol XML a `DocumentoCartaPorte`: solo lo que usan las reglas y el encabezado del reporte. */
import { parsearXml, type OpcionesLectura } from './parser.ts';
import type { AutotransporteXml, DocumentoCartaPorte, FiguraXml, LecturaDocumento, MercanciaXml, NodoXml, UbicacionCartaPorte } from './tipos.ts';

/** Valor de un atributo, o `null` si no existe. */
export function attr(nodo: NodoXml | null | undefined, nombre: string): string | null {
  if (!nodo || !Object.hasOwn(nodo.atributos, nombre)) return null;
  return nodo.atributos[nombre] ?? null;
}

/** Primer hijo directo con ese nombre local. */
export function hijo(nodo: NodoXml | null | undefined, nombre: string): NodoXml | null {
  return nodo?.hijos.find((h) => h.nombre === nombre) ?? null;
}

/** Hijos directos con ese nombre local. */
export function hijos(nodo: NodoXml | null | undefined, nombre: string): NodoXml[] {
  return nodo?.hijos.filter((h) => h.nombre === nombre) ?? [];
}

/** Primer descendiente (en profundidad) que cumple la condición. */
export function buscar(nodo: NodoXml, cumple: (n: NodoXml) => boolean): NodoXml | null {
  for (const h of nodo.hijos) {
    if (cumple(h)) return h;
    const r = buscar(h, cumple);
    if (r) return r;
  }
  return null;
}

/** Espacio de nombres de Carta Porte (todas las versiones empiezan así). */
export const NS_CARTA_PORTE = 'http://www.sat.gob.mx/CartaPorte';
const TRANSPORTES = ['TransporteMaritimo', 'TransporteAereo', 'TransporteFerroviario'];

/** Lee el texto de un CFDI y extrae su complemento Carta Porte. */
export function leerCartaPorte(texto: string, opciones?: OpcionesLectura): LecturaDocumento {
  const lectura = parsearXml(texto, opciones);
  if (!lectura.ok) return { ok: false, error: lectura.error };
  return documentoDesdeArbol(lectura.raiz);
}

/** Extrae el complemento Carta Porte de un árbol ya leído. */
export function documentoDesdeArbol(raiz: NodoXml): LecturaDocumento {
  if (raiz.nombre !== 'Comprobante') {
    return {
      ok: false,
      error: 'Este XML no es un CFDI.',
      detalle: `El elemento principal es <${raiz.nombre}>; un CFDI empieza con <cfdi:Comprobante>.`,
    };
  }
  // Carta Porte vive en Complemento; se busca por espacio de nombres para no confundirlo con otros complementos.
  const cp =
    buscar(raiz, (n) => n.nombre === 'CartaPorte' && n.ns.startsWith(NS_CARTA_PORTE)) ?? buscar(raiz, (n) => n.nombre === 'CartaPorte');
  if (!cp) {
    return {
      ok: false,
      error: 'Este CFDI no trae complemento Carta Porte.',
      detalle: 'No se encontró el nodo cartaporte31:CartaPorte dentro de cfdi:Complemento.',
    };
  }

  const emisor = hijo(raiz, 'Emisor');
  const receptor = hijo(raiz, 'Receptor');
  const merc = hijo(cp, 'Mercancias');

  const ubicaciones: UbicacionCartaPorte[] = hijos(hijo(cp, 'Ubicaciones'), 'Ubicacion').map((u) => {
    const dom = hijo(u, 'Domicilio');
    return {
      tipo: attr(u, 'TipoUbicacion'),
      id: attr(u, 'IDUbicacion'),
      rfc: attr(u, 'RFCRemitenteDestinatario'),
      nombre: attr(u, 'NombreRemitenteDestinatario'),
      fecha: attr(u, 'FechaHoraSalidaLlegada'),
      municipio: attr(dom, 'Municipio'),
      estado: attr(dom, 'Estado'),
      codigoPostal: attr(dom, 'CodigoPostal'),
      distancia: attr(u, 'DistanciaRecorrida'),
    };
  });

  const mercancias: MercanciaXml[] = hijos(merc, 'Mercancia').map((m, i) => ({
    renglon: i + 1,
    bienesTransp: attr(m, 'BienesTransp'),
    descripcion: attr(m, 'Descripcion'),
    cantidad: attr(m, 'Cantidad'),
    claveUnidad: attr(m, 'ClaveUnidad'),
    pesoEnKg: attr(m, 'PesoEnKg'),
    materialPeligroso: attr(m, 'MaterialPeligroso'),
    cveMaterialPeligroso: attr(m, 'CveMaterialPeligroso'),
    embalaje: attr(m, 'Embalaje'),
  }));

  const at = hijo(merc, 'Autotransporte');
  let autotransporte: AutotransporteXml | null = null;
  if (at) {
    const iv = hijo(at, 'IdentificacionVehicular');
    const seg = hijo(at, 'Seguros');
    const rem = hijo(at, 'Remolques');
    autotransporte = {
      permSCT: attr(at, 'PermSCT'),
      numPermisoSCT: attr(at, 'NumPermisoSCT'),
      identificacion: iv
        ? {
            configVehicular: attr(iv, 'ConfigVehicular'),
            pesoBrutoVehicular: attr(iv, 'PesoBrutoVehicular'),
            placaVM: attr(iv, 'PlacaVM'),
            anioModeloVM: attr(iv, 'AnioModeloVM'),
          }
        : null,
      seguros: seg
        ? {
            aseguraRespCivil: attr(seg, 'AseguraRespCivil'),
            polizaRespCivil: attr(seg, 'PolizaRespCivil'),
            aseguraMedAmbiente: attr(seg, 'AseguraMedAmbiente'),
            polizaMedAmbiente: attr(seg, 'PolizaMedAmbiente'),
            aseguraCarga: attr(seg, 'AseguraCarga'),
            polizaCarga: attr(seg, 'PolizaCarga'),
            primaSeguro: attr(seg, 'PrimaSeguro'),
          }
        : null,
      remolques: rem ? hijos(rem, 'Remolque').map((r, i) => ({ renglon: i + 1, subTipoRem: attr(r, 'SubTipoRem'), placa: attr(r, 'Placa') })) : null,
    };
  }

  const fig = hijo(cp, 'FiguraTransporte');
  const figuras: FiguraXml[] | null = fig
    ? hijos(fig, 'TiposFigura').map((f) => ({
        tipo: attr(f, 'TipoFigura'),
        rfc: attr(f, 'RFCFigura'),
        nombre: attr(f, 'NombreFigura'),
        licencia: attr(f, 'NumLicencia'),
      }))
    : null;

  const documento: DocumentoCartaPorte = {
    comprobante: {
      version: attr(raiz, 'Version'),
      serie: attr(raiz, 'Serie'),
      folio: attr(raiz, 'Folio'),
      fecha: attr(raiz, 'Fecha'),
      tipo: attr(raiz, 'TipoDeComprobante'),
      emisor: { rfc: attr(emisor, 'Rfc'), nombre: attr(emisor, 'Nombre') },
      receptor: { rfc: attr(receptor, 'Rfc'), nombre: attr(receptor, 'Nombre') },
    },
    cartaPorte: {
      version: attr(cp, 'Version'),
      idCCP: attr(cp, 'IdCCP'),
      transpInternac: attr(cp, 'TranspInternac'),
      totalDistRec: attr(cp, 'TotalDistRec'),
    },
    ubicaciones,
    totales: merc
      ? { numTotalMercancias: attr(merc, 'NumTotalMercancias'), pesoBrutoTotal: attr(merc, 'PesoBrutoTotal'), unidadPeso: attr(merc, 'UnidadPeso') }
      : null,
    mercancias,
    autotransporte,
    otrosTransportes: TRANSPORTES.filter((t) => hijo(merc, t)),
    figuras,
  };
  return { ok: true, documento };
}

/** Artículos a clasificar (para `classifyMany` o `clasificarMercancias`), en el orden de los nodos Mercancia. */
export function entradasClasificacion(doc: DocumentoCartaPorte): { descripcion: string; clave: string }[] {
  return doc.mercancias.map((m) => ({ descripcion: m.descripcion ?? '', clave: (m.bienesTransp ?? '').trim() }));
}

/** Claves BienesTransp distintas del documento (para `lookupMany`). */
export function clavesDelDocumento(doc: DocumentoCartaPorte): string[] {
  return [...new Set(doc.mercancias.map((m) => (m.bienesTransp ?? '').trim()).filter(Boolean))];
}
