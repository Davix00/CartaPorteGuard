/**
 * Por dónde sale un reporte. La pantalla solo conoce esta interfaz.
 *
 * Publicada, la app usa la función /api/reportar (apps/web/api/reportar.ts), que lo manda por correo.
 * En desarrollo usa una simulada, que no sale a la red y lo dice en pantalla.
 */
export type ResultadoEnvio =
  | { estado: 'enviado' }
  /** Demasiados reportes desde aquí; `minutos` es lo que falta para volver a intentar, si se sabe. */
  | { estado: 'limite'; minutos?: number }
  /** Se acabaron los reportes que se pueden recibir por hoy (o por el mes, sin `minutos`). */
  | { estado: 'cupo'; minutos?: number }
  /** El sitio no tiene configurado el correo. */
  | { estado: 'no-disponible' }
  | { estado: 'fallo' };

export interface Envio {
  /** El reporte, tal como lo vio la persona. */
  texto: string;
  /** Campo oculto del formulario: solo lo llena un programa. */
  sitio: string;
  /** Cuánto lleva abierto el formulario. */
  ms: number;
}

export interface Entrega {
  /** `true` si no envía nada (desarrollo y pruebas). */
  simulada?: boolean;
  enviar(envio: Envio, signal: AbortSignal): Promise<ResultadoEnvio>;
}

const esperar = (ms: number, signal: AbortSignal) =>
  new Promise<void>((listo, falla) => {
    const t = setTimeout(listo, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      falla(new Error('Cancelado'));
    });
  });

/** Entrega de mentira: espera un momento y responde lo que se le pida. */
export function entregaSimulada(resultado: ResultadoEnvio = { estado: 'enviado' }, demora = 700): Entrega {
  return {
    simulada: true,
    enviar: (_envio, signal) => esperar(demora, signal).then(() => resultado),
  };
}

/** Lo que la función pide como mínimo entre abrir el formulario y enviarlo. */
export const MINIMO_MS = 3000;

export const entregaHttp: Entrega = {
  async enviar({ texto, sitio, ms }, signal) {
    // Un reporte ya lleno se puede enviar en dos clics: se espera lo que falte en vez de rechazarlo.
    if (ms < MINIMO_MS) await esperar(MINIMO_MS - ms, signal);
    const r = await fetch('/api/reportar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texto, sitio, ms: Math.max(ms, MINIMO_MS) }),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal,
    });
    const d = ((await r.json().catch(() => null)) ?? {}) as { ok?: unknown; error?: unknown; minutos?: unknown };
    // `ok` en el cuerpo: un 200 con otra página (un proxy, un portal de red) no es un envío.
    if (r.ok) return { estado: d.ok === true ? 'enviado' : 'fallo' };
    if (r.status === 429) {
      const minutos = typeof d.minutos === 'number' && d.minutos > 0 ? { minutos: d.minutos } : {};
      return { estado: d.error === 'cupo' ? 'cupo' : 'limite', ...minutos };
    }
    // 404: el sitio se publicó en otro servidor, sin la función.
    return { estado: r.status === 503 || r.status === 404 ? 'no-disponible' : 'fallo' };
  },
};

/** En desarrollo, `?entrega=fallo`, `limite`, `cupo` o `no-disponible` muestran esos estados. */
function deDesarrollo(): Entrega {
  const pedido = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('entrega');
  switch (pedido) {
    case 'limite':
      return entregaSimulada({ estado: 'limite', minutos: 15 });
    case 'cupo':
      return entregaSimulada({ estado: 'cupo', minutos: 400 });
    case 'fallo':
    case 'no-disponible':
      return entregaSimulada({ estado: pedido });
    default:
      return entregaSimulada();
  }
}

export const ENTREGA: Entrega = import.meta.env.DEV ? deDesarrollo() : entregaHttp;
