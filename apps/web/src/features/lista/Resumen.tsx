import { motion } from 'motion/react';
import { aparecer, cn, escalonar, Icon } from '../../ui/index.ts';
import { contarEnFrase, ESTADOS, ORDEN_ESTADOS, POR_CORREGIR, type Estado } from './estados.ts';
import { FONDO_TONO, ICONO_TONO, TEXTO_TONO } from './tonos.ts';
import type { Filtro } from './vista.ts';

const num = (n: number) => n.toLocaleString('es-MX');

export interface ResumenProps {
  conteo: Record<Estado, number>;
  total: number;
  elegidas: number;
  filtro: Filtro;
  onFiltro(f: Filtro): void;
}

/** Lo importante primero: cuántos artículos hay que corregir, la distribución y los contadores (que también filtran). */
export function Resumen({ conteo, total, elegidas, filtro, onFiltro }: ResumenProps) {
  const corregir = [...POR_CORREGIR].reduce((n, e) => n + conteo[e], 0);
  const presentes = ORDEN_ESTADOS.filter((e) => conteo[e] > 0);
  const detalle = ORDEN_ESTADOS.filter((e) => !POR_CORREGIR.has(e) && conteo[e] > 0).map((e) => contarEnFrase(e, conteo[e]));

  return (
    <div>
      <p className="text-xl leading-snug font-semibold tracking-tight text-ink sm:text-2xl">
        {corregir ? (
          <>
            <span className="text-error tabular-nums">{num(corregir)}</span> de {num(total)} {total === 1 ? 'artículo necesita' : 'artículos necesitan'}{' '}
            corrección
          </>
        ) : conteo.dudosa + conteo.general ? (
          <>
            Ninguna clave está mal; <span className="text-warn tabular-nums">{num(conteo.dudosa + conteo.general)}</span> conviene revisarlas
          </>
        ) : (
          'Todo en orden: ninguna clave necesita corrección'
        )}
      </p>
      <p className="mt-1 text-sm text-ink-muted">
        {detalle.join(' · ')}
        {elegidas ? `${detalle.length ? ' · ' : ''}${num(elegidas)} ${elegidas === 1 ? 'clave cambiada' : 'claves cambiadas'} por ti` : ''}
      </p>

      {/* Distribución (decorativa: los números están en los contadores). */}
      <div aria-hidden="true" className="mt-4 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-track">
        {presentes.map((e) => (
          <motion.span
            key={e}
            className={cn('h-full first:rounded-l-full last:rounded-r-full', FONDO_TONO[ESTADOS[e].tono])}
            initial={false}
            animate={{ width: `${(conteo[e] / Math.max(1, total)) * 100}%` }}
            transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
          />
        ))}
      </div>

      <motion.div
        role="group"
        aria-label="Filtrar por estado"
        variants={escalonar}
        initial="oculto"
        animate="visible"
        className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
      >
        <Contador activo={filtro === 'todas'} onClick={() => onFiltro('todas')} etiqueta="Todas" ayuda="Toda la lista" cantidad={total} />
        {presentes.map((e) => (
          <Contador
            key={e}
            activo={filtro === e}
            onClick={() => onFiltro(filtro === e ? 'todas' : e)}
            etiqueta={ESTADOS[e].plural}
            ayuda={ESTADOS[e].ayuda}
            cantidad={conteo[e]}
            estado={e}
          />
        ))}
      </motion.div>
    </div>
  );
}

function Contador({
  activo,
  onClick,
  etiqueta,
  ayuda,
  cantidad,
  estado,
}: {
  activo: boolean;
  onClick(): void;
  etiqueta: string;
  ayuda: string;
  cantidad: number;
  estado?: Estado;
}) {
  const tono = estado ? ESTADOS[estado].tono : null;
  return (
    <motion.button
      type="button"
      variants={aparecer}
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        'flex min-h-11 min-w-0 flex-col items-start rounded-control border px-3 py-2.5 text-left transition-colors duration-150',
        activo ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:border-line-strong/60 hover:bg-overlay',
      )}
    >
      <span className="flex w-full min-w-0 items-start gap-1.5 text-sm leading-snug font-medium text-ink">
        {tono ? <Icon name={ICONO_TONO[tono]} size={16} className={cn('mt-px shrink-0', TEXTO_TONO[tono])} /> : <Icon name="lista" size={16} className="mt-px shrink-0 text-ink-muted" />}
        <span className="min-w-0 break-words">{etiqueta}</span>
        {activo ? <Icon name="check" size={16} className="ml-auto shrink-0 text-primary" /> : null}
      </span>
      <span className="mt-0.5 text-2xl font-semibold text-ink tabular-nums">{num(cantidad)}</span>
      <span className="text-xs leading-snug text-ink-muted">{ayuda}</span>
    </motion.button>
  );
}
