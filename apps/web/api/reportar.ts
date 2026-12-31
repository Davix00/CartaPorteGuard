/**
 * POST /api/reportar: manda por correo, con Resend, lo que una persona revisó y decidió enviar: un reporte
 * de error o la clave que encontró para un artículo (un aporte). No guarda nada. Función de Vercel (Node);
 * ver features/reportar/README.md y features/aportar/README.md.
 *
 * Es un solo archivo sin importaciones a propósito: así no depende de cómo Vercel resuelva las rutas
 * `.ts` del resto de la app. Los límites que comparte con el formulario los compara servidor.test.ts.
 *
 * Variables (solo en el servidor): RESEND_API_KEY, REPORT_EMAIL_TO y, opcional, REPORT_EMAIL_FROM.
 */
const REMITENTE = 'CartaPorteGuard <onboarding@resend.dev>';
const RESEND = 'https://api.resend.com/emails';
/** Lo único que el correo carga de fuera, y del mismo sitio. */
const LOGO = 'https://cartaporteguard.davidgalaviz.com/apple-touch-icon.png';

const MINIMO_TEXTO = 10;
const MAXIMO_TEXTO = 3000;
const MAXIMO_CUERPO = 16_384;
/** Nadie llena y revisa un reporte más rápido; el formulario espera lo que falte. */
const MINIMO_MS = 3000;
const ESPERA_RESEND_MS = 10_000;

const VENTANA_MS = 60 * 60_000;
const MAXIMO_POR_VENTANA = 5;

/**
 * Envíos recientes por dirección IP, solo en la memoria de esta instancia: se pierden al apagarse y
 * otra instancia u otra región lleva su propia cuenta. Frena repeticiones, no un ataque repartido.
 */
const recientes = new Map<string, number[]>();

type Falla = 'metodo' | 'origen' | 'formato' | 'tamano' | 'datos' | 'limite' | 'cupo' | 'no-disponible' | 'fallo';

const responder = (status: number, cuerpo: { ok: true } | { error: Falla; minutos?: number }, extra: Record<string, string> = {}) =>
  Response.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra } });

const frenar = (error: 'limite' | 'cupo', minutos?: number) =>
  responder(429, { error, ...(minutos ? { minutos } : {}) }, minutos ? { 'Retry-After': String(minutos * 60) } : {});

/** El navegador siempre manda `Origin` en un POST; debe ser el mismo sitio que recibe. */
function mismoOrigen(req: Request): boolean {
  const sitio = req.headers.get('sec-fetch-site');
  if (sitio && sitio !== 'same-origin') return false;
  try {
    return new URL(req.headers.get('origin') ?? '').host === req.headers.get('host');
  } catch {
    return false;
  }
}

/** Lee el cuerpo sin pasar del máximo, diga lo que diga `Content-Length`. */
async function leerCuerpo(req: Request): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > MAXIMO_CUERPO) return null;
  const lector = req.body?.getReader();
  if (!lector) return '';
  const partes: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return Buffer.concat(partes).toString('utf8');
    n += value.length;
    if (n > MAXIMO_CUERPO) {
      await lector.cancel();
      return null;
    }
    partes.push(value);
  }
}

/**
 * Un aporte son siempre estas siete líneas, en este orden: así se pueden juntar varios correos y leerlos con
 * `npm run aportes`. Lo arma features/aportar/aporte.ts. Si la clave existe lo dice el catálogo, que aquí no está.
 */
const APORTE = new RegExp(
  [
    '^Aporte de clave: formato 1',
    'Descripción: (?<descripcion>.{3,300})',
    'Clave elegida: [0-9]{8}',
    'Clave que sugería: (?:[0-9]{8}|ninguna)',
    'Motivo: (?:no reconocido|muy general|aproximada|dudosa)',
    'Versión del motor: [^\\s].{0,99}',
    'Versión de los catálogos: [^\\s].{0,299}$',
  ].join('\n'),
  'u',
);
const esAporte = (texto: string) => /^aporte de clave\b/i.test(texto);

