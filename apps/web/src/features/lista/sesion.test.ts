/** Flujo completo de la pestaña sin navegador: ejemplo → columnas → validar (worker real en proceso) → corregir → Excel. */
import type { DatosPeligrosos, EntradaDiccionario, FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { ServicioCatalogo } from '../../worker/servicio.ts';
import { crearEjemplo, ENCABEZADOS_EJEMPLO, FILAS_EJEMPLO } from './ejemplo.ts';
import { aTsv, crearExcel, NOMBRE_EXCEL, tablaSalida } from './exportar.ts';
import { leerLibro } from './leer.ts';
import { ETIQUETA_IDENTICA, ETIQUETA_PARECIDA, lineaConfirmacion, presentar } from '../confirmaciones/presentacion.ts';
import { sugerenciaSegura } from './revisar.ts';
import { contarElegidas, SesionLista, type ApiLista } from './sesion.ts';
import { contarEstados, filtrarFilas, pagina, paginas, POR_PAGINA } from './vista.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const catalogo = leer<FilaCatalogo[]>('catalogo.json');
const diccionario = leer<EntradaDiccionario[]>('diccionario.json');
const servicio = new ServicioCatalogo(catalogo, diccionario);
const datosMp = leer<DatosPeligrosos>('peligrosos.json');

/** API como la del worker, pero en el mismo proceso. */
function apiSobre(s: ServicioCatalogo, llamadas: { opciones?: unknown } = {}): ApiLista {
  return {
    async classifyMany(items, { onProgress, signal, ...opciones } = {}) {
      llamadas.opciones = opciones;
      return s.clasificarLote(items, opciones, (h, t) => onProgress?.(h, t), () => !!signal?.aborted, async () => {});
    },
    peligrosos: async () => datosMp,
  };
}
const apiLocal = (llamadas: { opciones?: unknown } = {}) => apiSobre(servicio, llamadas);

function sesionConEjemplo() {
  const s = new SesionLista();
  s.cargarHojas(leerLibro(XLSX, crearEjemplo(XLSX)), { tipo: 'ejemplo', nombre: 'ejemplo' });
  return s;
}

describe('SesionLista', () => {
  it('el ejemplo descargable se lee de vuelta con sus columnas', () => {
    const s = sesionConEjemplo();
    const e = s.obtener();
    expect(e.fase).toBe('columnas');
    expect(e.hojas[0]?.filas[0]).toEqual([...ENCABEZADOS_EJEMPLO]);
    expect(e.seguro).toBe(true);
    expect(s.armar().articulos).toHaveLength(FILAS_EJEMPLO.length);
  });

  it('valida con las opciones del original y permite corregir y deshacer', async () => {
    const s = sesionConEjemplo();
    const llamadas: { opciones?: unknown } = {};
    await s.validar(apiLocal(llamadas));
    expect(llamadas.opciones).toEqual({ limite: 80, top: 3, forzarClave: true, conCabeza: true });
    const e = s.obtener();
    expect(e.fase).toBe('resultados');
    expect(e.presentes).toEqual({ codigo: true, onu: true, embalaje: true });
    const conteo = contarEstados(e.filas);
    expect(conteo).toMatchObject({ correcta: 6, incorrecta: 2, inexistente: 1, peligroso: 1, dudosa: 1, 'sin-clave': 1, servicio: 1 });

    const filtro = s.obtener();
    s.elegir(1, '40161504'); // FILTRO DE ACEITE → la sugerida
    expect(s.obtener().filas[1]?.revision.estado).toBe('correcta');
    expect(s.obtener().filas).not.toBe(filtro.filas);
    expect(contarElegidas(s.obtener().filas)).toBe(1);

    const cambiadas = s.usarSugeridas(); // ESPEJO (incorrecta), CASCO (inexistente), BOLSA (sin clave)
    expect(cambiadas).toBe(3);
    expect(contarEstados(s.obtener().filas)).toMatchObject({ incorrecta: 0, inexistente: 0, 'sin-clave': 0 });
    expect(s.deshacerCambios()).toBe(4);
    expect(s.deshacerCambios()).toBe(0);
    expect(contarElegidas(s.obtener().filas)).toBe(0);
  });

  it('cancelar regresa a las columnas con aviso', async () => {
    const s = sesionConEjemplo();
    const api: ApiLista = {
      classifyMany: (_items, { signal } = {}) =>
        new Promise((_, rechazar) => signal?.addEventListener('abort', () => rechazar(new DOMException('Operación cancelada', 'AbortError')))),
      peligrosos: async () => datosMp,
    };
    const p = s.validar(api);
    expect(s.obtener().fase).toBe('validando');
    s.cancelar();
    await p;
    expect(s.obtener().fase).toBe('columnas');
    expect(s.obtener().aviso).toContain('Cancelaste');
  });

  it('un error del worker se muestra sin perder la lista', async () => {
    const s = sesionConEjemplo();
    await s.validar({ classifyMany: () => Promise.reject(new Error('sin catálogo')), peligrosos: async () => datosMp });
    expect(s.obtener()).toMatchObject({ fase: 'columnas', error: 'No se pudo validar la lista: sin catálogo' });
  });

  it('texto pegado sin datos avisa', () => {
    const s = new SesionLista();
    s.cargarTexto('  \n\t\n');
    expect(s.obtener()).toMatchObject({ fase: 'inicio', error: 'No encontramos datos en el texto pegado.' });
  });

  it('fijarColumna no repite columnas', () => {
    const s = new SesionLista();
    s.cargarTexto('AMORTIGUADOR\t25172003\nBALATA\t25171707');
    s.fijarColumna('clave', 0);
    expect(s.obtener().columnas).toMatchObject({ descripcion: -1, clave: 0 });
  });
});

/* ---------- Confirmaciones ---------- */

/** API con confirmaciones, sobre un servicio propio (para no mezclar con las demás pruebas). */
function apiConfirmaciones(s = new ServicioCatalogo(catalogo, diccionario), falla = false) {
  const api: ApiLista = {
    ...apiSobre(s),
    async confirmar(cambios) {
      if (falla) throw new Error('sin espacio');
      return s.confirmar(cambios).resultado;
    },
  };
  return { api, servicio: s, version: () => s.estadoConfirmaciones(true).version, clave: (d: string) => s.confirmaciones.obtener(d)?.clave ?? null };
}

describe('confirmaciones en la lista', () => {
  it('«Usar» confirma la clave y la siguiente validación la respeta', async () => {
    const c = apiConfirmaciones();
    const s = sesionConEjemplo();
    await s.validar(c.api, { versionConfirmaciones: c.version() });
    await expect(s.elegir(1, '40161504')).resolves.toBe(1); // FILTRO DE ACEITE
    const fila = s.obtener().filas[1];
    expect(fila).toMatchObject({ elegida: '40161504', confirmadaAqui: true, revision: { estado: 'confirmada' } });
    expect(c.clave('filtro de aceite')).toBe('40161504');
    // Su propio cambio no la deja «desactualizada».
    expect(s.obtener().versionConfirmaciones).toBe(c.version());

    const otra = sesionConEjemplo();
    await otra.validar(c.api);
    const r = otra.obtener().filas[1];
    expect(r?.resultado.top[0]?.code).toBe('40161504');
    expect(r?.revision.estado).toBe('incorrecta');
    expect(r?.revision.observaciones.map((o) => o.texto).join(' ')).toContain('Confirmaste 40161504');
    // Con la clave confirmada en el archivo: «Confirmada por ti».
    expect(otra.obtener().filas[0]?.revision.estado).not.toBe('confirmada');
    c.servicio.confirmar([{ descripcion: 'AMORTIGUADOR DELANTERO', clave: '25172003' }]);
    await otra.validar(c.api);
    expect(otra.obtener().filas[0]?.revision).toMatchObject({ estado: 'confirmada', etiqueta: 'Confirmada por ti' });
  });

  it('deshacer regresa la confirmación que había (o la borra si no había)', async () => {
    const c = apiConfirmaciones();
    c.servicio.confirmar([{ descripcion: 'FILTRO DE ACEITE', clave: '40161505' }]);
    const s = sesionConEjemplo();
    await s.validar(c.api);
    expect(s.obtener().filas[1]?.revision.estado).toBe('confirmada');
    await s.elegir(1, '40161504');
    expect(c.clave('FILTRO DE ACEITE')).toBe('40161504');
    await s.elegir(1, null);
    expect(c.clave('FILTRO DE ACEITE')).toBe('40161505');
    await s.elegir(5, s.obtener().filas[5]?.resultado.top[0]?.code ?? null); // ESPEJO RETROVISOR
    expect(c.clave('ESPEJO RETROVISOR')).not.toBeNull();
    await s.elegir(5, null);
    expect(c.clave('ESPEJO RETROVISOR')).toBeNull();
  });

  it('en bloque: «Usar la sugerida» confirma y «Deshacer» las regresa', async () => {
    const c = apiConfirmaciones();
    const s = sesionConEjemplo();
    await s.validar(c.api);
    expect(s.usarSugeridas()).toBe(4); // FILTRO, ESPEJO, CASCO y BOLSA
    await expect(s.guardadas).resolves.toBe(4);
    expect(c.servicio.confirmaciones.size).toBe(4);
    expect(contarEstados(s.obtener().filas).confirmada).toBe(4);
    expect(s.deshacerCambios()).toBe(4);
    await expect(s.guardadas).resolves.toBe(4);
    expect(c.servicio.confirmaciones.size).toBe(0);
  });

  it('si no se pudo guardar, la fila queda cambiada pero sin marca de confirmada', async () => {
    const c = apiConfirmaciones(undefined, true);
    const s = sesionConEjemplo();
    await s.validar(c.api);
    await expect(s.elegir(1, '40161504')).rejects.toThrow('sin espacio');
    expect(s.obtener().filas[1]).toMatchObject({ elegida: '40161504', confirmadaAqui: false, revision: { estado: 'correcta' } });
  });

  it('otro cambio en medio deja la validación desactualizada; volver a validar conserva lo que cambiaste', async () => {
    const c = apiConfirmaciones();
    const s = sesionConEjemplo();
    await s.validar(c.api, { versionConfirmaciones: c.version() });
    const v = c.version();
    c.servicio.confirmar([{ descripcion: 'AMORTIGUADOR DELANTERO', clave: '25172003' }]); // p. ej. desde «Uno por uno»
    await s.elegir(1, '40161504');
    expect(s.obtener().versionConfirmaciones).toBe(v);
    expect(c.version()).toBeGreaterThan(v);

    s.fijarFiltro('confirmada');
    s.fijarBusqueda('filtro');
    await s.validar(c.api, { versionConfirmaciones: c.version(), conservar: true });
    const e = s.obtener();
    expect(e).toMatchObject({ versionConfirmaciones: c.version(), filtro: 'confirmada', busqueda: 'filtro' });
    expect(e.filas[1]).toMatchObject({ elegida: '40161504', confirmadaAqui: true, revision: { estado: 'confirmada' } });
    expect(e.filas[0]?.revision.estado).toBe('confirmada'); // AMORTIGUADOR
  });
});

/** API con confirmaciones que cuenta cuántas filas clasifica cada llamada (y puede fallar al refrescar). */
function apiContando(fallarDesde = Infinity) {
  const c = apiConfirmaciones();
  const llamadas: number[] = [];
  const api: ApiLista = {
    ...c.api,
    async classifyMany(items, opciones) {
      llamadas.push(items.length);
      if (llamadas.length > fallarDesde) throw new Error('worker ocupado');
      return c.api.classifyMany(items, opciones);
    },
  };
  return { ...c, api, llamadas };
}

describe('filas con la misma descripción', () => {
  // Datos inventados: la misma descripción tres veces (con otras mayúsculas, acentos o espacios) y una que solo se lee igual.
  const LISTA = [
    'Descripción\tClave actual',
    'FILTRO DE ACEITE\t40161505',
    'filtro de aceite\t40161504',
    'Filtro  de Aceite\t',
    'FILTRO DE ACEITE 4421\t40161505',
    'AMORTIGUADOR DELANTERO\t25172003',
  ].join('\n');

  async function validada(api: ApiLista, version: number) {
    const s = new SesionLista();
    s.cargarTexto(LISTA);
    await s.validar(api, { versionConfirmaciones: version });
    expect(s.obtener().filas).toHaveLength(5);
    return s;
  }
  const fila = (s: SesionLista, id: number) => s.obtener().filas.find((f) => f.articulo.id === id);
  const textos = (s: SesionLista, id: number) => fila(s, id)?.revision.observaciones.map((o) => o.texto).join(' ') ?? '';

  it('«Usar» en una fila actualiza al momento las demás con la misma descripción, sin volver a validar', async () => {
    const c = apiContando();
    const s = await validada(c.api, c.version());
    const antes = fila(s, 4);
    expect(fila(s, 1)?.revision.estado).not.toBe('confirmada');

    await s.elegir(0, '40161504');
    // Solo se clasificaron de nuevo las 3 filas con esa descripción y la que se lee igual (no la lista entera).
    expect(c.llamadas).toEqual([5, 4]);
    expect(fila(s, 0)).toMatchObject({ elegida: '40161504', confirmadaAqui: true, revision: { estado: 'confirmada' } });
    // Ya traía esa clave: «Confirmada por ti».
    expect(fila(s, 1)?.revision).toMatchObject({ estado: 'confirmada', etiqueta: 'Confirmada por ti' });
    expect(fila(s, 1)?.resultado.top[0]).toMatchObject({ code: '40161504', confirmacion: { tipo: 'exacta', por: 'texto' } });
    // Sin clave: le pide usar la confirmada y entra en «Usar la sugerida».
    expect(textos(s, 2)).toContain('Confirmaste 40161504');
    expect(sugerenciaSegura(fila(s, 2)!)).toBe(true);
    // Otra descripción que el motor lee igual (con número de parte): la confirmada va primero, pero como parecida, no «Confirmada por ti».
    expect(fila(s, 3)?.resultado.top[0]).toMatchObject({ code: '40161504', confirmacion: { tipo: 'exacta', por: 'palabras' } });
    expect(fila(s, 3)?.revision.estado).not.toBe('confirmada');
    expect(textos(s, 3)).toContain('confirmaste «FILTRO DE ACEITE», que se lee como la misma pieza');
    // Otra pieza: no se toca.
    expect(fila(s, 4)).toBe(antes);
    // Siguen a la vista aunque cambien de estado, y no aparece «Tus confirmaciones cambiaron».
    expect([...s.obtener().fijas].sort()).toEqual([0, 1, 2, 3]);
    expect(s.obtener().versionConfirmaciones).toBe(c.version());
  });

  it('deshacer regresa también las demás filas iguales', async () => {
    const c = apiContando();
    const s = await validada(c.api, c.version());
    const estados = () => [0, 1, 2, 3].map((id) => fila(s, id)?.revision.estado);
    const inicial = estados();
    await s.elegir(0, '40161504');
    await s.elegir(0, null);
    expect(c.clave('FILTRO DE ACEITE')).toBeNull();
    expect(estados()).toEqual(inicial);
    expect(textos(s, 2)).not.toContain('Confirmaste');
  });

  it('si otra fila igual confirma otra clave, la primera deja de decir «confirmada»', async () => {
    const c = apiContando();
    const s = await validada(c.api, c.version());
    await s.elegir(0, '40161504');
    await s.elegir(2, '40161505');
    expect(c.clave('filtro de aceite')).toBe('40161505');
    expect(fila(s, 2)).toMatchObject({ elegida: '40161505', confirmadaAqui: true, revision: { estado: 'confirmada' } });
    expect(fila(s, 0)).toMatchObject({ elegida: '40161504', confirmadaAqui: false, revision: { estado: 'incorrecta' } });
    expect(textos(s, 0)).toContain('Confirmaste 40161505');
    expect(fila(s, 1)?.revision.estado).toBe('incorrecta');
  });

  it('«Usar la sugerida» en bloque también actualiza las filas iguales', async () => {
    const c = apiContando();
    const s = await validada(c.api, c.version());
    s.usarSugeridas();
    await s.guardadas;
    const elegida = fila(s, 0)?.elegida;
    expect(elegida).toBeTruthy();
    expect(c.clave('FILTRO DE ACEITE')).toBe(elegida);
    expect(fila(s, 1)?.revision.estado).toBe(fila(s, 1)?.articulo.clave === elegida ? 'confirmada' : 'incorrecta');
  });

  it('si no se pudieron actualizar las demás, pide volver a validar', async () => {
    const c = apiContando(1);
    const s = await validada(c.api, c.version());
    await expect(s.elegir(0, '40161504')).resolves.toBe(1);
    expect(c.clave('FILTRO DE ACEITE')).toBe('40161504');
    expect(s.obtener().versionConfirmaciones).not.toBe(c.version());
  });

  it('si mientras tanto se validó otra lista, el resultado viejo no se aplica', async () => {
    const c = apiContando();
    let soltar = () => {};
    const detenido = new Promise<void>((r) => (soltar = r));
    let empezo = () => {};
    const refrescando = new Promise<void>((r) => (empezo = r));
    const api: ApiLista = {
      ...c.api,
      async classifyMany(items, opciones) {
        const n = c.llamadas.length;
        const r = await c.api.classifyMany(items, opciones);
        if (n === 1) {
          // El refresco de la primera lista se queda esperando.
          empezo();
          await detenido;
        }
        return r;
      },
    };
    const s = await validada(api, c.version());
    const pendiente = s.elegir(0, '40161504');
    await refrescando;
    await s.validar(api, { versionConfirmaciones: c.version() });
    const nuevas = s.obtener().filas;
    expect(fila(s, 1)?.revision.estado).toBe('confirmada'); // la nueva validación ya ve la confirmación
    soltar();
    await pendiente;
    expect(s.obtener().filas).toBe(nuevas);
  });
});

describe('filas parecidas', () => {
  // Datos inventados. Al confirmar 25172011 para AMORTIGUADOR DE CABINA (fila 0):
  const LISTA = [
    'Descripción\tClave actual',
    'AMORTIGUADOR DE CABINA\t25172003',
    'AMORTIGUADOR DE CABINA REFORZADO\t25172011', // parecida (2 de 3 palabras): la clave sube
    'AMORTIGUADOR DE CABINA 1234\t', // se lee igual: la clave va primero, presentada como parecida
    'AMORTIGUADOR DE SUSPENSION NEUMATICA\t25172003', // misma pieza, poco en común (1 de 4): no cambia
    'SOPORTE DE AMORTIGUADOR DE CABINA\t25172000', // otra pieza principal: no cambia
    'FILTRO DE ACEITE\t40161504',
  ].join('\n');

  async function validada(api: ApiLista, version: number) {
    const s = new SesionLista();
    s.cargarTexto(LISTA);
    await s.validar(api, { versionConfirmaciones: version });
    expect(s.obtener().filas).toHaveLength(6);
    return s;
  }
  const fila = (s: SesionLista, id: number) => s.obtener().filas.find((f) => f.articulo.id === id);
  const textos = (s: SesionLista, id: number) => fila(s, id)?.revision.observaciones.map((o) => o.texto).join(' ') ?? '';

  it('«Usar» actualiza al momento solo las filas parecidas, como «Parecida a una que confirmaste»', async () => {
    const c = apiContando();
    const s = await validada(c.api, c.version());
    expect(fila(s, 1)?.resultado.top[0]?.code).not.toBe('25172011');
    const sinCambio = [3, 4, 5].map((id) => fila(s, id));

    await s.elegir(0, '25172011');
    // Solo se clasificaron de nuevo la fila confirmada y sus 2 parecidas.
    expect(c.llamadas).toEqual([6, 3]);
    expect(fila(s, 0)).toMatchObject({ elegida: '25172011', confirmadaAqui: true, revision: { estado: 'confirmada', etiqueta: ETIQUETA_IDENTICA } });

    // Parecida: su clave actual ahora es la sugerida y se explica por qué, sin decir «Confirmada por ti».
    const parecida = fila(s, 1);
    expect(parecida?.resultado.top[0]).toMatchObject({ code: '25172011', confirmacion: { tipo: 'parecida', descripcion: 'AMORTIGUADOR DE CABINA' } });
    expect(presentar(parecida?.resultado.top[0]?.confirmacion)?.clase).toBe('parecida');
    expect(parecida?.revision.estado).toBe('correcta');
    expect(parecida?.revision.etiqueta).not.toBe(ETIQUETA_IDENTICA);
    expect(textos(s, 1)).toContain('se parece a una que confirmaste: «AMORTIGUADOR DE CABINA»');
    expect(lineaConfirmacion(presentar(parecida?.resultado.top[0]?.confirmacion)!)).toContain(ETIQUETA_PARECIDA);

    // Se lee igual: la confirmada va primero, también como parecida.
    expect(fila(s, 2)?.resultado.top[0]).toMatchObject({ code: '25172011', confirmacion: { tipo: 'exacta', por: 'palabras' } });
    expect(presentar(fila(s, 2)?.resultado.top[0]?.confirmacion)?.clase).toBe('misma-pieza');
    expect(fila(s, 2)?.revision.estado).not.toBe('confirmada');

    // Las demás no se tocan (mismo objeto).
    [3, 4, 5].forEach((id, i) => expect(fila(s, id)).toBe(sinCambio[i]));
    expect([...s.obtener().fijas].sort()).toEqual([0, 1, 2]);
    expect(s.obtener().versionConfirmaciones).toBe(c.version());
  });

  it('da lo mismo que volver a validar toda la lista', async () => {
    const c = apiContando();
    const s = await validada(c.api, c.version());
    await s.elegir(0, '25172011');
    const otra = await validada(c.api, c.version());
    for (const id of [1, 2, 3, 4, 5]) {
      expect(fila(s, id)?.resultado).toEqual(fila(otra, id)?.resultado);
      expect(fila(s, id)?.revision).toEqual(fila(otra, id)?.revision);
    }
  });

  it('deshacer regresa también las parecidas', async () => {
    const c = apiContando();
    const s = await validada(c.api, c.version());
    const inicial = [1, 2].map((id) => fila(s, id)?.revision);
    await s.elegir(0, '25172011');
    await s.elegir(0, null);
    expect(c.clave('AMORTIGUADOR DE CABINA')).toBeNull();
    expect(c.llamadas).toEqual([6, 3, 3]);
    expect([1, 2].map((id) => fila(s, id)?.revision)).toEqual(inicial);
  });

  it('con 2,000 filas solo vuelve a clasificar las afectadas', async () => {
    const piezas = ['AMORTIGUADOR DE CABINA', 'FILTRO DE ACEITE', 'BALATA DE FRENO', 'MANGUERA HIDRAULICA', 'BOMBA DE AGUA', 'SENSOR DE TEMPERATURA', 'BANDA DE DISTRIBUCION', 'FARO DELANTERO', 'TORNILLO DE RUEDA', 'BATERIA'];
    const extras = ['REFORZADO', 'INDUSTRIAL', 'GALVANIZADO', 'CROMADO', 'DOBLE', 'SENCILLO', 'COMPLETO', 'ECONOMICO', 'PREMIUM', 'ORIGINAL'];
    const filas = Array.from({ length: 2000 }, (_, i) => {
      const pieza = piezas[i % piezas.length] as string;
      const extra = i % 3 === 0 ? '' : ` ${extras[Math.floor(i / piezas.length) % extras.length]}`;
      return `${pieza}${extra} ${1000 + i}\t`;
    });
    const c = apiContando();
    const s = new SesionLista();
    s.cargarTexto(['Descripción\tClave actual', ...filas].join('\n'));
    await s.validar(c.api, { versionConfirmaciones: c.version() });
    const lista = s.obtener().filas;
    expect(lista).toHaveLength(2000);
    // Las afectadas: todas las de esa pieza (se leen igual o con 2 de 3 palabras en común).
    const esperadas = lista.filter((f) => f.articulo.descripcion.startsWith('AMORTIGUADOR DE CABINA')).length;
    expect(esperadas).toBe(200);

    const t0 = performance.now();
    await s.elegir(0, '25172011');
    const ms = performance.now() - t0;
    expect(c.llamadas).toEqual([2000, esperadas]);
    const cambiadas = s.obtener().filas.filter((f, i) => f !== lista[i]);
    expect(cambiadas).toHaveLength(esperadas);
    expect(cambiadas.every((f) => f.resultado.top[0]?.code === '25172011' && f.resultado.top[0].confirmacion)).toBe(true);
    console.info(`[parecidas] 2,000 filas: confirmar y actualizar ${esperadas} afectadas tomó ${Math.round(ms)} ms`);
  });
});

describe('salida', () => {
  it('Excel con columnas claras, clave corregida y % como número', async () => {
    const s = sesionConEjemplo();
    await s.validar(apiLocal());
    s.elegir(1, '40161504');
    const t = tablaSalida(s.obtener().filas, s.obtener().presentes);
    expect(t.titulos).toEqual([
      'Fila',
      'Código',
      'Descripción',
      'Clave actual',
      'Compatibilidad actual',
      'Clave corregida',
      'Sugerida 1',
      'Descripción sugerida 1',
      '% 1',
      'Material peligroso 1',
      'Sugerida 2',
      'Descripción sugerida 2',
      '% 2',
      'Sugerida 3',
      'Descripción sugerida 3',
      '% 3',
      'Clave ONU',
      'Embalaje',
      'Estado',
      'Observaciones',
    ]);
    const libro = XLSX.read(crearExcel(XLSX, t), { type: 'array' });
    expect(libro.SheetNames).toEqual(['Validación']);
    const ws = libro.Sheets['Validación'] as XLSX.WorkSheet;
    const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { raw: false });
    expect(filas[1]).toMatchObject({ Fila: '3', Descripción: 'FILTRO DE ACEITE', 'Clave actual': '40161505', 'Compatibilidad actual': '1%', 'Clave corregida': '40161504', Estado: 'Clave correcta' });
    expect(String(filas[1]?.Observaciones)).toContain('Cambiaste la clave 40161505 por 40161504.');
    expect(ws['!autofilter']).toBeDefined();
    expect(NOMBRE_EXCEL).toBe('validacion-claves-carta-porte.xlsx');
  });

  it('TSV para pegar en Excel: una fila por artículo, % con signo, sin tabuladores internos', async () => {
    const s = sesionConEjemplo();
    await s.validar(apiLocal());
    const tsv = aTsv(tablaSalida(s.obtener().filas, { codigo: false, onu: false, embalaje: false }));
    const lineas = tsv.split('\r\n');
    expect(lineas).toHaveLength(FILAS_EJEMPLO.length + 1);
    expect(lineas[0]?.split('\t')[0]).toBe('Fila');
    expect(lineas[1]?.split('\t')).toEqual(expect.arrayContaining(['AMORTIGUADOR DELANTERO', '25172003', '93%', 'Clave correcta']));
    expect(lineas.every((l) => l.split('\t').length === lineas[0]?.split('\t').length)).toBe(true);
  });
});

