/**
 * Título de la página y del documento según la pestaña. El de «Clasificar» es el de la portada: es el que
 * queda escrito en el HTML del build, y su título de documento es MARCA.titulo.
 */
import { MARCA } from '../app/marca.ts';
import type { IdPestana } from '../app/pestanas.ts';

export const TITULOS: Record<IdPestana, { titulo: string; texto: string; documento: string }> = {
  clasificar: {
    titulo: 'Buscador de claves SAT para Carta Porte 3.1',
    texto: 'Encuentra la clave c_ClaveProdServCP de tu mercancía, revisa listas completas y valida tu XML antes de timbrar.',
    documento: MARCA.titulo,
  },
  lista: {
    titulo: 'Validar una lista de claves para Carta Porte 3.1',
    texto: 'Sube tu Excel o CSV y revisa la clave de cada artículo.',
    documento: `Validar lista de claves para Carta Porte 3.1 | ${MARCA.nombre}`,
  },
  xml: {
    titulo: 'Validar un XML de Carta Porte 3.1',
    texto: 'Revisa mercancías, pesos, seguros, vehículo y operador antes de timbrar.',
    documento: `Validar XML de Carta Porte 3.1 | ${MARCA.nombre}`,
  },
  vehiculo: {
    titulo: 'Configurar vehículo para Carta Porte 3.1',
    texto: 'Configuración, permiso, peso, placas, remolques y seguro, con el motivo de cada dato.',
    documento: `Configurar vehículo para Carta Porte 3.1 | ${MARCA.nombre}`,
  },
};