function aporteValido(texto: string): boolean {
  const descripcion = APORTE.exec(texto)?.groups?.['descripcion'];
  if (!descripcion || /^\s|\s$|[\p{Cc}\p{Cf}]/u.test(descripcion)) return false;
  // Ni vacía ni con puros signos o puros datos quitados.
  const util = descripcion.replaceAll('[dato quitado]', '');
  return /\p{L}/u.test(util) && (util.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 3;
}

/** El texto del reporte, limpio, o `null` si la petición no viene del formulario. */
function leerReporte(cuerpo: string): string | null {
  let d: unknown;
  try {
    d = JSON.parse(cuerpo);
  } catch {
    return null;
  }
  if (typeof d !== 'object' || d === null || Object.keys(d).sort().join() !== 'ms,sitio,texto') return null;
  const { texto, sitio, ms } = d as Record<string, unknown>;
  if (sitio !== '' || typeof ms !== 'number' || !(ms >= MINIMO_MS) || typeof texto !== 'string' || texto.length > MAXIMO_TEXTO) return null;
  // Sin caracteres de control, salvo saltos de línea y tabuladores.
  const limpio = texto.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim();
  if (limpio.length < MINIMO_TEXTO || (esAporte(limpio) && !aporteValido(limpio))) return null;
  return limpio;
}

/** Asunto en una línea y corto. Sale del propio texto, para que nada viaje sin que la persona lo vea. */
function asunto(texto: string): string {
  const linea = (nombre: string) => new RegExp(`^${nombre}: ([^\n]+)$`, 'm').exec(texto)?.[1];
  const tipo = linea('Reporte') ?? '';
  const [corto, detalle] = esAporte(texto)
    ? ['Aporte', `${linea('Clave elegida')} · ${linea('Descripción')}`]
    : tipo.startsWith('No clasifica')
      ? ['No clasifica', linea('Descripción')]
      : tipo.startsWith('Catálogo')
        ? ['Catálogo', linea('Clave o valor')]
        : ['Otro', linea('Comentario')];
  const limpio = (detalle ?? 'sin detalle').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim();
  const letras = [...limpio];
  return `[CartaPorteGuard] ${corto}: ${letras.length > 60 ? `${letras.slice(0, 59).join('').trimEnd()}…` : limpio}`;
}

/** Lo que escribió la persona entra al HTML solo como texto: nunca como etiqueta, atributo, enlace o imagen. */
const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * El mismo texto con el logo arriba. Cada línea es un `<div>` y no una celda: al copiar el correo y pegarlo como
 * texto queda igual que `text`, y `npm run aportes` lo lee. El estilo va en línea y casi todo en el contenedor,
 * porque Gmail quita las hojas de estilo y corta los correos de más de 102 KB. Colores del tema claro de DESIGN.md.
 */
function html(texto: string): string {
  const lineas = texto.split('\n').map((linea) => {
    if (!linea) return '<div><br></div>';
    const [, etiqueta, valor] = /^([^:]{1,40}:)( .*)$/.exec(linea) ?? [];
    return etiqueta && valor ? `<div><span style="color:#53585b">${escapar(etiqueta)}</span>${escapar(valor)}</div>` : `<div>${escapar(linea)}</div>`;
  });
  return [
    '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CartaPorteGuard</title></head>',
    '<body style="margin:0;padding:0;background-color:#f6f7eb">',
    `<div style="padding:16px 12px;background-color:#f6f7eb;color:#393e41;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px">`,
    '<div style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e0e1d4;border-radius:12px">',
    '<div style="padding:16px 20px;border-bottom:1px solid #e0e1d4">',
    `<img src="${LOGO}" width="44" height="44" alt="Logo" style="display:inline-block;width:44px;height:44px;margin-right:12px;border:0;border-radius:10px;vertical-align:middle;font-size:12px;color:#53585b">`,
    '<div style="display:inline-block;vertical-align:middle">',
    '<div style="font-size:18px;font-weight:600">CartaPorte<span style="color:#c03a25">Guard</span></div>',
    `<div style="font-size:14px;line-height:20px;color:#53585b">${esAporte(texto) ? 'Aporte' : 'Reporte'}</div>`,
    '</div></div>',
    `<div style="padding:16px 20px;white-space:pre-wrap;overflow-wrap:break-word;word-break:break-word">${lineas.join('')}</div>`,
    '</div></div></body></html>',
  ].join('');
}

/** Cuenta un envío de esta dirección. Devuelve los minutos que faltan si ya no puede, o cómo descontarlo. */
function contar(ip: string, ahora: number): number | (() => void) {
  for (const [k, ts] of recientes) if (ahora - (ts.at(-1) ?? 0) >= VENTANA_MS) recientes.delete(k);
  const previos = (recientes.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  const primero = previos[0];
  if (primero !== undefined && previos.length >= MAXIMO_POR_VENTANA) return Math.ceil((primero + VENTANA_MS - ahora) / 60_000);
  previos.push(ahora);
  recientes.set(ip, previos);
  return () => {
    const i = previos.indexOf(ahora);
    if (i >= 0) previos.splice(i, 1);
  };
}

/** Lo mismo enviado dos veces (un reintento tras perder la respuesta) llega en un solo correo. */
async function llave(correo: string): Promise<string> {
  return Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(correo))).toString('hex');
}

