/** Con qué se abre un reporte de error desde un hallazgo del XML. */
import type { DocumentoCartaPorte, Hallazgo } from '@ccp/engine';
import type { Datos } from '../reportar/index.ts';

/**
 * Datos para reportar un hallazgo, o `null` si no depende del motor ni de un catálogo (un total mal
 * sumado o un atributo que falta no son errores de la herramienta). Lleva solo la clave señalada y,
 * si se trata de clasificar, la descripción de esa mercancía: nada más del XML.
 */
export function reporteDeHallazgo(h: Hallazgo, doc: DocumentoCartaPorte): Partial<Datos> | null {
  const m = doc.mercancias.find((x) => x.renglon === h.donde.renglon);
  const at = doc.autotransporte;
  const falta = (catalogo: Datos['catalogo'], valor: string | null | undefined): Partial<Datos> => ({
    tipo: 'catalogo',
    catalogo,
    valor: valor?.trim() ?? '',
    problema: 'falta',
  });
  switch (h.regla) {
    case 'mala-clasificacion':
      // La sugerida solo viene en el texto del hallazgo.
      return { tipo: 'clasificacion', descripcion: m?.descripcion ?? '', dada: /clave sugerida es (\d{8})/.exec(h.detalle ?? '')?.[1] ?? '' };
    case 'descripcion-general':
    case 'producto-sin-clave':
      return { tipo: 'clasificacion', descripcion: m?.descripcion ?? '', dada: '' };
    case 'clave-no-existe':
      return falta('c_ClaveProdServCP', m?.bienesTransp);
    case 'cve-no-existe':
      return falta('c_MaterialPeligroso', m?.cveMaterialPeligroso);
    case 'embalaje-no-existe':
      return falta('c_TipoEmbalaje', m?.embalaje);
    case 'config-no-existe':
      return falta('c_ConfigAutotransporte', at?.identificacion?.configVehicular);
    case 'subtipo-no-existe':
      return falta('c_SubTipoRem', at?.remolques?.find((r) => r.renglon === h.donde.renglon)?.subTipoRem);
    case 'perm-no-existe':
      return falta('c_TipoPermiso', at?.permSCT);
    default:
      return null;
  }
}
