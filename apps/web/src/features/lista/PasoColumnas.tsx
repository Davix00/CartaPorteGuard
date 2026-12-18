import { useMemo, useState } from 'react';
import { Button, Callout, Card, EmptyState, Icon, Table, type Column } from '../../ui/index.ts';
import { useCatalogo, useEstadoConfirmaciones } from '../../worker/index.ts';
import { armarArticulos, CAMPOS, contarColumnas, letraColumna, MAX_ARTICULOS, type Articulo, type Campo } from './columnas.ts';
import { EncabezadoPaso } from './EncabezadoPaso.tsx';
import { deOrigen } from './estados.ts';
import { pedirFoco } from './foco.ts';
import { Selector, type OpcionSelector } from './Selector.tsx';
import type { EstadoSesion } from './sesion.ts';
import { sesionLista } from './useSesionLista.ts';

const num = (n: number) => n.toLocaleString('es-MX');
const recortar = (s: string, n = 32) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const OPCIONALES: readonly Campo[] = ['codigo', 'onu', 'embalaje'];
const FILAS_MUESTRA = 5;

/** Paso 2: confirmar qué columna es cuál, con vista previa de las primeras filas. */
export function PasoColumnas({ estado }: { estado: EstadoSesion }) {
  const { api, carga } = useCatalogo();
  const confirmaciones = useEstadoConfirmaciones();
  const { hojas, hoja: iHoja, encabezado, columnas, origen } = estado;
  const hoja = hojas[iHoja];
  const filas = useMemo(() => hoja?.filas ?? [], [hoja]);
  const armado = useMemo(() => armarArticulos(filas, encabezado, columnas, hoja?.inicio ?? 1), [filas, encabezado, columnas, hoja?.inicio]);

  const opciones = useMemo<OpcionSelector[]>(() => {
    const n = contarColumnas(filas);
    const titulos = encabezado >= 0 ? (filas[encabezado] ?? []) : [];
    const datos = filas.slice(encabezado + 1, encabezado + 60);
    return Array.from({ length: n }, (_, j) => {
      const titulo = titulos[j];
      const ejemplo = datos.find((f) => f[j])?.[j];
      const detalle = titulo ? ` · ${recortar(titulo)}` : ejemplo ? ` · p. ej. «${recortar(ejemplo, 28)}»` : ' · (vacía)';
      return { valor: j, texto: `Columna ${letraColumna(j)}${detalle}` };
    });
  }, [filas, encabezado]);

  const sinColumna: OpcionSelector = { valor: -1, texto: 'No la tengo' };
  const [masColumnas, setMasColumnas] = useState(() => OPCIONALES.some((c) => columnas[c] >= 0));
  const n = armado.articulos.length;
  const puedeValidar = columnas.descripcion >= 0 && n > 0 && carga.estado !== 'error';

  async function validar() {
    pedirFoco();
    await sesionLista.validar(api, { versionConfirmaciones: confirmaciones.cargadas ? confirmaciones.version : null });
    pedirFoco();
  }

  function selector(campo: Campo) {
    const info = CAMPOS.find((c) => c.campo === campo);
    if (!info) return null;
    return (
      <Selector
        key={campo}
        label={
          <>
            {info.etiqueta}
            {info.obligatorio ? null : <span className="font-normal text-ink-muted"> (opcional)</span>}
          </>
        }
        hint={info.ayuda}
        valor={columnas[campo]}
        opciones={info.obligatorio ? opciones : [sinColumna, ...opciones]}
        onCambio={(j) => sesionLista.fijarColumna(campo, j)}
      />
    );
  }

  const muestra: Column<Articulo>[] = [
    { id: 'fila', header: 'Fila', className: 'w-16 text-ink-muted', cell: (a) => <span className="font-mono">{a.fila}</span> },
    ...(columnas.codigo >= 0 ? [{ id: 'codigo', header: 'Código', cell: (a: Articulo) => <span className="font-mono">{a.codigo || '—'}</span> }] : []),
    { id: 'descripcion', header: 'Descripción', primary: true, cell: (a) => a.descripcion },
    {
      id: 'clave',
      header: 'Clave actual',
      cell: (a) => (a.clave ? <span className="font-mono">{a.clave}</span> : <span className="text-ink-muted">{a.claveTexto ? `«${a.claveTexto}» (no es clave)` : 'Sin clave'}</span>),
    },
    ...(columnas.onu >= 0 ? [{ id: 'onu', header: 'Clave ONU', cell: (a: Articulo) => <span className="font-mono">{a.onu || '—'}</span> }] : []),
    ...(columnas.embalaje >= 0 ? [{ id: 'embalaje', header: 'Embalaje', cell: (a: Articulo) => <span className="font-mono">{a.embalaje || '—'}</span> }] : []),
  ];


  return (
    <Card as="section" aria-labelledby="lista-columnas">
      <EncabezadoPaso
        id="lista-columnas"
        titulo="Revisa las columnas"
        descripcion={
          <>
            Leímos {num(filas.filter((f) => f.some(Boolean)).length)} filas {deOrigen(origen)}
            {hojas.length > 1 && hoja ? ` (hoja «${hoja.nombre}»)` : ''}. Confirma cuál columna es cuál antes de validar.
          </>
        }
        acciones={
          <Button
            variant="ghost"
            size="sm"
            icon="izquierda"
            onClick={() => {
              pedirFoco();
              sesionLista.reiniciar();
            }}
          >
            Cambiar lista
          </Button>
        }
      />

      <div className="space-y-4">
        {estado.aviso ? <Callout tone="info">{estado.aviso}</Callout> : null}
        {estado.error ? (
          <Callout tone="error" title="Algo salió mal">
            {estado.error}
          </Callout>
        ) : null}
        {!estado.seguro ? (
          <Callout tone="advertencia" title="Revisa qué columna es cuál">
            No encontramos encabezados claros, así que elegimos las columnas por su contenido. Corrígelas si no coinciden.
          </Callout>
        ) : null}

        {hojas.length > 1 ? (
          <Selector
            label="Hoja del libro"
            valor={iHoja}
            opciones={hojas.map((h, i) => ({ valor: i, texto: h.nombre }))}
            onCambio={(i) => sesionLista.elegirHoja(i)}
            className="sm:max-w-sm"
          />
        ) : null}

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem] text-ink">
          <input
            type="checkbox"
            checked={encabezado >= 0}
            onChange={(e) => sesionLista.fijarEncabezados(e.target.checked)}
            className="size-5 shrink-0 cursor-pointer accent-primary"
          />
          <span>
            La primera fila trae los títulos de las columnas
            {encabezado >= 0 && hoja ? <span className="text-ink-muted"> (fila {num(hoja.inicio + encabezado)})</span> : null}
          </span>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          {selector('descripcion')}
          {selector('clave')}
        </div>

        <details open={masColumnas} onToggle={(e) => setMasColumnas(e.currentTarget.open)} className="group rounded-control border border-line">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control px-4 py-2 text-[0.9375rem] font-medium text-ink hover:bg-overlay [&::-webkit-details-marker]:hidden">
            <Icon name="derecha" size={16} className="shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-90" />
            Más columnas (opcionales): código, material peligroso y embalaje
          </summary>
          <div className="grid gap-4 border-t border-line px-4 pt-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">{OPCIONALES.map(selector)}</div>
        </details>

        <div>
          <h3 className="text-sm font-semibold text-ink">Así leímos tus primeras filas</h3>
          <p className="mb-3 text-sm text-ink-muted">
            {n ? (
              <>
                <strong className="font-semibold text-ink">{num(n)}</strong> {n === 1 ? 'artículo' : 'artículos'} para validar
                {armado.sinDescripcion ? ` · ${num(armado.sinDescripcion)} ${armado.sinDescripcion === 1 ? 'fila' : 'filas'} sin descripción se omitirán` : ''}.
              </>
            ) : (
              'Ninguna fila tiene texto en la columna de descripción.'
            )}
          </p>
          <Table
            columns={muestra}
            rows={armado.articulos.slice(0, FILAS_MUESTRA)}
            rowKey={(a) => String(a.id)}
            caption="Vista previa de las primeras filas"
            dense
            empty={<EmptyState icon="lista" title="Sin artículos que validar" description="Elige la columna que tiene la descripción de los artículos." className="rounded-card border border-line" />}
          />
        </div>

        {armado.recortadas ? (
          <Callout tone="advertencia" title={`Solo se validarán los primeros ${num(MAX_ARTICULOS)} artículos`}>
            Tu lista trae {num(armado.recortadas)} artículos más. Divídela en varios archivos para revisarlos todos.
          </Callout>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button variant="primary" size="lg" icon="check" disabled={!puedeValidar} onClick={() => void validar()}>
            {n ? `Validar ${num(n)} ${n === 1 ? 'artículo' : 'artículos'}` : 'Validar'}
          </Button>
          {carga.estado === 'cargando' ? <span className="text-sm text-ink-muted">El catálogo sigue cargando; empezaremos en cuanto esté listo.</span> : null}
          {carga.estado === 'error' ? <span className="text-sm text-error">Sin catálogo no se puede validar: reintenta la carga arriba.</span> : null}
        </div>
      </div>
    </Card>
  );
}