/** Minutos hasta la medianoche UTC, cuando Resend renueva el cupo diario. */
const minutosDeCupo = (ahora: number) => Math.ceil((86_400_000 - (ahora % 86_400_000)) / 60_000);

async function enviar(texto: string, clave: string, para: string): Promise<Response> {
  const correo = JSON.stringify({ from: process.env.REPORT_EMAIL_FROM?.trim() || REMITENTE, to: [para], subject: asunto(texto), text: texto, html: html(texto) });
  let status = 0;
  let nombre = '';
  try {
    const r = await fetch(RESEND, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json', 'User-Agent': 'CartaPorteGuard/1.0', 'Idempotency-Key': await llave(correo) },
      body: correo,
      redirect: 'error',
      signal: AbortSignal.timeout(ESPERA_RESEND_MS),
    });
    if (r.ok) return responder(200, { ok: true });
    status = r.status;
    const e = ((await r.json().catch(() => null)) ?? {}) as { name?: unknown };
    if (typeof e.name === 'string' && /^[a-z_]{1,40}$/.test(e.name)) nombre = e.name;
  } catch {
    // sin red, sin respuesta a tiempo o una redirección
  }
  // Solo el código: el mensaje de Resend puede traer la dirección de la cuenta.
  console.error(`Resend no aceptó el reporte: ${status} ${nombre}`.trim());
  if (nombre === 'daily_quota_exceeded') return frenar('cupo', minutosDeCupo(Date.now()));
  if (nombre === 'monthly_quota_exceeded') return frenar('cupo');
  if (status === 429) return frenar('limite', 1);
  return responder(502, { error: 'fallo' });
}

async function atender(req: Request): Promise<Response> {
  if (req.method !== 'POST') return responder(405, { error: 'metodo' }, { Allow: 'POST' });
  if (!mismoOrigen(req)) return responder(403, { error: 'origen' });
  if (!/^application\/json\s*(;|$)/i.test(req.headers.get('content-type') ?? '')) return responder(415, { error: 'formato' });

  const clave = process.env.RESEND_API_KEY?.trim();
  const para = process.env.REPORT_EMAIL_TO?.trim();
  if (!clave || !para) return responder(503, { error: 'no-disponible' });

  const cuerpo = await leerCuerpo(req);
  if (cuerpo === null) return responder(413, { error: 'tamano' });
  const texto = leerReporte(cuerpo);
  if (texto === null) return responder(400, { error: 'datos' });

  // Vercel escribe este encabezado con la dirección real y descarta el que mande el cliente.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'desconocida';
  const cuenta = contar(ip, Date.now());
  if (typeof cuenta === 'number') return frenar('limite', cuenta);

  const r = await enviar(texto, clave, para);
  if (!r.ok) cuenta(); // lo que no llegó no gasta su límite
  return r;
}

export default {
  async fetch(req: Request): Promise<Response> {
    try {
      return await atender(req);
    } catch {
      console.error('No se pudo atender el reporte');
      return responder(500, { error: 'fallo' });
    }
  },
};
