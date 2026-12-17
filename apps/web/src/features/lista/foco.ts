/**
 * Foco entre pasos: al cambiar de paso (p. ej. el botón "Validar" desaparece),
 * el título del paso nuevo recibe el foco para que el teclado y los lectores de
 * pantalla sigan el flujo. Solo después de una acción, no al volver a la pestaña.
 */
let pendiente = false;

export function pedirFoco(): void {
  pendiente = true;
}

/** Devuelve `true` una sola vez después de `pedirFoco()`. */
export function tomarFoco(): boolean {
  const p = pendiente;
  pendiente = false;
  return p;
}
