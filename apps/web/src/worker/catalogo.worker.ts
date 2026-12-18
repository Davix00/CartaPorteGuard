/**
 * Web Worker del catálogo: descarga los datos, construye el índice del motor y
 * responde consultas sin bloquear la interfaz. Se comunica con cliente.ts.
 */
import type { ConfirmacionGuardada, DatosAutotransporte, DatosMercancias, DatosPeligrosos, EntradaDiccionario, FilaCatalogo } from '@ccp/engine';
import { abrirAlmacen, AlmacenMemoria, type AlmacenConfirmaciones } from './almacen.ts';
import { descargarJson, limpiarVersionesViejas, type DescargaOpciones } from './datos.ts';
import type { InfoCatalogo, MensajeEntrada, MensajeSalida, Peticion, RespuestasPorTipo } from './protocol.ts';
import { Cancelado, ServicioCatalogo, type Persistir } from './servicio.ts';

interface ContextoWorker {
  postMessage(mensaje: MensajeSalida): void;
  addEventListener(tipo: 'message', fn: (e: MessageEvent<MensajeEntrada>) => void): void;
}
const ctx = self as unknown as ContextoWorker;
const enviar = (m: MensajeSalida) => ctx.postMessage(m);

let config: { base: string; version: string; bytes: Record<string, number> } | null = null;
let listo: Promise<{ servicio: ServicioCatalogo; info: InfoCatalogo }> | null = null;
const extras = new Map<string, Promise<unknown>>();
const cancelados = new Set<number>();

/* ---------- Confirmaciones: IndexedDB + aviso a otras pestañas ---------- */

let almacen: AlmacenConfirmaciones = new AlmacenMemoria();
let persistente = true;
/** Escrituras en orden: cada cambio espera al anterior. */
let escritura: Promise<void> = Promise.resolve();
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('ccp-confirmaciones');

async function leerGuardadas(): Promise<ConfirmacionGuardada[]> {
  almacen = await abrirAlmacen();
  persistente = almacen.persistente;
  try {
    return await almacen.leer();
  } catch {
    persistente = false;
    return [];
  }
}

function publicarConfirmaciones(servicio: ServicioCatalogo) {
  enviar({ tipo: 'confirmaciones', estado: servicio.estadoConfirmaciones(persistente) });
}

/** Lleva un cambio a IndexedDB (en orden) y avisa a las otras pestañas. */
function persistir(servicio: ServicioCatalogo, p: Persistir) {
  // Después de la respuesta: quien pidió el cambio se entera primero de la versión nueva.
  setTimeout(() => publicarConfirmaciones(servicio), 0);
  escritura = escritura
    .then(async () => {
      if (p.reemplazar) await almacen.reemplazar(p.reemplazar);
      if (p.guardar.length || p.borrar.length) await almacen.escribir(p.guardar, p.borrar);
      canal?.postMessage('cambio');
    })
    .catch(() => {
      if (!persistente) return;
      persistente = false;
      publicarConfirmaciones(servicio);
    });
}

function opciones(alRecibir?: (n: number) => void): DescargaOpciones {
  if (!config) throw new Error('El worker no se inició.');
  return { base: config.base, version: config.version, ...(alRecibir ? { alRecibir } : {}) };
}

async function cargar(): Promise<{ servicio: ServicioCatalogo; info: InfoCatalogo }> {
  if (!config) throw new Error('El worker no se inició.');
  const t0 = performance.now();
  const archivos = ['catalogo.json', 'diccionario.json'] as const;
  const total = archivos.reduce((a, f) => a + (config?.bytes[f] ?? 0), 0);
  const recibidos: Record<string, number> = {};
  let ultimo = 0;
  const avance = (archivo: string) => (n: number) => {
    recibidos[archivo] = n;
    const suma = Object.values(recibidos).reduce((a, b) => a + b, 0);
    const ahora = performance.now();
    if (ahora - ultimo > 50 || suma >= total) {
      ultimo = ahora;
      enviar({ tipo: 'carga', etapa: 'descargando', recibidos: suma, total });
    }
  };
  enviar({ tipo: 'carga', etapa: 'descargando', recibidos: 0, total });
  const [cat, dic, guardadas] = await Promise.all([
    descargarJson<FilaCatalogo[]>('catalogo.json', opciones(avance('catalogo.json'))),
    descargarJson<EntradaDiccionario[]>('diccionario.json', opciones(avance('diccionario.json'))),
    leerGuardadas(),
  ]);
  enviar({ tipo: 'carga', etapa: 'indexando', recibidos: total, total });
  const servicio = new ServicioCatalogo(cat.datos, dic.datos);
  // Las confirmaciones se indexan antes de atender cualquier petición: ninguna clasificación sale sin ellas.
  servicio.cargarConfirmaciones(guardadas);
  const info: InfoCatalogo = {
    claves: servicio.motor.size,
    reglas: servicio.motor.dictSize,
    version: config.version,
    catalogoSat: __DATOS__.catalogo,
    msCarga: Math.round(performance.now() - t0),
    desdeCache: cat.desdeCache && dic.desdeCache,
  };
  void limpiarVersionesViejas(config.version);
  return { servicio, info };
}

