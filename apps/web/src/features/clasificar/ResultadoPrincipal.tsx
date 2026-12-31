import { confianza, mpInfo, type Candidato, type ConfirmacionExacta, type ProductoReconocido } from '@ccp/engine';
import type { ReactNode } from 'react';
import { Badge, Button, Callout, Card, CopyButton } from '../../ui/index.ts';
import { esIdentica, ETIQUETA_IDENTICA, ETIQUETA_PARECIDA, lineaConfirmacion, presentar } from '../confirmaciones/presentacion.ts';
import { BotonReportar, type Datos } from '../reportar/index.ts';
import { AvisoProducto } from './Conocido.tsx';
import { Medidor } from './Medidor.tsx';
import { etiquetaUsar, ID_TITULO_RESULTADO, USAR_ESTA } from './textos.ts';

export interface ResultadoPrincipalProps {
  /** Lo que se clasificó (para llenar un reporte de error). */
  texto: string;
  /** Clave que se muestra como principal (la sugerida o la elegida). */
  candidato: Candidato;
  /** Primera del motor; si es distinta de `candidato`, la persona eligió otra. */
  sugerida: Candidato;
  /** Claves empatadas con la sugerida: el texto no alcanza para decidir. */
  empatadas: readonly Candidato[];
  /** Pieza principal legible («compresor»). */
  pieza: string;
  /** `true` si la reconoció el diccionario de refacciones. */
  diccionario: boolean;
  /** Producto de la tabla de nombres comerciales, si el texto nombra uno. */
  producto?: ProductoReconocido | undefined;
  /** El SAT no tiene clave propia: la sugerida es la más cercana. */
  aproximada?: boolean;
  /** Correcciones de ortografía legibles: [escrita, corregida]. */
  correcciones: readonly (readonly [string, string])[];
  /** Confirmaste una clave para esta descripción (o una que se lee igual), pero ya no está en el catálogo (se ignoró). */
  confirmadaIgnorada?: ConfirmacionExacta | undefined;
  /** Guardando o quitando una confirmación. */
  guardando: boolean;
  /** Invitación a compartir la clave que acabas de confirmar, si la herramienta no estaba segura. */
  invitacion?: ReactNode;
  onVolverSugerida(): void;
  /** Elegir una de las claves empatadas. */
  onElegir(clave: string): void;
  /** Se llamó a "Copiar clave" (para guardarla en las búsquedas recientes). */
  onCopiar(): void;
  /** «Confirmar esta clave»: guardarla para esta descripción en este navegador. */
  onConfirmar(): void;
  /** Quitar la confirmación guardada para `descripcion`. */
  onQuitarConfirmacion(descripcion: string, clave: string): void;
}

/** Claves empatadas que se ofrecen junto al aviso; las demás están en «Otras claves posibles». */
const MAX_EMPATADAS = 3;

