import { useLayoutEffect } from 'react';
import { ID_CAMPO } from '../features/clasificar/textos.ts';

/** Al sustituir la portada pintada en el build: muestra la pantalla y devuelve el foco al campo. */
export function AlMontar({ conFoco }: { conFoco: boolean }) {
  useLayoutEffect(() => {
    document.documentElement.classList.remove('otra-pestana', 'otra-seccion');
    if (conFoco) document.getElementById(ID_CAMPO)?.focus();
  }, [conFoco]);
  return null;
}
