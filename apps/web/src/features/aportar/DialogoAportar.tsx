import { motion } from 'motion/react';
import { useEffect, useRef, type FormEvent } from 'react';
import { aparecer, Button, Callout, Card, Icon, TextArea, TextInput } from '../../ui/index.ts';
import { Dialogo } from '../confirmaciones/Dialogo.tsx';
import { AvisoNoEnviado, AvisoPersonales, CampoTrampa, NotaPrivacidad, NotaSimulada } from '../reportar/Avisos.tsx';
import { ENTREGA } from '../reportar/entrega.ts';
import { buscarPersonales } from '../reportar/personales.ts';
import { enLinea, MAXIMO_DESCRIPCION } from './aporte.ts';
import { sesionAporte, useAporte } from './panel.ts';
import type { EstadoAporte, SesionAporte } from './sesion.ts';

const ID_TITULO = 'aportar-titulo';
const idCampo = (campo: string) => `aportar-${campo}`;

/** Compartir una clave, sin salir del resultado. `onCerrado`: a dónde va el foco si el botón que lo abrió ya no está. */
export function DialogoAportar({ onCerrado }: { onCerrado(): void }) {
  const estado = useAporte();
  const enviado = estado.envio.estado === 'enviado';
  const cerrar = () => {
    if (!estado.abierto) return;
    sesionAporte.cerrar();
    // La invitación desaparece al enviar: el navegador no tiene a qué devolverle el foco.
    if (enviado) window.setTimeout(onCerrado, 0);
  };
  return (
    <Dialogo
      abierto={estado.abierto}
      onCerrar={cerrar}
      titulo={ID_TITULO}
      className="h-dvh max-h-dvh w-full max-w-full sm:h-auto sm:max-h-[min(92dvh,56rem)] sm:w-[calc(100%-2rem)] sm:max-w-2xl"
    >
      <motion.div variants={aparecer} initial="oculto" animate="visible" className="h-full sm:h-auto">
        <Card padding="none" surface="solid" className="flex h-full max-h-[inherit] flex-col overflow-hidden rounded-none sm:h-auto sm:max-h-[min(92dvh,56rem)] sm:rounded-card">
          <header className="flex items-start justify-between gap-4 border-b border-line px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
            <div className="min-w-0">
              <h2 id={ID_TITULO} className="text-lg font-semibold tracking-tight">
                Compartir una clave
              </h2>
              <Subtitulo key={enviado ? 'enviado' : 'datos'} texto={enviado ? 'Clave enviada' : 'Revisa y corrige lo que quieras antes de enviar'} />
            </div>
            <Button variant="ghost" icon="cerrar" onClick={cerrar} aria-label="Cerrar Compartir una clave" className="-mr-2 shrink-0 px-3" />
          </header>
          {enviado ? <Enviado onCerrar={cerrar} /> : <Formulario sesion={sesionAporte} estado={estado} simulada={!!ENTREGA.simulada} onCerrar={cerrar} />}
        </Card>
      </motion.div>
    </Dialogo>
  );
}

/** Recibe el foco al abrir y al enviar. Espera un cuadro porque `showModal()` lo pone en «Cerrar». */
function Subtitulo({ texto }: { texto: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const c = requestAnimationFrame(() => ref.current?.focus());
    return () => cancelAnimationFrame(c);
  }, []);
  return (
    <p ref={ref} tabIndex={-1} className="mt-0.5 text-sm text-ink-muted outline-none">
      {texto}
    </p>
  );
}

/** El aviso de que no salió va al final: en pantallas chicas quedaría fuera de la vista. */
const aLaVista = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

