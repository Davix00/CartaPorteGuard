/** La función /api/reportar y el cliente que la llama, con un Resend de mentira: aquí nada sale a la red. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Funcion from '../../../api/reportar.ts';
import { componer as componerAporte, MOTIVOS, type Motivo } from '../aportar/aporte.ts';
import { leerAportes } from '../../../../../packages/engine/scripts/aportes.ts';
import { entregaHttp, MINIMO_MS } from './entrega.ts';
import { componer, errorTexto, MAXIMO, VACIO } from './reporte.ts';

const SITIO = 'https://sitio.ejemplo';
const CLAVE = 're_clave_de_mentira';
const PARA = 'destino@ejemplo.com';
const V = { herramienta: '0.1.0', catalogos: 'v1.0' };
const TEXTO = componer({ ...VACIO, descripcion: 'BALATA DE PRUEBA', dada: '25172003' }, V);

let funcion: typeof Funcion;
const resend = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const registro = vi.spyOn(console, 'error');
const responde = (status: number, cuerpo: unknown) => resend.mockImplementation(() => Promise.resolve(Response.json(cuerpo, { status })));

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 0, 15, 18) });
  vi.stubEnv('RESEND_API_KEY', CLAVE);
  vi.stubEnv('REPORT_EMAIL_TO', PARA);
  vi.stubEnv('REPORT_EMAIL_FROM', undefined);
  vi.stubGlobal('fetch', resend);
  resend.mockReset();
  registro.mockReset().mockImplementation(() => {});
  responde(200, { id: 'x' });
  vi.resetModules(); // memoria limpia: como una instancia recién encendida
  funcion = (await import('../../../api/reportar.ts')).default;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

interface Cambios {
  metodo?: string;
  encabezados?: Record<string, string>;
  cuerpo?: string;
  datos?: Record<string, unknown>;
  ip?: string;
}
function pedir({ metodo = 'POST', encabezados = {}, cuerpo, datos = {}, ip = '192.0.2.1' }: Cambios = {}) {
  const headers = new Headers({ host: 'sitio.ejemplo', origin: SITIO, 'content-type': 'application/json', 'x-forwarded-for': ip });
  for (const [k, v] of Object.entries(encabezados)) if (v) headers.set(k, v); else headers.delete(k);
  const body = cuerpo ?? JSON.stringify({ texto: TEXTO, sitio: '', ms: 9000, ...datos });
  return funcion.fetch(new Request(`${SITIO}/api/reportar`, { method: metodo, headers, ...(metodo === 'GET' ? {} : { body }) }));
}
const correo = () => JSON.parse(String(resend.mock.calls.at(-1)?.[1].body)) as { from: string; to: string[]; subject: string; text: string; html: string };
/** Lo que queda al copiar el correo y pegarlo como texto: un renglón por bloque. */
const visible = (html: string) =>
  html
    .replace(/^.*?<body[^>]*>/s, '')
    .replace(/<div><br><\/div>/g, '\n')
    .replace(/(<\/div>)+/g, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .trim();
/** Las etiquetas del correo, sin sus atributos. */
const etiquetas = (html: string) => [...new Set([...html.matchAll(/<([a-z]+)/g)].map((m) => m[1]))].sort();

describe('un reporte bueno', () => {
  it('sale al destino configurado y sin la dirección de quien reporta', async () => {
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(resend).toHaveBeenCalledOnce();
    const [url, init] = resend.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers).toMatchObject({ Authorization: `Bearer ${CLAVE}`, 'User-Agent': expect.any(String), 'Idempotency-Key': expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(correo()).toEqual({
      from: 'CartaPorteGuard <onboarding@resend.dev>',
      to: [PARA],
      subject: '[CartaPorteGuard] No clasifica: BALATA DE PRUEBA',
      text: TEXTO,
      html: expect.stringContaining('BALATA DE PRUEBA'),
    });
    expect(JSON.stringify(resend.mock.calls)).not.toContain('192.0.2.1');
  });

  it('el remitente se puede cambiar', async () => {
    vi.stubEnv('REPORT_EMAIL_FROM', 'Avisos <avisos@ejemplo.com>');
    await pedir();
    expect(correo().from).toBe('Avisos <avisos@ejemplo.com>');
  });

  it.each([
    [componer({ ...VACIO, tipo: 'catalogo', catalogo: 'c_TipoPermiso', valor: 'TPAF99', problema: 'falta' }, V), 'Catálogo: TPAF99'],
    [componer({ ...VACIO, tipo: 'otro', comentario: 'No abre\nel Excel' }, V), 'Otro: No abre'],
    ['Un texto que la persona cambió por completo', 'Otro: sin detalle'],
    [`Reporte: No clasifica\nDescripción: ${'Ñ'.repeat(200)}`, `No clasifica: ${'Ñ'.repeat(59)}…`],
    ['Reporte: No clasifica\nDescripción: A\u2028Bcc: x@ejemplo.com\u202e\u0007 B', 'No clasifica: A Bcc: x@ejemplo.com B'],
  ])('asunto en una línea, corto y limpio (%#)', async (texto, esperado) => {
    await pedir({ datos: { texto } });
    expect(correo().subject).toBe(`[CartaPorteGuard] ${esperado}`);
  });

  it('un reintento del mismo texto lleva la misma llave; otro texto, otra', async () => {
    for (const texto of [TEXTO, TEXTO, `${TEXTO}.`]) await pedir({ datos: { texto } });
    const [a, b, c] = resend.mock.calls.map(([, i]) => (i.headers as Record<string, string>)['Idempotency-Key']);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });
});

describe('un aporte', () => {
  const APORTE = componerAporte('ZORBITRAN DE PRUEBA', '40151500', { sugerida: '', motivo: 'no-reconocido' }, V);

  it('llega tal cual, con su asunto', async () => {
    expect((await pedir({ datos: { texto: APORTE } })).status).toBe(200);
    expect(correo()).toMatchObject({ to: [PARA], subject: '[CartaPorteGuard] Aporte: 40151500 · ZORBITRAN DE PRUEBA', text: APORTE });
  });

  it.each(Object.keys(MOTIVOS) as Motivo[])('acepta el motivo %s y la descripción más larga', async (motivo) => {
    const texto = componerAporte('Ñ'.repeat(300), '40151500', { sugerida: '25171708', motivo }, V);
    expect((await pedir({ datos: { texto } })).status).toBe(200);
  });

  it.each<[string, string, string]>([
    ['descripción vacía', 'ZORBITRAN DE PRUEBA', ''],
    ['descripción con puros espacios', 'ZORBITRAN DE PRUEBA', '      '],
    ['descripción con espacios raros', 'ZORBITRAN DE PRUEBA', '\u00a0\u2003\u00a0\u3000'],
    ['descripción con puros invisibles', 'ZORBITRAN DE PRUEBA', '\u200b\u200b\u200b\u200b'],
    ['descripción con puros signos', 'ZORBITRAN DE PRUEBA', '.....'],
    ['descripción con puros datos quitados', 'ZORBITRAN DE PRUEBA', '[dato quitado] [dato quitado]'],
    ['descripción muy larga', 'ZORBITRAN DE PRUEBA', 'Ñ'.repeat(301)],
    ['descripción en dos renglones', 'ZORBITRAN DE PRUEBA', 'ZORBITRAN\nDE PRUEBA'],
    ['clave vacía', '40151500', ''],
    ['clave con puros espacios', '40151500', '        '],
    ['clave de 7 dígitos', '40151500', '4015150'],
    ['clave de 9 dígitos', '40151500', '401515000'],
    ['clave con letras', '40151500', '4015150O'],
    ['clave con dígitos de otro alfabeto', '40151500', '٤٠١٥١٥٠٠'],
    ['sugerida inventada', 'ninguna', 'no sé'],
    ['motivo desconocido', 'no reconocido', 'porque sí'],
    ['otro formato', 'formato 1', 'formato 2'],
    ['un renglón de más', 'Versión del motor', 'Comentario: hola\nVersión del motor'],
    ['otro encabezado parecido', 'Aporte de clave', 'APORTE DE CLAVE'],
    ['sin la versión de los catálogos', `Versión de los catálogos: ${V.catalogos}`, ''],
  ])('no acepta: %s', async (_, de, a) => {
    expect(APORTE).toContain(de);
    const r = await pedir({ datos: { texto: APORTE.replace(de, a) } });
    expect([r.status, await r.json()]).toEqual([400, { error: 'datos' }]);
    expect(resend).not.toHaveBeenCalled();
  });

  it('comparte el límite por hora con los reportes', async () => {
    for (let i = 0; i < 5; i++) await pedir({ datos: { texto: i % 2 ? APORTE : TEXTO } });
    expect((await pedir({ datos: { texto: APORTE } })).status).toBe(429);
  });
});

describe('el correo con logo', () => {
  const V2 = { herramienta: '0.1.0 (abc1234)', catalogos: 'c_ClaveProdServCP v1.0, datos "x"' };
  const MALO = `<img src=x onerror="alert(1)"> <a href='https://malo.ejemplo'>gratis</a> </div><script>x</script> &lt;b&gt; & "' style=`;
  const aporte = (d: string, clave = '40151500') => componerAporte(d, clave, { sugerida: '', motivo: 'no-reconocido' }, V2);
  const reporte = componer({ ...VACIO, descripcion: MALO, dada: '25172003', comentario: `Primera  línea: con   espacios\n\n\t${MALO}\nhttps://malo.ejemplo` }, V2);
  const enviado = async (texto: string) => {
    expect((await pedir({ datos: { texto } })).status).toBe(200);
    return correo();
  };

  it.each([
    ['Aporte', aporte('ZORBITRAN DE PRUEBA')],
    ['Aporte', aporte(MALO)],
    ['Reporte', TEXTO],
    ['Reporte', reporte],
    ['Reporte', 'Un texto que la persona cambió por completo'],
  ])('%s: el mismo texto, completo y en orden, bajo el encabezado (%#)', async (tipo, texto) => {
    const c = await enviado(texto);
    expect(c.text).toBe(texto);
    expect(visible(c.html)).toBe(`CartaPorteGuard\n${tipo}\n${texto}`);
  });

  it.each([
    ['la descripción de un aporte', aporte(MALO)],
    ['la descripción y el comentario de un reporte', reporte],
    ['el texto cambiado por completo', `${MALO}: ${MALO}`],
  ])('lo escrito en %s no agrega etiquetas, enlaces ni imágenes', async (_, texto) => {
    const { html } = await enviado(texto);
    const { html: limpio } = await enviado(TEXTO);
    expect(etiquetas(html).filter((e) => !etiquetas(limpio).includes(e))).toEqual([]);
    expect(html.match(/<img /g)).toHaveLength(1);
    expect(html).not.toMatch(/<(a|script|table)\b|<[^>]*(href|onerror)/);
    // De lo escrito no queda ningún signo que abra o cierre algo.
    const datos = html.slice(html.indexOf('white-space:pre-wrap')).replace(/<\/?(div|br|body|html|span)( style="color:#53585b")?>/g, '');
    expect(datos.slice(datos.indexOf('>') + 1)).not.toMatch(/[<>"']/);
  });

  it('solo carga el logo, con medidas y texto alternativo', async () => {
    const { html } = await enviado(TEXTO);
    expect(html.match(/https?:[^"')\s]+/g)).toEqual(['https://cartaporteguard.davidgalaviz.com/apple-touch-icon.png']);
    expect(html).toMatch(/<img [^>]*width="44" height="44" alt="Logo"/);
    expect(html).not.toMatch(/<(style|link|script)|url\(|@import/);
  });

  it('`npm run aportes` lee lo pegado igual que el texto, también con varios correos juntos', async () => {
    const textos = [aporte('ZORBITRAN DE PRUEBA'), aporte(MALO, '25171708'), TEXTO, aporte('OTRO ZORBITRAN')];
    const pegados: string[] = [];
    for (const t of textos) pegados.push(visible((await enviado(t)).html));
    const leido = leerAportes(pegados.join('\n'));
    expect(leido).toEqual(leerAportes(textos.join('\n')));
    expect(leido.aportes).toHaveLength(3);
    expect(leido.aportes[1]).toMatchObject({ descripcion: MALO, clave: '25171708' });
    expect(leido.incompletos).toEqual([]);
  });

  it.each(['"'.repeat(MAXIMO.texto), 'a: b\n'.repeat(MAXIMO.texto / 5), `a${'\n'.repeat(MAXIMO.texto - 10)}bcdefghi`])('el más largo no llega al tamaño en que Gmail lo corta (%#)', async (texto) => {
    expect(Buffer.byteLength((await enviado(texto)).html)).toBeLessThan(90_000);
  });
});

describe('no llega a Resend', () => {
  it.each<[string, Cambios, number]>([
    ['otro método', { metodo: 'GET' }, 405],
    ['otro sitio', { encabezados: { origin: 'https://otro.ejemplo' } }, 403],
    ['sin Origin', { encabezados: { origin: '' } }, 403],
    ['Origin nulo', { encabezados: { origin: 'null' } }, 403],
    ['petición cruzada según el navegador', { encabezados: { 'sec-fetch-site': 'cross-site' } }, 403],
    ['un formulario', { encabezados: { 'content-type': 'text/plain' } }, 415],
    ['cuerpo enorme', { cuerpo: JSON.stringify({ texto: 'x'.repeat(20_000), sitio: '', ms: 9000 }) }, 413],
    ['JSON roto', { cuerpo: '{' }, 400],
    ['JSON que no es un objeto', { cuerpo: 'null' }, 400],
    ['campos de más', { datos: { para: 'x@ejemplo.com' } }, 400],
    ['texto que no es texto', { datos: { texto: ['x'] } }, 400],
    ['texto vacío', { datos: { texto: ' \u0000\u0001          ' } }, 400],
    ['texto muy largo', { datos: { texto: 'x'.repeat(MAXIMO.texto + 1) } }, 400],
    ['campo oculto lleno', { datos: { sitio: 'https://spam.ejemplo' } }, 400],
    ['demasiado rápido', { datos: { ms: MINIMO_MS - 1 } }, 400],
    ['tiempo que no es número', { datos: { ms: '9000' } }, 400],
  ])('%s', async (_, cambios, status) => {
    const r = await pedir(cambios);
    expect(r.status).toBe(status);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(resend).not.toHaveBeenCalled();
  });

  it.each(['RESEND_API_KEY', 'REPORT_EMAIL_TO'])('sin %s responde que no está disponible', async (variable) => {
    vi.stubEnv(variable, '');
    const r = await pedir();
    expect([r.status, await r.json()]).toEqual([503, { error: 'no-disponible' }]);
    expect(resend).not.toHaveBeenCalled();
  });

  it('el formulario y la función piden lo mismo: el texto más largo pasa los dos', async () => {
    const texto = '«'.repeat(MAXIMO.texto);
    expect(errorTexto(texto)).toBeNull();
    expect((await pedir({ datos: { texto, ms: MINIMO_MS } })).status).toBe(200);
  });
});

describe('límite por dirección', () => {
  it('cinco por hora; las demás direcciones siguen, y al pasar la hora se renueva', async () => {
    for (let i = 0; i < 5; i++) expect((await pedir()).status).toBe(200);
    vi.advanceTimersByTime(20 * 60_000);
    const r = await pedir();
    expect([r.status, await r.json(), r.headers.get('retry-after')]).toEqual([429, { error: 'limite', minutos: 40 }, '2400']);
    expect((await pedir({ ip: '192.0.2.2' })).status).toBe(200);
    vi.advanceTimersByTime(40 * 60_000);
    expect((await pedir()).status).toBe(200);
  });

  it('varios a la vez cuentan todos; lo que no llegó no gasta el límite', async () => {
    responde(500, {});
    for (let i = 0; i < 8; i++) expect((await pedir()).status).toBe(502);
    responde(200, { id: 'x' });
    const r = await Promise.all(Array.from({ length: 7 }, () => pedir()));
    expect(r.map((x) => x.status).sort()).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });
});

describe('si Resend no lo acepta', () => {
  const error = (name: string) => ({ statusCode: 0, name, message: `You can only send testing emails to your own email address (${PARA}).` });

  it.each<[string, number, unknown, number, unknown]>([
    ['cupo del día', 429, error('daily_quota_exceeded'), 429, { error: 'cupo', minutos: 360 }],
    ['cupo del mes', 429, error('monthly_quota_exceeded'), 429, { error: 'cupo' }],
    ['demasiados por segundo', 429, error('rate_limit_exceeded'), 429, { error: 'limite', minutos: 1 }],
    ['clave inválida', 401, error('validation_error'), 502, { error: 'fallo' }],
    ['destino no permitido', 403, error('validation_error'), 502, { error: 'fallo' }],
    ['respuesta sin sentido', 500, 'x', 502, { error: 'fallo' }],
  ])('%s: responde sin contar de más ni registrar la dirección o la clave', async (_, status, cuerpo, esperado, json) => {
    responde(status, cuerpo);
    const r = await pedir();
    const texto = await r.text();
    expect([r.status, JSON.parse(texto)]).toEqual([esperado, json]);
    expect(registro).toHaveBeenCalledOnce();
    for (const s of [texto, JSON.stringify(registro.mock.calls)]) for (const secreto of [PARA, CLAVE, '192.0.2.1', 'BALATA']) expect(s).not.toContain(secreto);
  });

  it('sin respuesta', async () => {
    resend.mockRejectedValue(new Error(`no hay red para ${PARA}`));
    expect((await pedir()).status).toBe(502);
    expect(JSON.stringify(registro.mock.calls)).not.toContain(PARA);
  });
});

describe('el cliente', () => {
  const enviar = (ms = 9000) => entregaHttp.enviar({ texto: TEXTO, sitio: '', ms }, AbortSignal.timeout(5000));

  it('manda lo que la función acepta', async () => {
    await enviar();
    const [url, init] = resend.mock.calls[0]!;
    expect([url, init.method, init.cache]).toEqual(['/api/reportar', 'POST', 'no-store']);
    resend.mockClear();
    expect((await pedir({ cuerpo: String(init.body) })).status).toBe(200);
  });

  it.each<[number, unknown, unknown]>([
    [200, { ok: true }, { estado: 'enviado' }],
    [200, '<html>', { estado: 'fallo' }],
    [429, { error: 'limite', minutos: 40 }, { estado: 'limite', minutos: 40 }],
    [429, { error: 'cupo', minutos: 360 }, { estado: 'cupo', minutos: 360 }],
    [429, { error: 'cupo' }, { estado: 'cupo' }],
    [429, 'Too many requests', { estado: 'limite' }],
    [503, { error: 'no-disponible' }, { estado: 'no-disponible' }],
    [404, 'x', { estado: 'no-disponible' }],
    [502, { error: 'fallo' }, { estado: 'fallo' }],
  ])('entiende la respuesta %i (%#)', async (status, cuerpo, esperado) => {
    responde(status, cuerpo);
    expect(await enviar()).toEqual(esperado);
  });

  it('espera lo que falte para el tiempo mínimo en vez de que lo rechacen', async () => {
    const antes = performance.now();
    await enviar(MINIMO_MS - 80);
    expect(performance.now() - antes).toBeGreaterThan(60);
    expect(JSON.parse(String(resend.mock.calls[0]![1].body))).toMatchObject({ ms: MINIMO_MS });
  });
});
