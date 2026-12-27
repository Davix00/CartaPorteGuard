import type { DocumentoCartaPorte, Hallazgo, Severidad } from '@ccp/engine';
import { motion } from 'motion/react';
import { Icon, aparecer, cn, type NombreIcono } from '../../ui/index.ts';
import { BotonReportar } from '../reportar/index.ts';
import { reporteDeHallazgo } from './reportable.ts';
import { ETIQUETA_SEVERIDAD, ubicacionLegible } from './reporte.ts';

const ESTILO: Record<Severidad, { icono: NombreIcono; color: string; borde: string }> = {
  error: { icono: 'error', color: 'text-error', borde: 'border-l-error' },
  advertencia: { icono: 'alerta', color: 'text-warn', borde: 'border-l-warn' },
  info: { icono: 'info', color: 'text-info', borde: 'border-l-info/60' },
};

/** Un hallazgo: qué está mal, dónde y cómo corregirlo. */
export function HallazgoItem({ h, doc }: { h: Hallazgo; doc: DocumentoCartaPorte }) {
  const reporte = reporteDeHallazgo(h, doc);
  const e = ESTILO[h.severidad];
  const donde = ubicacionLegible(h).split(' › ');
  return (
    <motion.li
      variants={aparecer}
      className={cn('flex gap-3 rounded-control border border-l-4 border-line bg-surface px-3.5 py-3 sm:px-4', e.borde)}
    >
      <Icon name={e.icono} size={20} className={cn('mt-0.5 shrink-0', e.color)} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
          <p className="min-w-0 font-medium break-words text-ink">
            <span className="sr-only">{ETIQUETA_SEVERIDAD[h.severidad]}: </span>
            {h.titulo}
          </p>
          {h.codigoSat ? (
            <span
              className="inline-flex shrink-0 items-center rounded-full bg-error-soft px-2 py-0.5 text-xs font-semibold text-error"
              title={`Código ${h.codigoSat} de la matriz de errores del SAT: el PAC rechazaría el timbrado`}
            >
              {h.codigoSat} · lo rechaza el PAC
            </span>
          ) : null}
        </div>
        {h.detalle ? <p className="text-sm break-words text-ink-muted">{h.detalle}</p> : null}
        <p className="text-sm break-words text-ink">
          <span className="font-semibold">{h.severidad === 'info' ? 'Qué hacer: ' : 'Cómo corregirlo: '}</span>
          {h.correccion}
        </p>
        <p className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
          <span>Dónde:</span>
          {donde.map((parte, i) => (
            <span key={parte} className="inline-flex items-center gap-1">
              {i > 0 ? <span aria-hidden="true">›</span> : null}
              <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.75rem] text-ink">{parte}</code>
            </span>
          ))}
        </p>
        {reporte ? (
          <BotonReportar datos={reporte} className="-ml-3 text-ink-muted" aria-label={`¿No es así? Repórtalo: ${h.titulo}`}>
            ¿No es así? Repórtalo
          </BotonReportar>
        ) : null}
      </div>
    </motion.li>
  );
}

/** Lista animada de hallazgos. */
export function ListaHallazgos({ items, doc, className }: { items: readonly Hallazgo[]; doc: DocumentoCartaPorte; className?: string }) {
  return (
    <motion.ul variants={{ visible: { transition: { staggerChildren: 0.03 } } }} initial="oculto" animate="visible" className={cn('space-y-2', className)}>
      {items.map((h, i) => (
        <HallazgoItem key={`${h.regla}-${h.donde.renglon ?? 0}-${h.donde.atributo ?? ''}-${i}`} h={h} doc={doc} />
      ))}
    </motion.ul>
  );
}
