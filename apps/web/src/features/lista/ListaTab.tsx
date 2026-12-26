/**
 * Artículos, modo «Lista completa»: revisa muchos artículos a la vez y dice cuáles
 * tienen la clave mal. Pasos: entrada (archivo o pegado) → columnas (vista
 * previa) → validación en el worker (con avance y cancelar) → resultados.
 * El estado vive en `sesionLista` y sobrevive al cambio de pantalla.
 */
import { AnimatePresence, motion } from 'motion/react';
import { aparecer } from '../../ui/index.ts';
import { PanelConfirmaciones } from '../confirmaciones/index.ts';
import { PasoColumnas } from './PasoColumnas.tsx';
import { PasoEntrada } from './PasoEntrada.tsx';
import { PasoValidando } from './PasoValidando.tsx';
import { Resultados } from './Resultados.tsx';
import type { EstadoSesion } from './sesion.ts';
import { useSesionLista } from './useSesionLista.ts';

export function ListaTab() {
  const estado = useSesionLista();
  const paso = estado.fase === 'leyendo' ? 'inicio' : estado.fase;
  return (
    <div>
      <Anuncio estado={estado} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={paso} variants={aparecer} initial="oculto" animate="visible" exit="salida">
          {paso === 'inicio' ? (
            <PasoEntrada estado={estado} />
          ) : paso === 'columnas' ? (
            <PasoColumnas estado={estado} />
          ) : paso === 'validando' ? (
            <PasoValidando estado={estado} />
          ) : (
            <Resultados estado={estado} />
          )}
        </motion.div>
      </AnimatePresence>
      <PanelConfirmaciones />
    </div>
  );
}

/** Región viva para lectores de pantalla: inicio y fin de la validación (sin anunciar cada avance). */
function Anuncio({ estado }: { estado: EstadoSesion }) {
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {estado.fase === 'validando' || estado.fase === 'resultados' || estado.fase === 'columnas' ? estado.anuncio : ''}
    </p>
  );
}
