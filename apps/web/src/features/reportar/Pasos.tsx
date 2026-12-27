/**
 * El reporte por pasos: primero los datos, luego el texto exacto que saldrá, editable, y al final si
 * se envió. Es lo único de la herramienta que sale del navegador, y solo con el botón «Enviar».
 */
import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { Button, Callout, cn, CopyButton, Icon, TextArea, TextInput } from '../../ui/index.ts';
import { CATALOGOS, type IdCatalogo } from './catalogos.ts';
import { sesionReporte } from './panel.ts';
import { buscarPersonales, NOMBRE_DATO, quitarPersonales, type DatoPersonal } from './personales.ts';
import { errorTexto, MAXIMO, PROBLEMAS, TIPOS, validar, type Errores, type Problema, type Tipo } from './reporte.ts';
import type { EstadoReporte, Paso } from './sesion.ts';

const idCampo = (campo: string) => `reportar-${campo}`;

export interface PasosProps {
  estado: EstadoReporte;
  /** La entrega no envía nada (desarrollo): se dice en pantalla. */
  simulada?: boolean | undefined;
  /** En el diálogo, cómo cerrarlo. En la sección no se da. */
  onCerrar?: (() => void) | undefined;
}

/** El contenido del paso actual: igual en la sección y en el diálogo, que solo cambian el marco. */
export function Pasos({ estado, simulada = false, onCerrar }: PasosProps) {
  if (estado.paso === 'datos') return <PasoDatos estado={estado} onCerrar={onCerrar} />;
  if (estado.paso === 'revisar') return <PasoRevisar estado={estado} simulada={simulada} />;
  return <PasoEnviado simulada={simulada} onCerrar={onCerrar} />;
}

const TITULO_PASO = { datos: 'Paso 1 de 2: qué pasó', revisar: 'Paso 2 de 2: revisa lo que se envía', enviado: 'Reporte enviado' } as const;

/**
 * Nombre del paso. Recibe el foco al cambiar de paso (y al abrir, en el diálogo): el lector lo anuncia
 * y Tab sigue con el primer campo. Espera un cuadro porque `showModal()` pone el foco en «Cerrar».
 */
export function TituloPaso({ paso, focoAlAbrir = false, como: Etiqueta }: { paso: Paso; focoAlAbrir?: boolean; como: 'h2' | 'p' }) {
  const ref = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const anterior = useRef<Paso | null>(focoAlAbrir ? null : paso);
  useEffect(() => {
    if (anterior.current === paso) return;
    const c = requestAnimationFrame(() => {
      anterior.current = paso;
      ref.current?.focus();
    });
    return () => cancelAnimationFrame(c);
  }, [paso]);
  return (
    <Etiqueta ref={ref} tabIndex={-1} className={cn('scroll-mt-40 outline-none', Etiqueta === 'h2' ? 'text-base font-semibold tracking-tight sm:text-lg' : 'mt-0.5 text-sm text-ink-muted')}>
      {TITULO_PASO[paso]}
    </Etiqueta>
  );
}

