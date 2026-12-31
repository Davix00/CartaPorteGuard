import { confianza, mpInfo } from '@ccp/engine';
import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { mensajeExcel } from '../../app/sheetjs.ts';
import { Badge, Button, Callout, Card, copiarTexto, EmptyState, Icon, Pagination, Table, TextInput, useToast, type Column } from '../../ui/index.ts';
import { useCatalogo, useEstadoConfirmaciones } from '../../worker/index.ts';
import { BotonConfirmaciones, recortar } from '../confirmaciones/index.ts';
import { ETIQUETA_IDENTICA, presentar } from '../confirmaciones/presentacion.ts';
import { BotonReportar } from '../reportar/index.ts';
import { descargarConXlsx } from './archivo.ts';
import { EncabezadoPaso } from './EncabezadoPaso.tsx';
import { deOrigen, ESTADOS, type Estado } from './estados.ts';
import { aTsv, crearExcel, NOMBRE_EXCEL, tablaSalida } from './exportar.ts';
import { pedirFoco } from './foco.ts';
import { Resumen } from './Resumen.tsx';
import { claveFinal, sugerenciaSegura, type FilaRevisada } from './revisar.ts';
import { contarElegidas, type EstadoSesion } from './sesion.ts';
import { ICONO_TONO, MARCA_TONO, TEXTO_TONO } from './tonos.ts';
import { sesionLista } from './useSesionLista.ts';
import { contarEstados, filtrarFilas, pagina, paginas, POR_PAGINA } from './vista.ts';

const num = (n: number) => n.toLocaleString('es-MX');
/** Estados en los que "Usar" la primera sugerida es la acción recomendada. */
const SUGERIR: ReadonlySet<Estado> = new Set(['incorrecta', 'inexistente', 'sin-clave', 'dudosa']);
const NO_GUARDADA = 'La clave se usó, pero no se pudo guardar como confirmación.';

/** Usa una clave en una fila; si no se pudo guardar la confirmación, lo avisa. */
function usarClave(id: number, clave: string | null, avisar: (mensaje: string) => void) {
  sesionLista.elegir(id, clave).catch(() => avisar(NO_GUARDADA));
}

