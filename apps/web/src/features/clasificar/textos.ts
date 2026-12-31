/** Textos y constantes compartidos por los componentes de la pestaña. */
import type { Candidato, Resultado } from '@ccp/engine';

/** id del campo de búsqueda (para devolverle el foco). */
export const ID_CAMPO = 'clasificar-descripcion';

/** id del título del resultado principal (recibe el foco al elegir otra clave). */
export const ID_TITULO_RESULTADO = 'clasificar-resultado-titulo';

/** Ejemplos que muestran lo que sabe hacer: diccionario, ortografía, material peligroso. */
export const EJEMPLOS = [
  'COMPRESOR PWR PRO PARA KENWORTH T680',
  'MORTIGUADOR DELANTERO',
  'BOLSA DE AIRE PARA SUSPENSIÓN 1R14',
  'PINTURA EN AEROSOL NEGRO',
  'GUANTE DE NITRILO',
] as const;

/** Búsquedas genéricas para ofrecer cuando no hubo resultados. */
export const PRUEBA_CON = ['VÁLVULA DE FRENO', 'FILTRO DE AIRE', 'MANGUERA DE AIRE', 'BALATA'] as const;

/** Mínimo de letras para clasificar mientras se escribe. */
export const MIN_LETRAS_VIVO = 3;

/** Pausa (ms) después de la última tecla antes de clasificar. */
export const ESPERA_VIVO_MS = 350;

/** Texto del botón que elige otra clave. */
export const USAR_ESTA = 'Usar esta';

/** Su nombre accesible: empieza con el texto visible, para que también funcione al dictarlo por voz (WCAG 2.5.3). */
export const etiquetaUsar = (clave: string, desc: string): string => `${USAR_ESTA} clave: ${clave}, ${desc}. También la confirma para esta descripción`;

/** «Otras claves posibles»: sin la principal ni, si la clave es aproximada, las que ya propone su recuadro. */
export function otrasClaves(r: Pick<Resultado, 'list' | 'producto' | 'aproximada'>, principal: string): Candidato[] {
  const enRecuadro = new Set(r.aproximada ? r.producto?.claves.map((c) => c.clave) : []);
  return r.list.filter((c) => c.code !== principal && !enRecuadro.has(c.code));
}
