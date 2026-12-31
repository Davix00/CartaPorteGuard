/** Avisos que comparten los reportes y los aportes: qué no salió, qué parece personal y qué se hace con lo enviado. */
import type { Ref } from 'react';
import { Button, Callout, CopyButton } from '../../ui/index.ts';
import type { ResultadoEnvio } from './entrega.ts';
import { NOMBRE_DATO, type DatoPersonal } from './personales.ts';

type NoEnviado = Exclude<ResultadoEnvio, { estado: 'enviado' }>;

function cuando(minutos: number | undefined): string {
  if (!minutos) return 'más tarde';
  if (minutos === 1) return 'en 1 minuto';
  if (minutos < 90) return `en ${minutos} minutos`;
  return `en unas ${Math.ceil(minutos / 60)} horas`;
}

function motivo(envio: NoEnviado, cosas: string): readonly [titulo: string, texto: string] {
  switch (envio.estado) {
    case 'limite':
      return [`Hay demasiados ${cosas} por ahora`, `Inténtalo de nuevo ${cuando(envio.minutos)}.`];
    case 'cupo':
      return envio.minutos
        ? [`Hoy ya no podemos recibir más ${cosas}`, `Se llenó el cupo del día. Inténtalo de nuevo ${cuando(envio.minutos)}.`]
        : [`Por ahora no podemos recibir más ${cosas}`, 'Se llenó el cupo del mes. Inténtalo de nuevo el mes que viene.'];
    case 'no-disponible':
      return [`Los ${cosas} no están disponibles`, 'El resto de la herramienta funciona igual.'];
    case 'fallo':
      return ['No se pudo enviar', 'Revisa tu conexión e inténtalo de nuevo.'];
  }
}

/** Por qué no salió, con el texto a salvo. */
export function AvisoNoEnviado({ envio, texto, copiar, cosas = 'reportes' }: { envio: NoEnviado; texto: string; /** Texto del botón de copiar. */ copiar: string; cosas?: 'reportes' | 'aportes' }) {
  const [titulo, detalle] = motivo(envio, cosas);
  return (
    <Callout tone="error" title={titulo}>
      <p>{detalle} Tu texto sigue aquí mientras no cierres la página; cópialo si quieres guardarlo.</p>
      <CopyButton text={texto} label={copiar} className="mt-2" />
    </Callout>
  );
}

/** Lo que parece un dato personal, con un botón para quitarlo. */
export function AvisoPersonales({ datos, deshabilitado, onQuitar }: { datos: readonly DatoPersonal[]; deshabilitado: boolean; onQuitar(): void }) {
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

export const NotaSimulada = () => <p className="text-xs text-ink-muted">Modo de prueba: esto no se envía a ningún lado.</p>;

export const NotaPrivacidad = () => (
  <p className="text-xs text-ink-muted">Llega por correo a quien mantiene la herramienta. Tu dirección IP solo se usa para limitar envíos repetidos; no va en el correo.</p>
);

/** Fuera de la vista, del teclado y de los lectores: solo lo llena un programa. */
export function CampoTrampa({ ref }: { ref: Ref<HTMLInputElement> }) {
  return (
    <div aria-hidden="true" className="absolute size-px overflow-hidden opacity-0">
      <input ref={ref} type="text" name="sitio" tabIndex={-1} autoComplete="off" aria-label="Deja esto vacío" />
    </div>
  );
}