/** Datos secundarios: se descargan la primera vez que se piden. */
function extra<T>(archivo: string): Promise<T> {
  let p = extras.get(archivo) as Promise<T> | undefined;
  if (!p) {
    p = descargarJson<T>(archivo, opciones()).then((d) => d.datos);
    p.catch(() => extras.delete(archivo));
    extras.set(archivo, p);
  }
  return p;
}

async function peligrosos(servicio: ServicioCatalogo): Promise<DatosPeligrosos> {
  if (!servicio.peligrosos) servicio.cargarPeligrosos(await extra<DatosPeligrosos>('peligrosos.json'));
  return servicio.peligrosos as DatosPeligrosos;
}

async function atender(p: Peticion): Promise<RespuestasPorTipo[Peticion['tipo']]> {
  if (!listo) throw new Error('El worker no se inició.');
  const { servicio, info } = await listo;
  switch (p.tipo) {
    case 'info':
      return info;
    case 'classify':
      return servicio.classify(p.descripcion, p.opciones);
    case 'classifyMany':
      return servicio.clasificarLote(
        p.items,
        p.opciones,
        (hechos, total) => enviar({ tipo: 'avance', id: p.id, hechos, total }),
        () => cancelados.has(p.id),
      );
    case 'lookup':
      return servicio.lookup(p.claves);
    case 'headOf':
      return servicio.headOf(p.descripciones);
    case 'buscarPeligrosos':
      await peligrosos(servicio);
      return servicio.buscarPeligrosos(p.texto, p.limite);
    case 'peligrosos':
      return peligrosos(servicio);
    case 'autotransporte':
      return extra<DatosAutotransporte>('autotransporte.json');
    case 'mercancias':
      return extra<DatosMercancias>('mercancias.json');
    case 'confirmar': {
      const { resultado, persistir: p2 } = servicio.confirmar(p.cambios);
      if (p2.guardar.length || p2.borrar.length) persistir(servicio, p2);
      return resultado;
    }
    case 'listarConfirmaciones':
      return servicio.listarConfirmaciones(p.busqueda, p.desde, p.cuantas);
    case 'borrarConfirmaciones': {
      const { borradas, persistir: p2 } = servicio.borrarConfirmaciones();
      persistir(servicio, p2);
      return borradas;
    }
    case 'analizarImportacion':
      return servicio.analizarImportacion(p.texto, p.nombre);
    case 'aplicarImportacion': {
      const { resumen, persistir: p2 } = servicio.aplicarImportacion(p.ficha, p.modo);
      persistir(servicio, p2);
      return resumen;
    }
    case 'exportarConfirmaciones':
      return servicio.exportarConfirmaciones(p.formato);
  }
}

// Otra pestaña cambió las confirmaciones: se vuelven a leer (después de las escrituras propias pendientes).
canal?.addEventListener('message', () => {
  if (!listo) return;
  const cargado = listo;
  escritura = escritura.then(async () => {
    const { servicio } = await cargado;
    servicio.cargarConfirmaciones(await almacen.leer());
    publicarConfirmaciones(servicio);
  }).catch(() => undefined);
});

ctx.addEventListener('message', (e) => {
  const m = e.data;
  if (m.tipo === 'iniciar') {
    if (listo) return;
    config = { base: m.baseDatos, version: m.version, bytes: m.bytes };
    listo = cargar();
    listo.then(
      ({ servicio, info }) => {
        enviar({ tipo: 'listo', info });
        publicarConfirmaciones(servicio);
        // Material peligroso se usa en las 3 pestañas: se precarga sin bloquear.
        void peligrosos(servicio).catch(() => undefined);
      },
      (err: unknown) => {
        listo = null;
        enviar({ tipo: 'error-carga', mensaje: err instanceof Error ? err.message : String(err) });
      },
    );
    return;
  }
  if (m.tipo === 'cancelar') {
    cancelados.add(m.id);
    return;
  }
  atender(m).then(
    (resultado) => enviar({ tipo: 'respuesta', id: m.id, ok: true, resultado }),
    (err: unknown) =>
      enviar({
        tipo: 'respuesta',
        id: m.id,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        ...(err instanceof Cancelado ? { cancelado: true } : {}),
      }),
  ).finally(() => cancelados.delete(m.id));
});