/** Paso 4: resumen, filtros, búsqueda, tabla paginada y descargas. */
export function Resultados({ estado }: { estado: EstadoSesion }) {
  const { notify } = useToast();
  const { api } = useCatalogo();
  const confirmaciones = useEstadoConfirmaciones();
  const { filas, filtro, presentes, origen } = estado;
  const busqueda = useDeferredValue(estado.busqueda);
  const [descargando, setDescargando] = useState(false);
  const linea = useRef<HTMLParagraphElement>(null);

  const conteo = useMemo(() => contarEstados(filas), [filas]);
  const elegidas = useMemo(() => contarElegidas(filas), [filas]);
  const sugeribles = useMemo(() => filas.filter(sugerenciaSegura).length, [filas]);
  const confirmadas = conteo.confirmada ?? 0;
  // Otra pestaña, «Uno por uno» o una importación cambiaron las confirmaciones después de validar.
  const desactualizada = confirmaciones.cargadas && estado.versionConfirmaciones !== null && confirmaciones.version !== estado.versionConfirmaciones;
  const avisar = useCallback((message: string) => notify({ message, tone: 'error' }), [notify]);
  const visibles = useMemo(() => filtrarFilas(filas, filtro, busqueda, estado.fijas), [filas, filtro, busqueda, estado.fijas]);
  const total = paginas(visibles.length);
  const actual = Math.min(estado.pagina, total - 1);
  const enPagina = useMemo(() => pagina(visibles, actual), [visibles, actual]);
  const filtrado = visibles.length !== filas.length;
  const recienCambiadas = useMemo(
    () => (filtro === 'todas' ? 0 : visibles.filter((f) => estado.fijas.has(f.articulo.id) && f.revision.estado !== filtro).length),
    [visibles, filtro, estado.fijas],
  );

  async function copiar() {
    try {
      await copiarTexto(aTsv(tablaSalida(visibles, presentes)));
      notify({ message: `Copiaste ${num(visibles.length)} ${visibles.length === 1 ? 'fila' : 'filas'}: pégalas en Excel.`, tone: 'ok' });
    } catch {
      notify({ message: 'No se pudo copiar. Usa «Descargar Excel».', tone: 'error' });
    }
  }

  async function descargarExcel() {
    setDescargando(true);
    try {
      await descargarConXlsx(NOMBRE_EXCEL, (XLSX) => crearExcel(XLSX, tablaSalida(visibles, presentes)));
      notify({ message: `Descargaste ${NOMBRE_EXCEL}`, tone: 'ok' });
    } catch (e) {
      notify({ message: mensajeExcel(e, 'No se pudo generar el Excel. Inténtalo de nuevo.'), tone: 'error' });
    } finally {
      setDescargando(false);
    }
  }

  /** Guarda en bloque y avisa cuántas quedaron confirmadas (o si falló). */
  function despuesDeGuardar(mensaje: string, conConfirmar: boolean) {
    if (!conConfirmar) return notify({ message: mensaje, tone: 'ok' });
    sesionLista.guardadas.then(
      (n) => notify({ message: n ? `${mensaje} ${n === 1 ? 'Quedó confirmada' : `Quedaron ${num(n)} confirmadas`} para esas descripciones.` : mensaje, tone: 'ok' }),
      () => notify({ message: `${mensaje} No se pudieron guardar las confirmaciones.`, tone: 'error' }),
    );
  }

  function volverAValidar() {
    pedirFoco();
    void sesionLista.validar(api, { versionConfirmaciones: confirmaciones.version, conservar: true });
  }

  function irAPagina(p: number) {
    sesionLista.fijarPagina(p);
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    linea.current?.scrollIntoView({ block: 'start', behavior: reducir ? 'auto' : 'smooth' });
    linea.current?.focus({ preventScroll: true });
  }

  const columnas = useMemo<Column<FilaRevisada>[]>(
    () => [
      {
        id: 'articulo',
        header: 'Artículo',
        primary: true,
        className: 'md:w-[25%]',
        cell: (f) => (
          <div className="min-w-0">
            <p className="text-xs font-normal text-ink-muted">
              Fila {num(f.articulo.fila)}
              {f.articulo.codigo ? (
                <>
                  {' · '}
                  <span className="font-mono">{f.articulo.codigo}</span>
                </>
              ) : null}
            </p>
            <p className="mt-0.5 break-words">{f.articulo.descripcion}</p>
          </div>
        ),
      },
      { id: 'estado', header: 'Estado y observaciones', mobileLabel: '', className: 'md:w-[31%]', cell: (f) => <CeldaEstado fila={f} /> },
      { id: 'actual', header: 'Clave actual', className: 'md:w-[16%]', cell: (f) => <CeldaActual fila={f} avisar={avisar} /> },
      { id: 'sugeridas', header: 'Claves sugeridas', mobileLabel: '', className: 'md:w-[28%]', cell: (f) => <CeldaSugeridas fila={f} avisar={avisar} /> },
    ],
    [avisar],
  );

  const desde = visibles.length ? actual * POR_PAGINA + 1 : 0;
  const hasta = Math.min(visibles.length, (actual + 1) * POR_PAGINA);

  return (
    <div className="space-y-6">
      <Card as="section" aria-labelledby="lista-resultados">
        <EncabezadoPaso
          id="lista-resultados"
          titulo="Resultado de la validación"
          descripcion={`${num(filas.length)} ${filas.length === 1 ? 'artículo' : 'artículos'} ${deOrigen(origen)}`}
          acciones={
            <>
              <BotonConfirmaciones />
              <Button variant="ghost" size="sm" icon="izquierda" onClick={() => {
                  pedirFoco();
                  sesionLista.volverAColumnas();
                }}>
                Cambiar columnas
              </Button>
              <Button size="sm" icon="subir" onClick={() => {
                  pedirFoco();
                  sesionLista.reiniciar();
                }}>
                Validar otra lista
              </Button>
            </>
          }
        />
        <Resumen conteo={conteo} total={filas.length} elegidas={elegidas} filtro={filtro} onFiltro={(f) => sesionLista.fijarFiltro(f)} />
        {desactualizada ? (
          <Callout tone="info" title="Tus confirmaciones cambiaron" className="mt-4">
            <p>Vuelve a validar para usarlas en esta lista. Se conservan las claves que ya cambiaste.</p>
            <Button size="sm" icon="check" onClick={volverAValidar} className="mt-2">
              Volver a validar
            </Button>
          </Callout>
        ) : null}
      </Card>

      <Card as="section" aria-label="Artículos revisados" padding="sm" surface="solid" className="sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <TextInput
            type="search"
            label="Buscar en los resultados"
            hideLabel
            placeholder="Buscar artículo, código o clave"
            value={estado.busqueda}
            onChange={(e) => sesionLista.fijarBusqueda(e.target.value)}
            className="lg:w-80"
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button icon="copiar" onClick={() => void copiar()} disabled={!visibles.length}>
              {filtrado ? `Copiar ${num(visibles.length)} ${visibles.length === 1 ? 'fila' : 'filas'}` : 'Copiar tabla'}
            </Button>
            <Button variant="primary" icon="descargar" loading={descargando} onClick={() => void descargarExcel()} disabled={!visibles.length}>
              {filtrado ? `Descargar Excel (${num(visibles.length)})` : 'Descargar Excel'}
            </Button>
          </div>
        </div>

        {sugeribles || elegidas ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control bg-surface-2/70 px-3 py-2 text-sm">
            <span className="text-ink-muted">
              {sugeribles
                ? `${num(sugeribles)} ${sugeribles === 1 ? 'fila tiene' : 'filas tienen'} una sugerida con 70 % o más${confirmadas ? ' o confirmada por ti' : ''}.`
                : 'Las claves que cambies salen en la columna «Clave corregida» del Excel.'}
              {' Las que uses quedan confirmadas para esa descripción.'}
            </span>
            {sugeribles ? (
              <Button
                size="sm"
                icon="check"
                onClick={() => {
                  const n = sesionLista.usarSugeridas();
                  despuesDeGuardar(`Usaste la sugerida en ${num(n)} ${n === 1 ? 'fila' : 'filas'}. Puedes deshacerlo.`, true);
                }}
              >
                Usar la sugerida en {num(sugeribles)}
              </Button>
            ) : null}
            {elegidas ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const n = sesionLista.deshacerCambios();
                  notify({ message: `Regresaste ${num(n)} ${n === 1 ? 'clave' : 'claves'} a la original.`, tone: 'info' });
                  sesionLista.guardadas.catch(() => avisar('No se pudieron regresar las confirmaciones de antes.'));
                }}
              >
                Deshacer {num(elegidas)} {elegidas === 1 ? 'cambio' : 'cambios'}
              </Button>
            ) : null}
          </div>
        ) : null}

        <p ref={linea} tabIndex={-1} aria-live="polite" className="mt-4 mb-3 scroll-mt-4 text-sm text-ink-muted outline-none">
          {visibles.length ? (
            <>
              Mostrando <span className="font-semibold text-ink tabular-nums">{num(desde)}</span>–<span className="tabular-nums">{num(hasta)}</span> de{' '}
              <span className="tabular-nums">{num(visibles.length)}</span>
            </>
          ) : (
            'Ningún artículo'
          )}
          {filtro !== 'todas' ? ` · ${ESTADOS[filtro].plural}` : ''}
          {estado.busqueda.trim() ? ` · con «${estado.busqueda.trim()}»` : ''}
          {recienCambiadas ? ` (incluye ${num(recienCambiadas)} que acabas de cambiar)` : ''}
          {filtrado && visibles.length ? '. Copiar y descargar usan solo estas filas.' : ''}
        </p>

        <Table
          columns={columnas}
          rows={enPagina}
          rowKey={(f) => String(f.articulo.id)}
          caption="Artículos revisados con su estado, clave actual y claves sugeridas"
          rowClassName={(f) => MARCA_TONO[ESTADOS[f.revision.estado].tono]}
          dense
          empty={
            <EmptyState
              icon="buscar"
              title="Nada con este filtro"
              description="Prueba otra búsqueda o vuelve a ver toda la lista."
              className="rounded-card border border-line"
              action={
                <Button
                  onClick={() => {
                    sesionLista.fijarBusqueda('');
                    sesionLista.fijarFiltro('todas');
                  }}
                >
                  Ver toda la lista
                </Button>
              }
            />
          }
        />
        <Pagination page={actual} pageCount={total} onChange={irAPagina} total={visibles.length} itemLabel="artículos" />
      </Card>
    </div>
  );
}

