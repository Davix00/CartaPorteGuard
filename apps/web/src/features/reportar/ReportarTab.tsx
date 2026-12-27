import { useEffect } from 'react';
import { Card } from '../../ui/index.ts';
import { ENTREGA } from './entrega.ts';
import { sesionReporte, useReporte } from './panel.ts';
import { Pasos, TituloPaso } from './Pasos.tsx';

/** Sección «Reportar»: el mismo reporte que el diálogo, en su propia pantalla. */
export function ReportarTab() {
  const estado = useReporte();
  useEffect(() => {
    sesionReporte.cerrar(); // por si se llegó con un enlace y el diálogo abierto
    return sesionReporte.salir;
  }, []);
  return (
    <Card as="section" padding="none" aria-label="Reporte" className="max-w-3xl">
      <div className="border-b border-line px-4 py-4 sm:px-6">
        <TituloPaso paso={estado.paso} como="h2" />
      </div>
      <Pasos estado={estado} simulada={ENTREGA.simulada} />
    </Card>
  );
}
