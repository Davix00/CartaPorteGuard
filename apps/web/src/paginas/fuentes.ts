/**
 * Documentos que respaldan lo que dicen las páginas. Los del SAT son de la versión 3.1 (vigente desde el 17/07/2024).
 * La RMF cambia cada año: al publicarse otra, compara la sección 2.7.7 antes de cambiar la cita.
 */
const BASE = 'http://omawww.sat.gob.mx/tramitesyservicios/Paginas';

export const FUENTES = {
  instructivo: {
    titulo: 'SAT, Instructivo de llenado del CFDI con complemento Carta Porte 3.1, Autotransporte (PDF)',
    url: `${BASE}/documentos/Instructivo_ComplementoCartaPorte_Autotransporte_31.pdf`,
  },
  preguntas: {
    titulo: 'SAT, Preguntas frecuentes del complemento Carta Porte 3.1 (PDF)',
    url: `${BASE}/documentos/Preguntas_frecuentes_CartaPorte_31.pdf`,
  },
  estandar: {
    titulo: 'SAT, Estándar del complemento Carta Porte 3.1 (PDF)',
    url: `${BASE}/documentos/Carta_Porte_31.pdf`,
  },
  matriz: {
    titulo: 'SAT, Matriz de errores del complemento Carta Porte 3.1 (Excel)',
    url: `${BASE}/documentos/Matriz_Errores_CCP_V31.xls`,
  },
  catalogos: {
    titulo: 'SAT, Catálogos del complemento Carta Porte 3.1 (Excel)',
    url: `${BASE}/documentos/CatalogosCartaPorte31.xls`,
  },
  rmf: {
    titulo: 'SAT, Resolución Miscelánea Fiscal para 2027, sección 2.7.7 (DOF, 29 de diciembre de 2026)',
    url: 'https://www.dof.gob.mx/nota_detalle.php?codigo=5809324&fecha=29/12/2026',
  },
  portal: {
    titulo: 'SAT, página del complemento Carta Porte',
    url: `${BASE}/complemento_carta_porte.htm`,
  },
} as const;

export type IdFuente = keyof typeof FUENTES;