describe('filas fijas', () => {
  it('una fila corregida sigue visible en su filtro hasta cambiar de filtro', async () => {
    const s = sesionConEjemplo();
    await s.validar(apiLocal());
    s.fijarFiltro('incorrecta');
    const ver = () => filtrarFilas(s.obtener().filas, s.obtener().filtro, s.obtener().busqueda, s.obtener().fijas).map((f) => f.articulo.descripcion);
    expect(ver()).toEqual(['FILTRO DE ACEITE', 'ESPEJO RETROVISOR']);
    s.elegir(1, '40161504');
    expect(s.obtener().filas[1]?.revision.estado).toBe('correcta');
    expect(ver()).toEqual(['FILTRO DE ACEITE', 'ESPEJO RETROVISOR']);
    s.fijarFiltro('incorrecta');
    expect(ver()).toEqual(['ESPEJO RETROVISOR']);
  });
});

describe('vista', () => {
  it('filtra por estado y busca sin acentos', async () => {
    const s = sesionConEjemplo();
    await s.validar(apiLocal());
    const filas = s.obtener().filas;
    expect(filtrarFilas(filas, 'correcta', '').length).toBe(6);
    expect(filtrarFilas(filas, 'todas', 'batería').map((f) => f.articulo.codigo)).toEqual(['ART-0009']);
    expect(filtrarFilas(filas, 'todas', 'art-0002 aceite')).toHaveLength(1);
    expect(filtrarFilas(filas, 'todas', '40161504')).toHaveLength(1); // busca también en las sugeridas
  });

  it('pagina miles de filas sin pintarlas todas', () => {
    const muchas = Array.from({ length: 2_345 }, (_, i) => i);
    expect(paginas(muchas.length)).toBe(Math.ceil(2_345 / POR_PAGINA));
    expect(pagina(muchas, 0)).toHaveLength(POR_PAGINA);
    expect(pagina(muchas, 999)).toEqual(muchas.slice(2_300));
  });
});