/** Los dos datos editables y, a la vista, el texto exacto que saldrá. */
export function Formulario({ sesion, estado, simulada, onCerrar }: { sesion: SesionAporte; estado: EstadoAporte; simulada: boolean; onCerrar(): void }) {
  const { descripcion, clave, enCatalogo, revisado, envio } = estado;
  const trampa = useRef<HTMLInputElement>(null);
  const enviando = envio.estado === 'enviando';
  const errores = revisado ? sesion.errores() : {};
  // Que la clave no existe se dice en cuanto se sabe, sin esperar a enviar.
  const errorClave = errores.clave ?? (enCatalogo.estado === 'no-existe' ? sesion.errores().clave : undefined);
  const datos = buscarPersonales(enLinea(descripcion)) /* como se va a enviar */;
  const texto = sesion.texto();

  const enfocar = (campo: string) => requestAnimationFrame(() => document.getElementById(idCampo(campo))?.focus());
  const enviar = async (ev: FormEvent) => {
    ev.preventDefault();
    const [primero] = Object.keys(await sesion.enviar(trampa.current?.value));
    // El error aparece al pintar de nuevo; el foco en su campo hace que el lector lo lea.
    if (primero) enfocar(primero);
  };

  return (
    <form noValidate onSubmit={(ev) => void enviar(ev)} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
        <TextArea
          id={idCampo('descripcion')}
          label="Descripción del artículo"
          hint="Solo el artículo, sin el nombre de tu empresa ni de tus clientes."
          error={errores.descripcion}
          rows={2}
          value={descripcion}
          readOnly={enviando}
          onChange={(ev) => sesion.cambiarDescripcion(ev.target.value)}
          maxLength={MAXIMO_DESCRIPCION}
          aria-required
        />
        <div role="status">
          {datos.length ? (
            <AvisoPersonales
              datos={datos}
              deshabilitado={enviando}
              onQuitar={() => {
                sesion.quitarPersonales();
                enfocar('descripcion');
              }}
            />
          ) : null}
        </div>
        <div>
          <TextInput
            id={idCampo('clave')}
            label="Clave que le queda"
            hint="8 dígitos, del catálogo c_ClaveProdServCP."
            error={errorClave}
            value={clave}
            readOnly={enviando}
            onChange={(ev) => sesion.cambiarClave(ev.target.value)}
            inputMode="numeric"
            autoComplete="off"
            maxLength={30}
            aria-required
            className="sm:max-w-72"
          />
          <p role="status" className="mt-1.5 text-sm text-ink empty:hidden">
            {enCatalogo.estado === 'existe' ? (
              <span className="inline-flex items-start gap-1.5">
                <Icon name="check" size={16} className="mt-0.5 shrink-0 text-ok" />
                <span>
                  <span className="sr-only">La clave es: </span>
                  {enCatalogo.desc}
                </span>
              </span>
            ) : null}
          </p>
        </div>

        <section aria-labelledby={idCampo('todo')}>
          <h3 id={idCampo('todo')} className="text-sm font-semibold text-ink">
            Esto es todo lo que se envía
          </h3>
          <p className="mt-0.5 text-sm text-ink-muted">Nada de tu lista, tu XML ni tus otras confirmaciones.</p>
          <pre className="mt-2 rounded-control border border-line bg-surface-2 px-3.5 py-3 font-mono text-[0.8125rem] leading-relaxed break-words whitespace-pre-wrap text-ink">{texto}</pre>
        </section>

        <div className="flex items-start gap-2 text-sm text-ink-muted">
          <Icon name="candado" size={18} className="mt-0.5 shrink-0 text-primary" />
          <div className="space-y-1">
            {datos.length ? null : <p>Revisa que no haya nombres ni direcciones: esos no los podemos detectar.</p>}
            <p>Una persona revisa cada clave antes de agregarla. Enviarla no cambia tus resultados ni los de nadie más.</p>
          </div>
        </div>

        {envio.estado === 'listo' || envio.estado === 'enviando' || envio.estado === 'enviado' ? null : (
          <div ref={aLaVista}>
            <AvisoNoEnviado envio={envio} texto={texto} copiar="Copiar el texto" cosas="aportes" />
          </div>
        )}
        <NotaPrivacidad />
        {simulada ? <NotaSimulada /> : null}
        <CampoTrampa ref={trampa} />
      </div>
      <p role="status" className="sr-only">
        {enviando ? 'Enviando la clave…' : ''}
      </p>
      <div className="flex flex-col-reverse gap-2 border-t border-line px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
        <Button onClick={onCerrar}>Cancelar</Button>
        {/* Sin `disabled` mientras envía: conserva el foco del teclado; la sesión ignora el segundo clic. */}
        <Button type="submit" variant="primary" aria-disabled={enviando || undefined} className="aria-disabled:opacity-55">
          {enviando ? 'Enviando…' : datos.length ? 'Enviar así' : envio.estado === 'listo' ? 'Enviar' : 'Intentar de nuevo'}
        </Button>
      </div>
    </form>
  );
}

function Enviado({ onCerrar }: { onCerrar(): void }) {
  return (
    <>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
        <Callout tone="ok" title="Gracias, la recibimos">
          La revisaremos antes de agregarla. No pedimos tus datos, así que no podremos responderte.
        </Callout>
        {ENTREGA.simulada ? <NotaSimulada /> : null}
      </div>
      <div className="flex flex-col gap-2 border-t border-line px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
        <Button variant="primary" onClick={onCerrar}>
          Cerrar
        </Button>
      </div>
    </>
  );
}
