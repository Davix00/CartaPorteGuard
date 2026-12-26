/**
 * Pestaña a la que lleva una tecla (patrón WAI-ARIA tabs): ←/→ dan la vuelta, Inicio y Fin van
 * a los extremos. `null` si la tecla no mueve.
 */
export function pestanaConTecla(tecla: string, actual: number, total: number): number | null {
  switch (tecla) {
    case 'ArrowRight':
      return (actual + 1) % total;
    case 'ArrowLeft':
      return (actual - 1 + total) % total;
    case 'Home':
      return 0;
    case 'End':
      return total - 1;
    default:
      return null;
  }
}
