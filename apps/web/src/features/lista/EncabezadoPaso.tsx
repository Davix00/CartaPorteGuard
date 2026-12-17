import { useEffect, useRef, type ReactNode } from 'react';
import { tomarFoco } from './foco.ts';

export interface EncabezadoPasoProps {
  titulo: ReactNode;
  descripcion?: ReactNode;
  acciones?: ReactNode;
  id?: string;
}

/** Título de un paso (como CardHeader) que recibe el foco al llegar a él después de una acción. */
export function EncabezadoPaso({ titulo, descripcion, acciones, id }: EncabezadoPasoProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (tomarFoco()) ref.current?.focus();
  }, []);
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 ref={ref} id={id} tabIndex={-1} className="scroll-mt-4 text-base outline-none font-semibold tracking-tight text-ink sm:text-lg">
          {titulo}
        </h2>
        {descripcion ? <div className="mt-0.5 text-sm text-ink-muted">{descripcion}</div> : null}
      </div>
      {acciones ? <div className="flex flex-wrap items-center gap-2">{acciones}</div> : null}
    </div>
  );
}