function Cuerpo({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">{children}</div>;
}

function Acciones({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 border-t border-line px-4 py-3 sm:flex-row sm:justify-end sm:px-6">{children}</div>;
}

/* ---------- 1. Datos ---------- */

function PasoDatos({ estado: { datos: d, revisado }, onCerrar }: Pick<PasosProps, 'estado' | 'onCerrar'>) {
  const e: Errores = revisado ? validar(d) : {};

  const continuar = (ev: FormEvent) => {
    ev.preventDefault();
    if (sesionReporte.continuar()) return;
    const [primero] = Object.keys(validar(d));
    // El error aparece al pintar de nuevo; el foco en su campo hace que el lector lo lea.
    if (primero) requestAnimationFrame(() => document.getElementById(idCampo(primero))?.focus());
  };

  const clave = (campo: 'dada' | 'esperada', label: string, hint: string) => (
    <TextInput
      id={idCampo(campo)}
      label={label}
      hint={hint}
      error={e[campo]}
      value={d[campo]}
      onChange={(ev) => sesionReporte.cambiar({ [campo]: ev.target.value })}
      inputMode="numeric"
      autoComplete="off"
      maxLength={MAXIMO.clave}
    />
  );

  return (
    <form noValidate onSubmit={continuar} className="flex min-h-0 flex-1 flex-col">
      <Cuerpo>
        <Opciones
          titulo="¿Qué quieres reportar?"
          nombre="tipo"
          opciones={Object.entries(TIPOS) as [Tipo, string][]}
          valor={d.tipo}
          onCambio={(tipo) => sesionReporte.cambiar({ tipo })}
        />

        {d.tipo === 'clasificacion' ? (
          <>
            <TextArea
              id={idCampo('descripcion')}
              label="Descripción del artículo"
              hint="Solo el artículo, sin el nombre de tu empresa ni de tus clientes."
              error={e.descripcion}
              rows={2}
              value={d.descripcion}
              onChange={(ev) => sesionReporte.cambiar({ descripcion: ev.target.value })}
              maxLength={MAXIMO.descripcion}
              aria-required
            />
            <div className="grid gap-5 sm:grid-cols-2">
              {clave('dada', 'Clave que dio la herramienta', 'Vacía si no dio ninguna.')}
              {clave('esperada', 'Clave que esperabas (opcional)', 'Si la sabes, 8 dígitos.')}
            </div>
          </>
        ) : null}

        {d.tipo === 'catalogo' ? (
          <>
            <SelectorCatalogo valor={d.catalogo} error={e.catalogo} />
            <TextInput
              id={idCampo('valor')}
              label="Clave o valor"
              hint={`Por ejemplo, ${CATALOGOS.find((c) => c.id === d.catalogo)?.ejemplo ?? CATALOGOS[0].ejemplo}.`}
              error={e.valor}
              value={d.valor}
              onChange={(ev) => sesionReporte.cambiar({ valor: ev.target.value })}
              autoComplete="off"
              maxLength={MAXIMO.valor}
              aria-required
            />
            <Opciones
              titulo="¿Qué está mal?"
              nombre="problema"
              opciones={Object.entries(PROBLEMAS) as [Problema, string][]}
              valor={d.problema}
              error={e.problema}
              onCambio={(problema) => sesionReporte.cambiar({ problema })}
            />
            <TextInput
              id={idCampo('enlace')}
              type="url"
              label="Enlace a la fuente oficial (opcional)"
              hint="La página o el archivo del SAT donde lo viste."
              error={e.enlace}
              value={d.enlace}
              onChange={(ev) => sesionReporte.cambiar({ enlace: ev.target.value })}
              autoComplete="off"
              maxLength={MAXIMO.enlace}
            />
          </>
        ) : null}

        <TextArea
          id={idCampo('comentario')}
          label={d.tipo === 'otro' ? '¿Qué pasó?' : 'Comentario (opcional)'}
          hint={d.tipo === 'otro' ? 'Qué hiciste, qué esperabas y qué salió. No pegues tu XML ni tu lista.' : undefined}
          error={e.comentario}
          rows={d.tipo === 'otro' ? 5 : 3}
          value={d.comentario}
          onChange={(ev) => sesionReporte.cambiar({ comentario: ev.target.value })}
          maxLength={MAXIMO.comentario}
          aria-required={d.tipo === 'otro' || undefined}
        />

        <p className="flex items-start gap-2 text-sm text-ink-muted">
          <Icon name="candado" size={18} className="mt-0.5 shrink-0 text-primary" />
          <span>No escribas datos personales ni de tu empresa: RFC, nombres, placas, teléfonos o direcciones. Todavía no se envía nada.</span>
        </p>
      </Cuerpo>
      <Acciones>
        {onCerrar ? <Button onClick={onCerrar}>Cancelar</Button> : null}
        <Button type="submit" variant="primary">
          Revisar antes de enviar
        </Button>
      </Acciones>
    </form>
  );
}

interface OpcionesProps<V extends string> {
  titulo: string;
  nombre: string;
  opciones: readonly (readonly [V, string])[];
  valor: V | '';
  error?: string | undefined;
  onCambio(valor: V): void;
}

/** Una opción entre pocas con textos largos: botones de radio nativos (flechas y lector incluidos). */
function Opciones<V extends string>({ titulo, nombre, opciones, valor, error, onCambio }: OpcionesProps<V>) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 text-sm font-medium">{titulo}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {opciones.map(([v, texto], i) => (
          <label
            key={v}
            className={cn(
              'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border px-3 py-2 text-sm transition-colors',
              'has-focus-visible:ring-3 has-focus-visible:ring-primary/25',
              v === valor ? 'border-primary bg-primary-soft font-medium' : error ? 'border-error' : 'border-line-strong/70 hover:border-line-strong',
            )}
          >
            <input
              type="radio"
              id={i ? undefined : idCampo(nombre)}
              name={id}
              value={v}
              checked={v === valor}
              onChange={() => onCambio(v)}
              className="size-4 shrink-0 accent-primary outline-none"
            />
            {texto}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Con qué comparar: si el Excel que publica el SAT trae otra fecha, los catálogos cambiaron. */
const ayudaCatalogos = () => `La herramienta usa los catálogos de Carta Porte 3.1 que el SAT publicó el ${__DATOS__.catalogo.publicacion}.`;

function SelectorCatalogo({ valor, error }: { valor: IdCatalogo | ''; error?: string | undefined }) {
  const id = idCampo('catalogo');
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        Catálogo
      </label>
      <div className="relative">
        <select
          id={id}
          value={valor}
          onChange={(ev) => sesionReporte.cambiar({ catalogo: ev.target.value as IdCatalogo | '' })}
          aria-required
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-ayuda`}
          className={cn(
            'min-h-11 w-full cursor-pointer appearance-none truncate rounded-control border border-line-strong/70 bg-surface py-2 pr-10 pl-3.5 text-[0.9375rem]',
            'transition-[border-color,box-shadow] duration-150 hover:border-line-strong aria-invalid:border-error',
            'focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/25 focus-visible:outline-none',
          )}
        >
          <option value="">Elige uno</option>
          {CATALOGOS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre} · {c.id}
            </option>
          ))}
        </select>
        <Icon name="derecha" size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 rotate-90 text-ink-muted" />
      </div>
      <p id={`${id}-ayuda`} className={cn('mt-1.5 text-sm', error ? 'text-error' : 'text-ink-muted')}>
        {error ?? ayudaCatalogos()}
      </p>
    </div>
  );
}

/* ---------- 2. Revisar y enviar ---------- */

function PasoRevisar({ estado: { texto, rearmado, envio }, simulada }: { estado: EstadoReporte; simulada: boolean }) {
  const enviando = envio.estado === 'enviando';
  const datos = buscarPersonales(texto);
  const error = errorTexto(texto);
  const trampa = useRef<HTMLInputElement>(null);

  return (
    <>
      <Cuerpo>
        <p className="text-sm text-ink-muted">Esto es todo lo que lleva el reporte. Corrige o borra lo que quieras; solo agregamos las versiones del final.</p>
        {rearmado ? <Callout tone="info">Cambiaste los datos, así que el texto se armó de nuevo. Lo que habías editado aquí se perdió.</Callout> : null}
        <TextArea
          id={idCampo('texto')}
          label="Texto del reporte"
          error={error}
          rows={9}
          value={texto}
          readOnly={enviando}
          onChange={(ev) => sesionReporte.editar(ev.target.value)}
          className="[&_textarea]:break-words"
        />

        {/* Las regiones vivas existen siempre: así el lector anuncia lo que aparece dentro. */}
        <div role="status">{datos.length ? <AvisoPersonales datos={datos} onQuitar={() => quitar(texto)} deshabilitado={enviando} /> : null}</div>
        {datos.length ? null : (
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <Icon name="candado" size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>Revisa que no haya nombres ni direcciones: esos no los podemos detectar.</span>
          </p>
        )}

        {envio.estado === 'listo' || envio.estado === 'enviando' ? null : <AvisoNoEnviado envio={envio} texto={texto} />}
        <p className="text-xs text-ink-muted">Llega por correo a quien mantiene la herramienta. Tu dirección IP solo se usa para limitar envíos repetidos; no va en el reporte.</p>
        {simulada ? <NotaSimulada /> : null}
        {/* Campo trampa: fuera de la vista, del teclado y de los lectores. Solo lo llena un programa. */}
        <div aria-hidden="true" className="absolute size-px overflow-hidden opacity-0">
          <input ref={trampa} type="text" name="sitio" tabIndex={-1} autoComplete="off" aria-label="Deja esto vacío" />
        </div>
      </Cuerpo>
      <p role="status" className="sr-only">
        {enviando ? 'Enviando el reporte…' : ''}
      </p>
      <Acciones>
        <Button onClick={() => sesionReporte.volver()} disabled={enviando} icon="izquierda" className="sm:mr-auto">
          Volver a los datos
        </Button>
        {/* Sin `disabled` mientras envía: conserva el foco del teclado; la sesión ignora el segundo clic. */}
        <Button variant="primary" onClick={() => void sesionReporte.enviar(trampa.current?.value)} disabled={error !== null} aria-disabled={enviando || undefined} className="aria-disabled:opacity-55">
          {enviando ? 'Enviando…' : datos.length ? 'Enviar así' : envio.estado === 'listo' ? 'Enviar reporte' : 'Intentar de nuevo'}
        </Button>
      </Acciones>
    </>
  );
}

type NoEnviado = Exclude<EstadoReporte['envio'], { estado: 'listo' } | { estado: 'enviando' }>;

function cuando(minutos: number | undefined): string {
  if (!minutos) return 'más tarde';
  if (minutos === 1) return 'en 1 minuto';
  if (minutos < 90) return `en ${minutos} minutos`;
  return `en unas ${Math.ceil(minutos / 60)} horas`;
}

function motivo(envio: NoEnviado): readonly [titulo: string, texto: string] {
  switch (envio.estado) {
    case 'limite':
      return ['Hay demasiados reportes por ahora', `Inténtalo de nuevo ${cuando(envio.minutos)}.`];
    case 'cupo':
      return envio.minutos
        ? ['Hoy ya no podemos recibir más reportes', `Se llenó el cupo del día. Inténtalo de nuevo ${cuando(envio.minutos)}.`]
        : ['Por ahora no podemos recibir más reportes', 'Se llenó el cupo del mes. Inténtalo de nuevo el mes que viene.'];
    case 'no-disponible':
      return ['Los reportes no están disponibles', 'El resto de la herramienta funciona igual.'];
    case 'fallo':
      return ['No se pudo enviar', 'Revisa tu conexión e inténtalo de nuevo.'];
  }
}

/** Por qué no salió, con el texto a salvo. */
function AvisoNoEnviado({ envio, texto }: { envio: NoEnviado; texto: string }) {
  const [titulo, detalle] = motivo(envio);
  return (
    <Callout tone="error" title={titulo}>
      <p>{detalle} Tu texto sigue aquí mientras no cierres la página; cópialo si quieres guardarlo.</p>
      <CopyButton text={texto} label="Copiar el reporte" className="mt-2" />
    </Callout>
  );
}

/** Quita los datos del texto y deja el foco en él: el botón que se pulsó desaparece. */
function quitar(texto: string) {
  sesionReporte.editar(quitarPersonales(texto));
  document.getElementById(idCampo('texto'))?.focus();
}

function AvisoPersonales({ datos, deshabilitado, onQuitar }: { datos: readonly DatoPersonal[]; deshabilitado: boolean; onQuitar(): void }) {
  return (
    <Callout tone="advertencia" title={datos.length === 1 ? 'Hay un dato que parece personal' : `Hay ${datos.length} datos que parecen personales`}>
      <ul className="space-y-0.5">
        {datos.map((d) => (
          <li key={d.inicio} className="break-words">
            <strong className="font-semibold text-ink">«{d.texto}»</strong> parece {NOMBRE_DATO[d.tipo]}.
          </li>
        ))}
      </ul>
      <p className="mt-1">Quítalo si lo es. Revisa también que no haya nombres ni direcciones.</p>
      <Button size="sm" className="mt-2" onClick={onQuitar} disabled={deshabilitado}>
        {datos.length === 1 ? 'Quitar ese dato' : 'Quitar esos datos'}
      </Button>
    </Callout>
  );
}

const NotaSimulada = () => <p className="text-xs text-ink-muted">Modo de prueba: este reporte no se envía a ningún lado.</p>;

/* ---------- 3. Enviado ---------- */

function PasoEnviado({ simulada, onCerrar }: { simulada: boolean; onCerrar: PasosProps['onCerrar'] }) {
  return (
    <>
      <Cuerpo>
        <Callout tone="ok" title="Gracias, recibimos tu reporte">
          Lo usamos para corregir la herramienta. No pedimos tus datos, así que no podremos responderte.
        </Callout>
        {simulada ? <NotaSimulada /> : null}
      </Cuerpo>
      <Acciones>
        <Button onClick={sesionReporte.otro}>Reportar otro error</Button>
        {onCerrar ? (
          <Button variant="primary" onClick={onCerrar}>
            Cerrar
          </Button>
        ) : null}
      </Acciones>
    </>
  );
}
