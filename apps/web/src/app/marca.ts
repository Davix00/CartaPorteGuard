/**
 * Nombre, textos y autoría del producto: la única fuente.
 * La usan el encabezado y el pie, y vite.config.ts la inyecta en index.html
 * (<title>, descripción y Open Graph) con los marcadores %MARCA_…%.
 * Sin imports: también se carga desde la configuración de Vite (Node).
 */
export const MARCA = {
  nombre: 'CartaPorteGuard',
  /** El nombre partido para el logotipo de texto: «CartaPorte» (color de texto) + «Guard» (coral). */
  partes: ['CartaPorte', 'Guard'],
  subtitulo: 'Clasifica, valida y timbra sin sustos',
  /** Subtítulo en pantallas angostas. */
  subtituloCorto: 'Sin sustos al timbrar',
  /** Título de la portada (<title>, Open Graph): primero lo que la gente busca, al final la marca. */
  titulo: 'Buscador de clave SAT para Carta Porte 3.1 | CartaPorteGuard',
  descripcion:
    'Busca la clave SAT (c_ClaveProdServCP) de tu mercancía para Carta Porte 3.1, revisa listas completas y valida tu XML antes de timbrar. Gratis y en tu navegador.',
  /** Para compartir (Open Graph y X): ≤ 155 caracteres, porque LinkedIn corta lo largo. */
  descripcionCorta:
    'La clave SAT correcta para tu Carta Porte 3.1 en segundos: clasifica artículos o listas completas y valida tu XML antes de timbrar. Todo en tu navegador.',
  /** Dominio público, sin barra final: URL canónica y base de las URL absolutas para compartir. */
  sitio: 'https://cartaporteguard.davidgalaviz.com',
  /**
   * Código de Google Search Console (método «Etiqueta HTML»): solo el valor de `content`.
   * Vacío no agrega nada. Con el método «Archivo HTML», pon el archivo google….html en public/.
   */
  verificacionGoogle: '_LIeCeKvyPTaMlVvHADgMcNh6lSfPHNj9-Zp_NeSltI',
  /** Imagen para compartir: public/og.png (se genera con `npm run og`, ver scripts/og/generar.ts). */
  imagen: { ruta: '/og.png', ancho: 1200, alto: 627 },
  /** Lo que muestra la imagen: debe ser lo que da el motor (lo revisa compartir.test.ts). */
  imagenEjemplo: { texto: 'AMORTIGUADOR DELANTERO', clave: '25172003', compat: 93 },
  imagenAlt:
    'CartaPorteGuard: clave sugerida 25172003, Amortiguadores para camiones, con 93 % de compatibilidad. Clasifica, valida y timbra sin sustos.',
  autor: 'David Galavíz García',
  anio: 2026,
  portafolio: 'https://www.davidgalaviz.com',
  github: 'https://github.com/Davix00',
  repositorio: 'https://github.com/Davix00/CartaPorteGuard',
  licencia: 'AGPL-3.0',
} as const;

/** Valores de los marcadores %MARCA_…% de index.html. */
export const MARCADORES_HTML: Readonly<Record<string, string>> = {
  NOMBRE: MARCA.nombre,
  TITULO: MARCA.titulo,
  SUBTITULO: MARCA.subtitulo,
  DESCRIPCION: MARCA.descripcion,
  DESCRIPCION_CORTA: MARCA.descripcionCorta,
  URL: `${MARCA.sitio}/`,
  IMAGEN: `${MARCA.sitio}${MARCA.imagen.ruta}`,
  IMAGEN_ANCHO: String(MARCA.imagen.ancho),
  IMAGEN_ALTO: String(MARCA.imagen.alto),
  IMAGEN_ALT: MARCA.imagenAlt,
  AUTOR: MARCA.autor,
};
