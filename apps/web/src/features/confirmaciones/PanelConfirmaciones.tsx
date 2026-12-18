/**
 * Panel "Mis confirmaciones": cuántas hay, buscar y borrar una, importar y
 * exportar (CSV `descripcion,clave` o JSON) y borrar todas. Todo pasa por el
 * worker del catálogo; aquí solo se pinta.
 *
 * Es un diálogo modal: los avisos se muestran dentro del panel (los toasts de
 * la página quedarían detrás del fondo del diálogo).
 */
import { motion } from 'motion/react';
import { useState } from 'react';
import { aparecer, Button, Callout, Card, Icon } from '../../ui/index.ts';
import { useCatalogo, useEstadoConfirmaciones } from '../../worker/index.ts';
import { Dialogo } from './Dialogo.tsx';
import { ImportarConfirmaciones } from './ImportarConfirmaciones.tsx';
import { ListaConfirmaciones } from './ListaConfirmaciones.tsx';
import { cerrarConfirmaciones, usePanelConfirmaciones } from './panel.ts';
import { cantidad, descargarTexto, TEXTO_PRIVACIDAD, type Aviso } from './textos.ts';

export function PanelConfirmaciones() {
  const abierto = usePanelConfirmaciones();
  return (
    <Dialogo
      abierto={abierto}
      onCerrar={cerrarConfirmaciones}
      titulo="confirmaciones-titulo"
      className="h-dvh max-h-dvh w-full max-w-full sm:h-auto sm:max-h-[min(92dvh,56rem)] sm:w-[calc(100%-2rem)] sm:max-w-4xl"
    >
      <Contenido />
    </Dialogo>
  );
}

function Contenido() {
  const { api, listo } = useCatalogo();
  const estado = useEstadoConfirmaciones();
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [exportando, setExportando] = useState<'csv' | 'json' | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [borrando, setBorrando] = useState(false);

  async function exportar(formato: 'csv' | 'json') {
    setExportando(formato);
    try {
      const archivo = await api.exportarConfirmaciones(formato);
      descargarTexto(archivo.nombre, archivo.contenido, archivo.tipo);
      setAviso({ tono: 'ok', texto: `Exportaste ${cantidad(archivo.cantidad)} en ${archivo.nombre}.` });
    } catch (e) {
      setAviso({ tono: 'error', texto: `No se pudo exportar: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setExportando(null);
    }
  }

  async function borrarTodas() {
    setBorrando(true);
    try {
      const n = await api.borrarConfirmaciones();
      setAviso({ tono: 'ok', texto: `Borraste ${cantidad(n)} de este navegador.` });
      setConfirmarBorrado(false);
    } catch (e) {
      setAviso({ tono: 'error', texto: `No se pudieron borrar: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBorrando(false);
    }
  }

  const hay = estado.total > 0;

  return (
    <motion.div variants={aparecer} initial="oculto" animate="visible" className="h-full sm:h-auto">
      <Card padding="none" className="flex h-full max-h-[inherit] flex-col overflow-hidden rounded-none sm:h-auto sm:max-h-[min(92dvh,56rem)] sm:rounded-card">
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2 id="confirmaciones-titulo" className="text-lg font-semibold tracking-tight text-ink">
              Mis confirmaciones
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              {estado.cargadas ? (
                <>
                  <span className="font-semibold text-ink tabular-nums">{estado.total.toLocaleString('es-MX')}</span>{' '}
                  {estado.total === 1 ? 'descripción con su clave' : 'descripciones con su clave'}. Se usan primero al clasificar y al validar listas.
                </>
              ) : (
                'Leyendo tus confirmaciones…'
              )}
            </p>
          </div>
          <Button variant="ghost" size="md" icon="cerrar" onClick={cerrarConfirmaciones} aria-label="Cerrar Mis confirmaciones" className="-mr-2 shrink-0 px-3" />
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <Icon name="candado" size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>{TEXTO_PRIVACIDAD}</span>
          </p>

          {!estado.persistente ? (
            <Callout tone="advertencia" title="Este navegador no deja guardarlas">
              Funcionan mientras esta pestaña siga abierta, pero se pierden al cerrarla (modo privado o sin espacio). Expórtalas para no perderlas.
            </Callout>
          ) : null}
          {estado.sinClaveVigente ? (
            <Callout tone="advertencia" title={`${cantidad(estado.sinClaveVigente)} con claves que ya no están en el catálogo del SAT`}>
              Se ignoran al clasificar. Búscalas por su clave para borrarlas o vuelve a confirmar la clave correcta.
            </Callout>
          ) : null}

          <section aria-labelledby="confirmaciones-acciones" className="space-y-3">
            <h3 id="confirmaciones-acciones" className="sr-only">
              Respaldar o compartir
            </h3>
            <div className="flex flex-wrap gap-2">
              <Button icon="descargar" loading={exportando === 'csv'} disabled={!hay || !listo || !!exportando} onClick={() => void exportar('csv')}>
                Exportar CSV
              </Button>
              <Button icon="descargar" loading={exportando === 'json'} disabled={!hay || !listo || !!exportando} onClick={() => void exportar('json')}>
                Exportar JSON
              </Button>
              <Button variant="danger" icon="cerrar" disabled={!hay || !listo} onClick={() => setConfirmarBorrado(true)} className="sm:ml-auto">
                Borrar todas
              </Button>
            </div>
            <p className="text-xs text-ink-muted">
              El CSV trae dos columnas, <span className="font-mono">descripcion,clave</span>: sirve para compartirlas con tus compañeros o abrirlas en Excel.
            </p>
          </section>

          <AvisoPanel aviso={aviso} onCerrar={() => setAviso(null)} />

          <ImportarConfirmaciones onAviso={setAviso} />

          <ListaConfirmaciones onAviso={setAviso} />
        </div>
      </Card>

      <Dialogo abierto={confirmarBorrado} onCerrar={() => setConfirmarBorrado(false)} titulo="borrar-todas-titulo" descripcion="borrar-todas-texto" alerta className="w-[calc(100%-2rem)] max-w-md">
        <Card>
          <h2 id="borrar-todas-titulo" className="text-lg font-semibold tracking-tight text-ink">
            ¿Borrar tus {cantidad(estado.total)}?
          </h2>
          <p id="borrar-todas-texto" className="mt-2 text-sm text-ink-muted">
            Se borran de este navegador y no se puede deshacer. Si quieres conservarlas, expórtalas antes.
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button autoFocus onClick={() => setConfirmarBorrado(false)}>
              Cancelar
            </Button>
            <Button icon="descargar" loading={exportando === 'csv'} onClick={() => void exportar('csv')}>
              Exportar CSV primero
            </Button>
            <Button variant="danger" loading={borrando} onClick={() => void borrarTodas()}>
              Borrar todas
            </Button>
          </div>
        </Card>
      </Dialogo>
    </motion.div>
  );
}

/** Resultado de la última acción del panel (región viva para lectores de pantalla). */
export function AvisoPanel({ aviso, onCerrar }: { aviso: Aviso | null; onCerrar(): void }) {
  return (
    <div role="status" aria-live="polite" className="empty:hidden">
      {aviso ? (
        <Callout tone={aviso.tono} title={aviso.texto}>
          <div className="mt-1 flex flex-wrap gap-2">
            {aviso.accion ? (
              <Button size="sm" onClick={aviso.accion.hacer}>
                {aviso.accion.texto}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={onCerrar}>
              Entendido
            </Button>
          </div>
        </Callout>
      ) : null}
    </div>
  );
}
