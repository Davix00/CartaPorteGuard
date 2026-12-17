/**
 * PUNTO DE EXTENSIÓN — "Segunda opinión de IA" (no implementada en esta etapa).
 *
 * En esta etapa no hay servidor, y la llave de una API de IA nunca debe ir en
 * el navegador. Cuando exista un backend, el flujo del original era:
 *
 * 1. El cliente arma la lista cerrada de candidatas (`api.classify(texto, { limite: 15 })`):
 *    `clave | descripción (palabras similares) | material peligroso | puntaje del motor`.
 * 2. Envía `POST /api/ia/sugerir` con `{ prompt }`. El servidor llama al modelo
 *    con su llave (variables de entorno), limita la tasa por usuario y responde
 *    `{ text }` o 429 (`rate_limited`).
 * 3. El modelo solo puede elegir una clave de esa lista y responde JSON:
 *    `{ clave, confianza, que_es, motivo }`.
 * 4. El cliente DESCARTA cualquier clave que no esté en la lista y lo dice
 *    ("propuso una clave fuera de las candidatas").
 *
 * Para conectarlo:
 * - Implementa `ProveedorSegundaOpinion` (p. ej. con `fetch` al endpoint).
 * - En `ResultadoPrincipal.tsx`, junto a "Copiar clave", muestra un botón
 *   "Segunda opinión" solo si hay proveedor; el resultado va en un `Callout`
 *   `tone="info"` debajo de las acciones, y "Usar esta clave" llama a
 *   `onElegir(clave)` (la misma función que usa "Otras claves posibles").
 * - Sin resultados del motor, el original preguntaba igual pero sin lista,
 *   solo para que la IA explicara qué pieza es y cómo buscarla.
 */
import type { Candidato } from '@ccp/engine';

export interface OpinionIa {
  /** Clave elegida de la lista cerrada, o `''` si ninguna aplica. */
  clave: string;
  /** 0–100 según el modelo. */
  confianza: number;
  /** Qué pieza es, en una frase. */
  queEs: string;
  /** Por qué esa clave, en una o dos frases. */
  motivo: string;
}

export interface ProveedorSegundaOpinion {
  /**
   * Pide la opinión para `texto` con la lista cerrada `candidatas`.
   * Debe rechazar con `{ code: 'rate_limited' }` si el servidor responde 429.
   */
  opinar(texto: string, candidatas: readonly Candidato[], signal?: AbortSignal): Promise<OpinionIa>;
}
