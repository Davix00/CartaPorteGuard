/**
 * Nombre, textos y autoría del producto: la única fuente.
 * La usan el encabezado y el pie, y vite.config.ts la inyecta en index.html
 * (<title>, descripción y Open Graph) con los marcadores %MARCA_…%.
 * Sin imports: también se carga desde la configuración de Vite (Node).
 */
export const MARCA = {
  nombre: 'ClaveCarga',
  /** El nombre partido para el logotipo de texto: «Clave» + «Carga». */
  partes: ['Clave', 'Carga'],
  subtitulo: 'La clave SAT correcta para tu Carta Porte 3.1',
  /** Subtítulo en pantallas angostas. */
  subtituloCorto: 'Carta Porte 3.1',
  descripcion:
    'Asigna la clave c_ClaveProdServCP del complemento Carta Porte 3.1 a un artículo o a una lista completa y valida XML (mercancías y autotransporte). Todo se procesa en tu navegador.',
  autor: 'David Galavíz García',
  anio: 2026,
  portafolio: 'https://davidgalaviz.vercel.app',
  github: 'https://github.com/Davix00',
  repositorio: 'https://github.com/Davix00/ClasificadorCCP',
  licencia: 'AGPL-3.0',
} as const;

/** Valores de los marcadores %MARCA_…% de index.html. */
export const MARCADORES_HTML: Readonly<Record<string, string>> = {
  NOMBRE: MARCA.nombre,
  TITULO: `${MARCA.nombre} · ${MARCA.subtitulo}`,
  SUBTITULO: MARCA.subtitulo,
  DESCRIPCION: MARCA.descripcion,
  AUTOR: MARCA.autor,
};
