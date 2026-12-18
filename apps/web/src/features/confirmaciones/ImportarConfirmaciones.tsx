import { useState, type ReactNode } from 'react';
import { Button, Callout, cn, Dropzone, Icon, SegmentedControl, Spinner, type NombreIcono } from '../../ui/index.ts';
import { useCatalogo, type ModoImportacion, type PrevioImportacion, type ResumenImportacion } from '../../worker/index.ts';
import { decodificarTexto, type FilaInvalida } from './formato.ts';
import { cantidad, type Aviso } from './textos.ts';

type Paso =
  | { tipo: 'inicio' }
  | { tipo: 'leyendo'; nombre: string }
  | { tipo: 'previo'; previo: PrevioImportacion }
  | { tipo: 'resumen'; resumen: ResumenImportacion }
  | { tipo: 'error'; nombre: string; mensaje: string };

const num = (n: number) => n.toLocaleString('es-MX');
/** Cantidad con la palabra en singular o plural: `plural(1, 'nueva', 'nuevas')` → «1 nueva». */
const plural = (n: number, uno: string, varios: string) => `${num(n)} ${n === 1 ? uno : varios}`;
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** Filas inválidas que se listan (el resto se resume). */
const MAX_INVALIDAS = 100;

/** Importar un CSV o JSON: primero se lee y se muestra qué trae; después se elige combinar o reemplazar. */
export function ImportarConfirmaciones({ onAviso }: { onAviso(a: Aviso | null): void }) {
  const { api, listo } = useCatalogo();
  const [paso, setPaso] = useState<Paso>({ tipo: 'inicio' });
  const [modo, setModo] = useState<ModoImportacion>('combinar');
  const [aplicando, setAplicando] = useState(false);

  async function analizar(texto: string, nombre: string) {
    setPaso({ tipo: 'leyendo', nombre });
    onAviso(null);
    try {
      const previo = await api.analizarImportacion(texto, nombre);
      setModo('combinar');
      setPaso({ tipo: 'previo', previo });
    } catch (e) {
      setPaso({ tipo: 'error', nombre, mensaje: mensaje(e) });
    }
  }

  async function recibir(archivos: File[]) {
    const archivo = archivos[0];
    if (!archivo) return;
    try {
      await analizar(decodificarTexto(new Uint8Array(await archivo.arrayBuffer())), archivo.name);
    } catch (e) {
      setPaso({ tipo: 'error', nombre: archivo.name, mensaje: mensaje(e) });
    }
  }

  async function aplicar(previo: PrevioImportacion) {
    setAplicando(true);
    try {
      setPaso({ tipo: 'resumen', resumen: await api.aplicarImportacion(previo.ficha, modo) });
    } catch (e) {
      setPaso({ tipo: 'error', nombre: previo.nombre, mensaje: mensaje(e) });
    } finally {
      setAplicando(false);
    }
  }

  const conZona = paso.tipo === 'inicio' || paso.tipo === 'error' || paso.tipo === 'leyendo';

  return (
    <section aria-labelledby="confirmaciones-importar" className="space-y-3">
      <div>
        <h3 id="confirmaciones-importar" className="text-base font-semibold tracking-tight text-ink">
          Importar
        </h3>
        <p className="mt-0.5 text-sm text-ink-muted">
          Un CSV con descripción y clave (separado por coma o punto y coma, con o sin encabezado) o el JSON que exporta esta página. También puedes pegar dos
          columnas copiadas de Excel.
        </p>
      </div>

      {conZona ? (
        <Dropzone
          compact
          accept=".csv,.json,.txt,.tsv"
          title="Arrastra un CSV o JSON aquí, o haz clic para elegirlo"
          hint="Nada se sube: el archivo se lee en tu navegador."
          onFiles={(f) => void recibir(f)}
          onText={(t) => void analizar(t, 'Texto pegado')}
          disabled={!listo || paso.tipo === 'leyendo'}
        />
      ) : null}

      <div aria-live="polite" className="space-y-3 empty:hidden">
        {paso.tipo === 'leyendo' ? (
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <Spinner /> Leyendo «{paso.nombre}»…
          </p>
        ) : null}
        {paso.tipo === 'error' ? (
          <Callout tone="error" title={`No pudimos importar «${paso.nombre}»`}>
            {paso.mensaje}
          </Callout>
        ) : null}
        {paso.tipo === 'previo' ? (
          <Previo previo={paso.previo} modo={modo} onModo={setModo} aplicando={aplicando} onAplicar={() => void aplicar(paso.previo)} onCancelar={() => setPaso({ tipo: 'inicio' })} />
        ) : null}
        {paso.tipo === 'resumen' ? <Resumen resumen={paso.resumen} onOtro={() => setPaso({ tipo: 'inicio' })} /> : null}
      </div>
    </section>
  );
}

