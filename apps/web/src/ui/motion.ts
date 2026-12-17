/**
 * Presets de animación (motion). Todos son sutiles: opacidad + desplazamiento
 * corto. `<MotionConfig reducedMotion="user">` en main.tsx desactiva los
 * desplazamientos cuando el sistema pide reducir movimiento.
 */
import type { Transition, Variants } from 'motion/react';

export const transicionSuave: Transition = { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] };
export const transicionRapida: Transition = { duration: 0.14, ease: [0.2, 0.8, 0.2, 1] };

/** Aparición de un bloque de resultados. */
export const aparecer: Variants = {
  oculto: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: transicionSuave },
  salida: { opacity: 0, y: -4, transition: transicionRapida },
};

/** Contenedor que escalona la aparición de sus hijos (`variants={aparecer}`). */
export const escalonar: Variants = {
  oculto: {},
  visible: { transition: { staggerChildren: 0.04, delayChildren: 0.02 } },
};

/** Cambio de pestaña. */
export const panel: Variants = {
  oculto: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: transicionSuave },
  salida: { opacity: 0, transition: { duration: 0.1 } },
};
