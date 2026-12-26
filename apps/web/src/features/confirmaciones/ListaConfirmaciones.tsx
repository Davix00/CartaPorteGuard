import { useDeferredValue, useEffect, useState } from 'react';
import { Button, EmptyState, Pagination, Table, TextInput, type Column } from '../../ui/index.ts';
import { useCatalogo, useEstadoConfirmaciones, type FilaConfirmacion, type PaginaConfirmaciones } from '../../worker/index.ts';
import { recortar, type Aviso } from './textos.ts';

const POR_PAGINA = 25;
const fecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' });

/** Buscar y borrar confirmaciones (paginado en el worker: aguanta decenas de miles). */
export function ListaConfirmaciones({ onAviso }: { onAviso(a: Aviso | null): void }) {
  const { api, listo } = useCatalogo();
  const { version, total } = useEstadoConfirmaciones();
  const [busqueda, setBusqueda] = useState('');
  const diferida = useDeferredValue(busqueda);
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState<PaginaConfirmaciones | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);

  useEffect(() => {
    if (!listo) return;
    let vigente = true;
    void api.listarConfirmaciones(diferida, pagina * POR_PAGINA, POR_PAGINA).then((d) => {
      if (!vigente) return;
      // Si se borró lo último de la página, regresa a la anterior.
      if (!d.filas.length && pagina > 0 && d.coincidencias > 0) setPagina(Math.max(0, Math.ceil(d.coincidencias / POR_PAGINA) - 1));
      else setDatos(d);
    });
    return () => {
      vigente = false;
    };
  }, [api, listo, diferida, pagina, version]);

  async function borrar(f: FilaConfirmacion) {
    setOcupada(f.llave);
    try {
      await api.confirmar([{ descripcion: f.descripcion, clave: null }]);
      onAviso({
        tono: 'ok',
        texto: `Borraste la confirmación de «${recortar(f.descripcion)}» (${f.clave}).`,
        accion: {
          texto: 'Deshacer',
          hacer: () => {
            void api.confirmar([{ descripcion: f.descripcion, clave: f.clave }]).then(() => onAviso({ tono: 'ok', texto: `Recuperaste la confirmación de «${recortar(f.descripcion)}».` }));
          },
        },
      });
    } catch (e) {
      onAviso({ tono: 'error', texto: `No se pudo borrar: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setOcupada(null);
    }
  }

  const columnas: Column<FilaConfirmacion>[] = [
      { id: 'descripcion', header: 'Descripción', primary: true, className: 'md:w-[44%]', cell: (f) => <span className="break-words">{f.descripcion}</span> },
      {
        id: 'clave',
        header: 'Clave',
        className: 'md:w-[34%]',
        cell: (f) => (
          <div className="min-w-0">
            <p className="font-mono font-semibold">{f.clave}</p>
            <p className={f.descripcionSat ? 'line-clamp-2 text-xs text-ink-muted' : 'text-xs font-medium text-warn'}>
              {f.descripcionSat ?? 'Ya no está en el catálogo del SAT: se ignora'}
            </p>
          </div>
        ),
      },
      { id: 'fecha', header: 'Fecha', className: 'md:w-[12%] whitespace-nowrap text-ink-muted', cell: (f) => fecha.format(f.fecha) },
      {
        id: 'acciones',
        header: 'Acciones',
        mobileLabel: '',
        align: 'end',
        className: 'md:w-[10%]',
        cell: (f) => (
          <Button
            size="sm"
            variant="ghost"
            icon="cerrar"
            loading={ocupada === f.llave}
            onClick={() => void borrar(f)}
            aria-label={`Borrar la confirmación de «${f.descripcion}» (${f.clave})`}
          >
            Borrar
          </Button>
        ),
      },
  ];

  const paginas = Math.max(1, Math.ceil((datos?.coincidencias ?? 0) / POR_PAGINA));
  const q = busqueda.trim();

  return (
    <section aria-labelledby="confirmaciones-lista" className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h3 id="confirmaciones-lista" className="text-base font-semibold tracking-tight text-ink">
          Tus confirmaciones
        </h3>
        <TextInput
          type="search"
          label="Buscar confirmaciones"
          hideLabel
          placeholder="Buscar por descripción o clave"
          value={busqueda}
          onChange={(e) => {
            setBusqueda(e.target.value);
            setPagina(0);
          }}
          className="sm:w-72"
          disabled={!total && !q}
        />
      </div>
      {datos && q ? (
        <p className="text-sm text-ink-muted" aria-live="polite">
          {datos.coincidencias.toLocaleString('es-MX')} de {datos.total.toLocaleString('es-MX')} con «{q}»
        </p>
      ) : null}
      <Table
        columns={columnas}
        rows={datos?.filas ?? []}
        rowKey={(f) => f.llave}
        caption="Confirmaciones guardadas en este navegador"
        dense
        empty={
          q ? (
            <EmptyState
              icon="buscar"
              title={`Ninguna confirmación coincide con «${q}»`}
              description="Busca por una palabra de la descripción o por los primeros dígitos de la clave."
              className="rounded-card border border-line"
            />
          ) : (
            <EmptyState
              icon="check"
              title="Aún no tienes confirmaciones"
              description="Usa «Confirmar esta clave» o «Usar esta» al buscar uno por uno, «Usar» en la lista completa, o importa un CSV o JSON."
              className="rounded-card border border-line"
            />
          )
        }
      />
      <Pagination page={pagina} pageCount={paginas} onChange={setPagina} total={datos?.coincidencias ?? 0} itemLabel="confirmaciones" />
    </section>
  );
}