/** Tarjeta del resultado: clave, descripción SAT, compatibilidad y cómo se leyó el artículo. */
export function ResultadoPrincipal({
  texto,
  candidato: c,
  sugerida,
  empatadas,
  pieza,
  diccionario,
  producto,
  aproximada = false,
  correcciones,
  confirmadaIgnorada,
  guardando,
  invitacion,
  onVolverSugerida,
  onElegir,
  onCopiar,
  onConfirmar,
  onQuitarConfirmacion,
}: ResultadoPrincipalProps) {
  const conf = confianza(c.score);
  const mp = mpInfo(c.mp);
  const elegida = c.code !== sugerida.code;
  // «Confirmada por ti» solo si es la misma descripción; si no, se presenta como parecida.
  const p = presentar(c.confirmacion);
  const identica = p?.clase === 'identica' ? p : null;
  const otra = p && p.clase !== 'identica' ? p : null;
  // Lo que confirmaste para esta descripción no compite: sin avisos de empate ni de compatibilidad baja.
  const empate = !elegida && !identica && !aproximada ? empatadas : [];
  const primeras = empate.slice(0, MAX_EMPATADAS);
  const baja = c.score < 60 && !identica && !empate.length && !aproximada;
  // La herramienta dio la sugerida; si la persona ya eligió otra, esa es la que esperaba.
  const reporte: Partial<Datos> = { tipo: 'clasificacion', descripcion: texto, dada: sugerida.code, ...(elegida ? { esperada: c.code } : {}) };

  return (
    <Card as="section" tone="primary" aria-labelledby={ID_TITULO_RESULTADO}>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h2 id={ID_TITULO_RESULTADO} tabIndex={-1} className="text-sm font-medium text-ink-muted outline-none">
            {identica ? 'Clave que confirmaste' : elegida ? 'Clave que elegiste' : aproximada ? 'Clave aproximada' : 'Clave sugerida'}
          </h2>
          <p className="mt-1 font-mono text-4xl leading-none font-semibold tracking-wide text-ink sm:text-[2.75rem]">{c.code}</p>
          <p className="mt-2 text-lg leading-snug text-ink">{c.desc}</p>
          {c.sim ? <p className="mt-1 line-clamp-2 text-sm text-ink-muted" title={c.sim}>También: {c.sim}</p> : null}
        </div>
        <div className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2 sm:max-w-72 sm:flex-col sm:items-end sm:text-right">
          <p className="leading-none">
            <span className="text-4xl font-semibold tracking-tight text-ink tabular-nums sm:text-[2.75rem]">{c.score}</span>
            <span className="ml-1 text-xl font-medium text-ink-muted">%</span>
            <span className="sr-only"> de compatibilidad</span>
          </p>
          <div className="flex flex-wrap gap-1.5 sm:justify-end">
            {identica ? <Badge tone="ok">{ETIQUETA_IDENTICA}</Badge> : null}
            {otra ? (
              <span title={`Parecida a «${otra.descripcion}»`}>
                <Badge tone="info">{ETIQUETA_PARECIDA}</Badge>
              </span>
            ) : null}
            <Badge tone={conf.tono}>Confianza {conf.nivel.toLowerCase()}</Badge>
            <Badge tone={mp.tono}>{mp.etiqueta}</Badge>
          </div>
        </div>
      </div>

      <Medidor valor={c.score} tono={conf.tono} className="mt-5" />

      <p className="mt-3 text-sm text-ink-muted">
        Leído como <strong className="font-semibold text-ink">«{pieza}»</strong>
        {diccionario ? ' · reconocido en el diccionario de refacciones' : ' · por coincidencia con el catálogo del SAT'}
      </p>

      {otra ? <p className="mt-1 text-sm text-ink-muted">{lineaConfirmacion(otra)}</p> : null}

      <div className="mt-4 space-y-2 empty:hidden">
        {confirmadaIgnorada ? (
          <Callout tone="advertencia" title="Tu confirmación ya no aplica">
            <p>
              Confirmaste la clave <span className="font-mono text-ink">{confirmadaIgnorada.clave}</span> para «{confirmadaIgnorada.descripcion}»
              {esIdentica(confirmadaIgnorada) ? '' : ', que se lee como la misma pieza'}, pero ya no está en el catálogo del SAT, así que se ignoró. Confirma otra
              clave o quítala.
            </p>
            <Button size="sm" className="mt-2" disabled={guardando} onClick={() => onQuitarConfirmacion(confirmadaIgnorada.descripcion, confirmadaIgnorada.clave)}>
              {esIdentica(confirmadaIgnorada) ? 'Quitar confirmación' : 'Quitar esa confirmación'}
            </Button>
          </Callout>
        ) : null}
        {identica ? null : <AvisoProducto producto={producto} aproximada={aproximada} enUso={c.code} onElegir={onElegir} />}
        {correcciones.length ? (
          <Callout tone="info" title={correcciones.length === 1 ? 'Corregí la ortografía' : 'Corregí la ortografía de algunas palabras'}>
            {correcciones.map(([a, b], i) => (
              <span key={a}>
                {i ? ', ' : ''}«{a}» → «{b}»
              </span>
            ))}
          </Callout>
        ) : null}
        {elegida ? (
          <Callout tone="info" title="Elegiste esta clave en lugar de la sugerida">
            <p>
              La sugerida era <span className="font-mono text-ink">{sugerida.code}</span> · {sugerida.desc} ({sugerida.score} %).
            </p>
            <Button size="sm" className="mt-2" onClick={onVolverSugerida}>
              Volver a la sugerida
            </Button>
          </Callout>
        ) : null}
        {empate.length ? (
          <Callout tone="advertencia" title={empate.length === 1 ? 'Dos claves empatadas: elige tú' : `${empate.length + 1} claves empatadas: elige tú`}>
            <p>Tu descripción no alcanza para decidir entre la sugerida y {empate.length === 1 ? 'esta' : 'estas'}. Usa la que mejor describa tu artículo.</p>
            <ul className="mt-2 space-y-2">
              {primeras.map((x) => (
                <li key={x.code} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 text-ink">
                    <span className="font-mono font-semibold">{x.code}</span> · {x.desc} <span className="whitespace-nowrap">({x.score} %)</span>
                  </span>
                  <Button size="sm" className="shrink-0" onClick={() => onElegir(x.code)} aria-label={etiquetaUsar(x.code, x.desc)}>
                    {USAR_ESTA}
                  </Button>
                </li>
              ))}
            </ul>
            {empate.length > primeras.length ? <p className="mt-2">Hay más en «Otras claves posibles», o agrega un detalle a la descripción (material, uso o tipo).</p> : null}
          </Callout>
        ) : null}
        {baja ? (
          <Callout tone="advertencia" title="Compatibilidad baja">
            <p>El nombre no deja clara la pieza. Revisa las otras claves o empieza la descripción con el nombre genérico de la pieza.</p>
            <BotonReportar datos={reporte} variant="secondary" className="mt-2">
              Reportar esta clave
            </BotonReportar>
          </Callout>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span onClick={onCopiar}>
          <CopyButton text={c.code} label="Copiar clave" variant="primary" size="md" toastMessage={`Clave ${c.code} copiada`} />
        </span>
        {identica ? (
          <Button variant="ghost" icon="cerrar" loading={guardando} onClick={() => onQuitarConfirmacion(identica.descripcion, c.code)}>
            Quitar confirmación
          </Button>
        ) : (
          <Button icon="check" loading={guardando} onClick={onConfirmar} aria-describedby="clasificar-confirmar-ayuda">
            Confirmar esta clave
          </Button>
        )}
        {/* Punto de extensión: botón "Segunda opinión" (ver segunda-opinion.ts). */}
      </div>
      <p id="clasificar-confirmar-ayuda" className="mt-2 text-xs text-ink-muted">
        {identica
          ? 'Guardada solo en este navegador: la próxima vez que clasifiques esta descripción, irá primero.'
          : otra
            ? 'Al confirmarla queda guardada también para esta descripción, solo en este navegador.'
            : 'Al confirmarla se guarda solo en este navegador y la próxima vez irá primero.'}
      </p>
      {identica ? invitacion : null}
      {/* Con confianza baja el botón ya está en el aviso; una clave que confirmaste no se reporta. */}
      {baja || identica ? null : (
        <BotonReportar datos={reporte} className="mt-2 -ml-3 text-ink-muted">
          ¿No es la correcta? Repórtalo
        </BotonReportar>
      )}
    </Card>
  );
}
