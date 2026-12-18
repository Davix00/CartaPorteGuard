import { Button, type ButtonProps } from '../../ui/index.ts';
import { useEstadoConfirmaciones } from '../../worker/index.ts';
import { abrirConfirmaciones } from './panel.ts';

/** Abre "Mis confirmaciones" y muestra cuántas hay. */
export function BotonConfirmaciones({ size = 'sm', variant = 'ghost', className }: Pick<ButtonProps, 'size' | 'variant' | 'className'>) {
  const { total, cargadas } = useEstadoConfirmaciones();
  return (
    <Button size={size} variant={variant} icon="check" onClick={abrirConfirmaciones} className={className} aria-haspopup="dialog">
      Mis confirmaciones
      {cargadas ? <span className="rounded-full bg-surface-2 px-1.5 text-xs font-semibold text-ink-muted tabular-nums">{total.toLocaleString('es-MX')}</span> : null}
    </Button>
  );
}
