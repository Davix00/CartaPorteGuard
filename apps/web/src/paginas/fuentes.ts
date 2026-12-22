/** Documentos del SAT que respaldan lo que dicen las páginas. Son los de la versión 3.1 (vigente desde el 17/07/2024). */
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
  portal: {
    titulo: 'SAT, página del complemento Carta Porte',
    url: `${BASE}/complemento_carta_porte.htm`,
  },
} as const;

export type IdFuente = keyof typeof FUENTES;
