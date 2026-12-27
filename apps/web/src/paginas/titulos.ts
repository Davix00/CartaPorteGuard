/**
 * Título y frase de cada sección (qué haces y qué obtienes) y título del documento de cada pantalla.
 * Los de Artículos son los de la portada: quedan escritos en el HTML del build. Valen para sus dos modos,
 * así el selector no se mueve al cambiar; el título de documento de «Uno por uno» es MARCA.titulo.
 */
import { MARCA } from '../app/marca.ts';
import type { IdPestana, IdSeccion } from '../app/pestanas.ts';

export const TITULOS: Record<IdSeccion, { titulo: string; texto: string }> = {
  articulos: {
    titulo: 'Buscador de claves SAT para Carta Porte 3.1',
    texto: 'Escribe un artículo o sube tu lista y obtén la clave c_ClaveProdServCP de cada mercancía y si se declara como material peligroso.',
  },
  vehiculos: {
    titulo: 'Configurar vehículo para Carta Porte 3.1',
    texto: 'Dinos qué vehículo usas y obtén la configuración, el permiso, el peso y los remolques que van en tu carta porte, con el motivo de cada dato.',
  },
  xml: {
    titulo: 'Validar un XML de Carta Porte 3.1',
    texto: 'Sube tu XML antes de timbrar y te decimos qué está mal, dónde y cómo corregirlo: claves, pesos, material peligroso, vehículo, seguros y operador.',
  },
  reportar: {
    titulo: 'Reportar un error',
    texto: 'Dinos si una clave no es correcta, si un artículo no se clasifica o si un catálogo del SAT ya cambió. Ves lo que se envía antes de enviarlo.',
  },
};

export const DOCUMENTOS: Record<IdPestana, string> = {
  clasificar: MARCA.titulo,
  lista: `Validar lista de claves para Carta Porte 3.1 | ${MARCA.nombre}`,
  xml: `Validar XML de Carta Porte 3.1 | ${MARCA.nombre}`,
  vehiculo: `Configurar vehículo para Carta Porte 3.1 | ${MARCA.nombre}`,
  reportar: `Reportar un error | ${MARCA.nombre}`,
};
