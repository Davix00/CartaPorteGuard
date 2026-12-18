import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { cn } from './cn.ts';
import { Icon, type NombreIcono } from './Icon.tsx';
import { transicionSuave } from './motion.ts';
import { ToastContext, type ToastApi, type ToastOptions, type ToastTone } from './toast-context.ts';

interface AvisoVisible {
  id: number;
  message: string;
  tone: ToastTone;
}

const ICONO: Record<ToastTone, NombreIcono> = { ok: 'ok', advertencia: 'alerta', error: 'error', info: 'info' };
const COLOR: Record<ToastTone, string> = { ok: 'text-ok', advertencia: 'text-warn', error: 'text-error', info: 'text-info' };

/** Proveedor de avisos breves (toasts). Máximo 3 a la vez; los más viejos salen primero. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<AvisoVisible[]>([]);
  const siguiente = useRef(1);

  const cerrar = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);

  const notify = useCallback(
    (opciones: ToastOptions | string) => {
      const o = typeof opciones === 'string' ? { message: opciones } : opciones;
      const id = siguiente.current++;
      setAvisos((a) => [...a.slice(-2), { id, message: o.message, tone: o.tone ?? 'ok' }]);
      window.setTimeout(() => cerrar(id), o.duration ?? 2400);
    },
    [cerrar],
  );

  const api = useMemo<ToastApi>(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6"
      >
        <AnimatePresence initial={false}>
          {avisos.map((a) => (
            <motion.div
              key={a.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, transition: { duration: 0.12 } }}
              transition={transicionSuave}
              className="pointer-events-auto flex max-w-[min(32rem,100%)] items-center gap-2.5 rounded-full border border-glass-line vidrio-fuerte py-2 pr-2 pl-3.5 text-sm font-medium text-ink shadow-raised"
            >
              <Icon name={ICONO[a.tone]} size={18} className={cn('shrink-0', COLOR[a.tone])} />
              <span className="min-w-0">{a.message}</span>
              <button
                type="button"
                onClick={() => cerrar(a.id)}
                className="grid size-7 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-2 hover:text-ink"
                aria-label="Cerrar aviso"
              >
                <Icon name="cerrar" size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
