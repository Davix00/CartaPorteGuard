/**
 * Genera el HTML de las páginas estáticas y el de la portada. Lo carga
 * scripts/paginas/plugin.ts durante el build (y en `npm run dev`); no viaja en la app.
 */
import type { FilaCatalogo } from '@ccp/engine';
import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from '../App.tsx';
import { MARCA } from '../app/marca.ts';
import { ToastProvider } from '../ui/index.ts';
import { CatalogoProvider } from '../worker/index.ts';
import { CONTENIDO } from './cargas.ts';
import { Catalogo } from './catalogo.tsx';
import { GuiaCatalogo, GuiaClave, GuiaPeligroso, GuiaXml, IndiceClaves, PREGUNTAS_CLAVE } from './guias.tsx';
import { PaginaCarga } from './PaginaCarga.tsx';
import type { Miga } from './Plantilla.tsx';
import { CARGAS, GUIAS, RUTA_CLAVES, rutaCarga } from './rutas.ts';

export interface PaginaEstatica {
  ruta: string;
  titulo: string;
  descripcion: string;
  cuerpo: string;
  jsonLd: unknown[];
}

const INICIO: Miga = { nombre: 'Inicio', ruta: '/' };
const url = (ruta: string) => `${MARCA.sitio}${ruta}`;

function migasLd(migas: readonly Miga[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: migas.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m.nombre, item: url(m.ruta) })),
  };
}

export function paginas(filas: readonly FilaCatalogo[]): PaginaEstatica[] {
  const cat = new Catalogo(filas);
  const pagina = (titulo: string, descripcion: string, migas: Miga[], nodo: ReactNode, extra: unknown[] = []): PaginaEstatica => ({
    ruta: migas.at(-1)!.ruta,
    titulo,
    descripcion,
    cuerpo: renderToStaticMarkup(nodo),
    jsonLd: [migasLd(migas), ...extra],
  });
  const migaClaves: Miga = { nombre: 'Claves por mercancía', ruta: RUTA_CLAVES };
  const m = (g: { nombre: string; ruta: string }): Miga[] => [INICIO, { nombre: g.nombre, ruta: g.ruta }];

  return [
    pagina(
      'Clave SAT para Carta Porte 3.1: cómo elegirla',
      'Qué clave va en BienesTransp, cómo elegirla paso a paso y en qué se distingue c_ClaveProdServCP de c_ClaveProdServ. Con fuentes del SAT.',
      m(GUIAS.clave),
      <GuiaClave cat={cat} migas={m(GUIAS.clave)} />,
      [
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: PREGUNTAS_CLAVE.map((p) => ({ '@type': 'Question', name: p.pregunta, acceptedAnswer: { '@type': 'Answer', text: p.respuesta } })),
        },
      ],
    ),
    pagina(
      'Catálogo c_ClaveProdServCP de Carta Porte 3.1',
      'Cómo está organizado el catálogo de productos de Carta Porte 3.1: segmentos, número de claves y cuántas piden declarar material peligroso.',
      m(GUIAS.catalogo),
      <GuiaCatalogo cat={cat} migas={m(GUIAS.catalogo)} />,
    ),
    pagina(
      'Validar XML de Carta Porte 3.1 antes de timbrar',
      'Revisa tu XML de Carta Porte en el navegador: claves, pesos, material peligroso (CP155), seguros, remolques y operador, con la corrección de cada error.',
      m(GUIAS.xml),
      <GuiaXml cat={cat} migas={m(GUIAS.xml)} />,
    ),
    pagina(
      'Material peligroso en Carta Porte 3.1: 0, 1 y 0,1',
      'Cuándo se declara material peligroso en Carta Porte, qué significan 0, 1 y 0,1 en el catálogo del SAT y qué datos pide el XML si la respuesta es Sí.',
      m(GUIAS.peligroso),
      <GuiaPeligroso cat={cat} migas={m(GUIAS.peligroso)} />,
    ),
    pagina(
      'Claves SAT para Carta Porte por tipo de mercancía',
      'Claves c_ClaveProdServCP por tipo de mercancía: cemento, acero, alimentos, refacciones, muebles, ropa, químicos, combustibles y más.',
      [INICIO, migaClaves],
      <IndiceClaves cat={cat} migas={[INICIO, migaClaves]} />,
    ),
    ...CARGAS.map(([slug, nombre]) => {
      const migas = [INICIO, migaClaves, { nombre, ruta: rutaCarga(slug) }];
      const c = CONTENIDO[slug];
      return pagina(c.titulo, c.descripcion, migas, <PaginaCarga slug={slug} migas={migas} cat={cat} />);
    }),
  ];
}

/**
 * La app como se ve al abrirla por primera vez (catálogo cargando, Artículos, uno por uno). El
 * navegador la muestra de inmediato y main.tsx la sustituye por la app viva en un solo paso.
 */
export function portada(): string {
  const estado = { estado: 'cargando', etapa: 'descargando', recibidos: 0, total: 0 } as const;
  const confirmaciones = { cargadas: false, total: 0, version: 0, persistente: true, sinClaveVigente: 0 };
  const cliente = { suscribir: () => () => {}, obtenerEstado: () => estado, obtenerConfirmaciones: () => confirmaciones };
  return renderToStaticMarkup(
    <MotionConfig reducedMotion="user">
      <CatalogoProvider cliente={cliente as unknown as Parameters<typeof CatalogoProvider>[0]['cliente'] & object}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </CatalogoProvider>
    </MotionConfig>,
  );
}

export const JSON_LD_PORTADA: unknown[] = [
  { '@context': 'https://schema.org', '@type': 'WebSite', name: MARCA.nombre, url: url('/'), inLanguage: 'es-MX' },
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: MARCA.nombre,
    url: url('/'),
    description: MARCA.descripcion,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Navegador web',
    inLanguage: 'es-MX',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'MXN' },
    author: { '@type': 'Person', name: MARCA.autor, url: MARCA.portafolio },
  },
];