function Previo({
  previo: p,
  modo,
  onModo,
  aplicando,
  onAplicar,
  onCancelar,
}: {
  previo: PrevioImportacion;
  modo: ModoImportacion;
  onModo(m: ModoImportacion): void;
  aplicando: boolean;
  onAplicar(): void;
  onCancelar(): void;
}) {
  return (
    <div className="space-y-4 rounded-card border border-line bg-surface-2/50 p-4">
      <div>
        <p className="font-semibold text-ink">
          «{p.nombre}»: {num(p.validas)} {p.validas === 1 ? 'confirmación válida' : 'confirmaciones válidas'}
        </p>
        <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
          <Dato icono="ok" tono="text-ok">
            {plural(p.nuevas, 'nueva', 'nuevas')}
          </Dato>
          <Dato icono="circulo" tono="text-ink-muted">
            {plural(p.iguales, 'duplicada: ya la tienes igual', 'duplicadas: ya las tienes igual')}
          </Dato>
          <Dato icono="alerta" tono={p.actualizadas ? 'text-warn' : 'text-ink-muted'}>
            {plural(p.actualizadas, 'con otra clave: se actualiza', 'con otra clave: se actualizan')}
          </Dato>
          {p.repetidas ? (
            <Dato icono="info" tono="text-primary">
              {plural(p.repetidas, 'repetida en el archivo: cuenta la última', 'repetidas en el archivo: cuenta la última')}
            </Dato>
          ) : null}
          {p.invalidas.length ? (
            <Dato icono="error" tono="text-error">
              {num(p.invalidas.length)} {p.invalidas.length === 1 ? 'fila inválida' : 'filas inválidas'}: no se importan
            </Dato>
          ) : null}
        </ul>
      </div>

      {p.validas ? (
        <div className="space-y-2">
          <SegmentedControl
            label="Cómo importar"
            options={[
              { value: 'combinar', label: 'Combinar' },
              { value: 'reemplazar', label: 'Reemplazar' },
            ]}
            value={modo}
            onChange={onModo}
          />
          <p className="text-sm text-ink-muted">
            {modo === 'combinar'
              ? `Agrega ${num(p.nuevas)} y actualiza ${num(p.actualizadas)}; conservas tus demás confirmaciones.`
              : `Borra tus ${cantidad(p.actuales)} y deja solo las ${num(p.validas)} del archivo.`}
          </p>
        </div>
      ) : (
        <p className="text-sm text-ink">El archivo no trae confirmaciones válidas.</p>
      )}

      <FilasInvalidas invalidas={p.invalidas} />

      <div className="flex flex-wrap gap-2">
        <Button variant={modo === 'reemplazar' ? 'danger' : 'primary'} icon="subir" disabled={!p.validas} loading={aplicando} onClick={onAplicar}>
          {modo === 'reemplazar' ? `Reemplazar con ${num(p.validas)}` : `Importar ${num(p.validas)}`}
        </Button>
        <Button variant="ghost" onClick={onCancelar} disabled={aplicando}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function Resumen({ resumen: r, onOtro }: { resumen: ResumenImportacion; onOtro(): void }) {
  const importadas = r.nuevas + r.actualizadas;
  return (
    <Callout tone={importadas ? 'ok' : 'info'} title={`${r.modo === 'reemplazar' ? 'Reemplazaste tus confirmaciones con' : 'Importaste'} «${r.nombre}»`}>
      <ul className="mt-1 grid gap-x-6 gap-y-1 text-sm text-ink sm:grid-cols-2">
        <li>
          <strong className="tabular-nums">{num(r.nuevas)}</strong> {r.nuevas === 1 ? 'importada nueva' : 'importadas nuevas'}
        </li>
        <li>
          <strong className="tabular-nums">{num(r.actualizadas)}</strong> {r.actualizadas === 1 ? 'actualizada (tenía otra clave)' : 'actualizadas (tenían otra clave)'}
        </li>
        <li>
          <strong className="tabular-nums">{num(r.iguales + r.repetidas)}</strong> {r.iguales + r.repetidas === 1 ? 'duplicada' : 'duplicadas'}
          {r.repetidas ? ` (${plural(r.repetidas, 'repetida', 'repetidas')} en el archivo)` : ''}
        </li>
        <li>
          <strong className="tabular-nums">{num(r.invalidas.length)}</strong> {r.invalidas.length === 1 ? 'inválida' : 'inválidas'}
        </li>
        {r.modo === 'reemplazar' && r.borradas ? (
          <li className="sm:col-span-2">
            Se borraron <strong className="tabular-nums">{num(r.borradas)}</strong> que tenías y no venían en el archivo.
          </li>
        ) : null}
      </ul>
      <p className="mt-2">Ahora tienes {cantidad(r.total)}.</p>
      <FilasInvalidas invalidas={r.invalidas} className="mt-2" />
      <Button size="sm" className="mt-3" onClick={onOtro}>
        Importar otro archivo
      </Button>
    </Callout>
  );
}

function Dato({ icono, tono, children }: { icono: NombreIcono; tono: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-1.5 text-ink">
      <Icon name={icono} size={16} className={cn('mt-0.5 shrink-0', tono)} />
      <span>{children}</span>
    </li>
  );
}

/** Número de fila y motivo de cada fila que no se importa. */
function FilasInvalidas({ invalidas, className }: { invalidas: readonly FilaInvalida[]; className?: string }) {
  if (!invalidas.length) return null;
  const visibles = invalidas.slice(0, MAX_INVALIDAS);
  return (
    <details open={invalidas.length <= 5} className={cn('rounded-control border border-line bg-surface text-sm', className)}>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 font-medium text-ink">
        <Icon name="error" size={16} className="text-error" />
        {invalidas.length === 1 ? 'Fila inválida' : `Filas inválidas (${num(invalidas.length)})`}
      </summary>
      <ul className="max-h-48 space-y-1 overflow-y-auto border-t border-line px-3 py-2">
        {visibles.map((f) => (
          <li key={`${f.fila}-${f.motivo}`} className="flex gap-2 text-ink-muted">
            <span className="shrink-0 font-mono whitespace-nowrap text-ink">Fila {f.fila}</span>
            <span className="min-w-0">{f.motivo}</span>
          </li>
        ))}
        {invalidas.length > visibles.length ? <li className="text-ink-muted">…y {num(invalidas.length - visibles.length)} más.</li> : null}
      </ul>
    </details>
  );
}