function CeldaEstado({ fila }: { fila: FilaRevisada }) {
  const r = fila.revision;
  return (
    <div className="w-full min-w-0">
      <Badge tone={ESTADOS[r.estado].tono}>{r.etiqueta}</Badge>
      {r.observaciones.length ? (
        <ul className="mt-2 space-y-1">
          {r.observaciones.map((o, i) => (
            <li key={i} className="flex gap-1.5 text-[0.8125rem] leading-snug text-ink-muted">
              <Icon name={ICONO_TONO[o.tono]} size={14} className={`mt-0.5 shrink-0 ${TEXTO_TONO[o.tono]}`} />
              <span className="min-w-0 break-words">{o.texto}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

interface CeldaProps {
  fila: FilaRevisada;
  avisar: (mensaje: string) => void;
}

function CeldaActual({ fila, avisar }: CeldaProps) {
  const { articulo: a, elegida, resultado } = fila;
  if (elegida)
    return (
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono font-semibold">{elegida}</span>
          <Badge tone={fila.confirmadaAqui ? 'ok' : 'info'} withIcon={false}>
            {fila.confirmadaAqui ? 'Corregida y confirmada' : 'Corregida'}
          </Badge>
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Antes: {a.clave ? <span className="font-mono line-through">{a.clave}</span> : 'sin clave'}
        </p>
        <button
          type="button"
          onClick={() => usarClave(a.id, null, avisar)}
          aria-label={`Deshacer el cambio de clave en «${a.descripcion}»`}
          className="mt-1 -ml-1 inline-flex min-h-8 items-center gap-1 rounded-sm px-1 text-xs font-medium text-primary underline-offset-2 hover:underline"
        >
          <Icon name="izquierda" size={14} />
          Deshacer
        </button>
      </div>
    );
  if (!a.clave)
    return <span className="text-sm text-ink-muted">{a.claveTexto ? `«${a.claveTexto}» (no es una clave)` : 'Sin clave'}</span>;
  const enCatalogo = resultado.actual?.enCatalogo ?? null;
  const { compat } = fila.revision;
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-mono font-semibold">{a.clave}</span>
        {enCatalogo && compat !== null ? <span className={`text-xs font-semibold tabular-nums ${TEXTO_TONO[confianza(compat).tono]}`}>{compat} %</span> : null}
      </p>
      <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{enCatalogo ? enCatalogo.desc : 'No existe en el catálogo'}</p>
      {enCatalogo ? null : (
        <BotonReportar
          datos={{ tipo: 'catalogo', catalogo: 'c_ClaveProdServCP', valor: a.clave, problema: 'falta' }}
          className="-ml-3 text-xs"
          aria-label={`¿Sí existe? Reportar la clave ${a.clave}`}
        >
          ¿Sí existe?
        </BotonReportar>
      )}
    </div>
  );
}

function CeldaSugeridas({ fila, avisar }: CeldaProps) {
  const { articulo: a, resultado, revision } = fila;
  const enUso = claveFinal(fila);
  // Solo donde la herramienta pudo fallar: sin coincidencias o con una clave dudosa.
  const reportar =
    revision.estado === 'servicio' || (resultado.top.length && revision.estado !== 'dudosa' && revision.estado !== 'general') ? null : (
      <BotonReportar
        datos={{ tipo: 'clasificacion', descripcion: a.descripcion, dada: resultado.top[0]?.code ?? '' }}
        className="-ml-3 text-xs"
        aria-label={`Reportar «${recortar(a.descripcion, 60)}»`}
      >
        Reportar
      </BotonReportar>
    );
  if (!resultado.top.length)
    return (
      <div>
        <p className="text-sm text-ink-muted">{resultado.general ? 'Sin sugerencia: escribe mejor la descripción.' : 'Sin coincidencias: búscalo en «Uno por uno».'}</p>
        {reportar}
      </div>
    );
  return (
    <div className="w-full min-w-0">
      <p className="mb-1.5 text-xs font-medium text-ink-muted md:hidden">Claves sugeridas</p>
      <ol className="space-y-1.5">
        {resultado.top.map((c, i) => {
          const usando = c.code === enUso;
          const mp = mpInfo(c.mp);
          const recomendada = i === 0 && !fila.elegida && SUGERIR.has(revision.estado);
          return (
            <li key={c.code} className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-mono font-medium">{c.code}</span>
                  <span className={`text-xs font-semibold tabular-nums ${TEXTO_TONO[confianza(c.score).tono]}`}>{c.score} %</span>
                  {c.mp !== '0' ? (
                    <Badge tone={mp.tono} withIcon={false} className="font-medium">
                      {mp.etiqueta}
                    </Badge>
                  ) : null}
                  {presentar(c.confirmacion)?.clase === 'identica' ? (
                    <Badge tone="ok" withIcon={false} className="font-medium">
                      {ETIQUETA_IDENTICA}
                    </Badge>
                  ) : c.confirmacion ? (
                    <span title={`Parecida a «${c.confirmacion.descripcion}»`}>
                      <Badge tone="info" withIcon={false} className="font-medium">
                        Parecida a «{recortar(c.confirmacion.descripcion, 24)}»
                      </Badge>
                    </span>
                  ) : null}
                </p>
                <p className="line-clamp-2 text-xs break-words text-ink-muted md:line-clamp-1" title={c.desc}>
                  {c.desc}
                </p>
              </div>
              {usando ? (
                <span className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-medium text-ok">
                  <Icon name="check" size={14} />
                  {fila.elegida ? 'En uso' : 'Actual'}
                </span>
              ) : (
                <Button
                  size="sm"
                  variant={recomendada ? 'primary' : 'secondary'}
                  className="shrink-0"
                  onClick={() => usarClave(a.id, c.code, avisar)}
                  aria-label={`Usar la clave ${c.code} en «${a.descripcion}» y confirmarla`}
                >
                  Usar
                </Button>
              )}
            </li>
          );
        })}
      </ol>
      {reportar}
    </div>
  );
}
