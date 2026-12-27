import { Button, type ButtonProps } from '../../ui/index.ts';
import { abrirReporte } from './panel.ts';
import type { Datos } from './reporte.ts';

export interface BotonReportarProps extends Pick<ButtonProps, 'size' | 'variant' | 'className' | 'aria-label' | 'children'> {
  /** Con qué se llena el reporte. Solo lo del resultado de al lado: nunca la lista ni el XML. */
  datos: Partial<Datos>;
}

/** Abre «Reportar un error», ya con los datos de un resultado. */
export function BotonReportar({ datos, size = 'sm', variant = 'ghost', children, ...rest }: BotonReportarProps) {
  return (
    <Button size={size} variant={variant} icon="bandera" aria-haspopup="dialog" onClick={() => abrirReporte(datos)} {...rest}>
      {children}
    </Button>
  );
}
