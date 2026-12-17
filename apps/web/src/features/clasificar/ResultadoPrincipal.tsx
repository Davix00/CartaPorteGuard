import { confianza, mpInfo, type Candidato } from '@ccp/engine';
import { Badge, Button, Callout, Card, CopyButton } from '../../ui/index.ts';
import { Medidor } from './Medidor.tsx';
import { ID_TITULO_RESULTADO } from './textos.ts';

export interface ResultadoPrincipalProps {
  /** Clave que se muestra como principal (la sugerida o la elegida). */
  candidato: Candidato;
  /** Primera del motor; si es distinta de `candidato`, la persona eligió otra. */
  sugerida: Candidato;
  /** Segunda del motor (para avisar de un empate técnico). */
  segunda: Candidato | undefined;
  /** Pieza principal legible («compresor»). */
  pieza: string;
  /** `true` si la reconoció el diccionario de refacciones. */
  diccionario: boolean;
  /** Correcciones de ortografía legibles: [escrita, corregida]. */
  correcciones: readonly (readonly [string, string])[];
  onVolverSugerida(): void;
  /** Se llamó a "Copiar clave" (para guardarla en las búsquedas recientes). */
  onCopiar(): void;
}

/** Tarjeta del resultado: clave, descripción SAT, compatibilidad y cómo se leyó el artículo. */
export function ResultadoPrincipal({ candidato: c, sugerida, segunda, pieza, diccionario, correcciones, onVolverSugerida, onCopiar }: ResultadoPrincipalProps) {
  const conf = confianza(c.score);
  const mp = mpInfo(c.mp);
  const elegida = c.code !== sugerida.code;
  const empate = !elegida && segunda && c.score - segunda.score < 5 ? segunda : null;

  return (
    <Card as="section" tone="primary" aria-labelledby={ID_TITULO_RESULTADO}>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h2 id={ID_TITULO_RESULTADO} tabIndex={-1} className="text-sm font-medium text-ink-muted outline-none">
            {elegida ? 'Clave que elegiste' : 'Clave sugerida'}
          </h2>
          <p className="mt-1 font-mono text-4xl leading-none font-semibold tracking-wide text-ink sm:text-[2.75rem]">{c.code}</p>
          <p className="mt-2 text-lg leading-snug text-ink">{c.desc}</p>
          {c.sim ? <p className="mt-1 line-clamp-2 text-sm text-ink-muted" title={c.sim}>También: {c.sim}</p> : null}
        </div>
        <div className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2 sm:flex-col sm:items-end sm:text-right">
          <p className="leading-none">
            <span className="text-4xl font-semibold tracking-tight text-ink tabular-nums sm:text-[2.75rem]">{c.score}</span>
            <span className="ml-1 text-xl font-medium text-ink-muted">%</span>
            <span className="sr-only"> de compatibilidad</span>
          </p>
          <div className="flex flex-wrap gap-1.5 sm:justify-end">
            <Badge tone={conf.tono}>Confianza {conf.nivel.toLowerCase()}</Badge>
            <Badge tone={mp.tono}>{mp.etiqueta}</Badge>
          </div>
        </div>
      </div>

      <Medidor valor={c.score} tono={conf.tono} className="mt-5" />

      <p className="mt-3 text-sm text-ink-muted">
        Leído como <strong className="font-semibold text-ink">«{pieza}»</strong>
        {diccionario ? ' · reconocido en el diccionario de refacciones' : ' · sin regla del diccionario: solo coincidencia de texto'}
      </p>

      <div className="mt-4 space-y-2 empty:hidden">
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
        {empate ? (
          <Callout tone="advertencia" title={`Empate técnico con ${empate.code} (${empate.score} %)`}>
            Las dos claves quedaron muy cerca. Revisa ambas en «Otras claves posibles» antes de decidir.
          </Callout>
        ) : null}
        {c.score < 60 ? (
          <Callout tone="advertencia" title="Compatibilidad baja">
            El nombre no deja clara la pieza. Revisa las otras claves o empieza la descripción con el nombre genérico de la pieza.
          </Callout>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" onClick={onCopiar}>
        <CopyButton text={c.code} label="Copiar clave" variant="primary" size="md" toastMessage={`Clave ${c.code} copiada`} />
        {/* Punto de extensión: botón "Segunda opinión" (ver segunda-opinion.ts). */}
      </div>
    </Card>
  );
}
