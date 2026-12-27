import { motion } from 'motion/react';
import { aparecer, Button, Card } from '../../ui/index.ts';
import { Dialogo } from '../confirmaciones/Dialogo.tsx';
import { ENTREGA } from './entrega.ts';
import { sesionReporte, useReporte } from './panel.ts';
import { Pasos, TituloPaso } from './Pasos.tsx';

const ID_TITULO = 'reportar-titulo';

/** «Reportar un error» junto a un resultado, ya lleno, sin salir de la pantalla. */
export function DialogoReportar() {
  const estado = useReporte();
  const { cerrar } = sesionReporte;
  return (
    <Dialogo
      abierto={estado.abierto}
      onCerrar={cerrar}
      titulo={ID_TITULO}
      className="h-dvh max-h-dvh w-full max-w-full sm:h-auto sm:max-h-[min(92dvh,56rem)] sm:w-[calc(100%-2rem)] sm:max-w-2xl"
    >
      <motion.div variants={aparecer} initial="oculto" animate="visible" className="h-full sm:h-auto">
        <Card padding="none" surface="solid" className="flex h-full max-h-[inherit] flex-col overflow-hidden rounded-none sm:h-auto sm:max-h-[min(92dvh,56rem)] sm:rounded-card">
          <header className="flex items-start justify-between gap-4 border-b border-line px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
            <div className="min-w-0">
              <h2 id={ID_TITULO} className="text-lg font-semibold tracking-tight">
                Reportar un error
              </h2>
              <TituloPaso paso={estado.paso} como="p" focoAlAbrir />
            </div>
            <Button variant="ghost" icon="cerrar" onClick={cerrar} aria-label="Cerrar Reportar un error" className="-mr-2 shrink-0 px-3" />
          </header>
          <Pasos estado={estado} simulada={ENTREGA.simulada} onCerrar={cerrar} />
        </Card>
      </motion.div>
    </Dialogo>
  );
}
