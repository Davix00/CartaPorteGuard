import type { ReactNode } from 'react';
import { Icon } from '../ui/index.ts';
import { MARCA } from './marca.ts';

const ENLACE =
  'inline-flex min-h-6 items-center rounded-sm font-medium text-ink underline decoration-primary/60 decoration-1 underline-offset-3 transition-colors hover:text-primary hover:decoration-primary';

/**
 * Pie discreto: privacidad, versión de los catálogos del SAT, reportar un error y autoría.
 * El enlace a la sección «Reportar» sirve también en las páginas estáticas; en la app, `onReportar` la
 * abre sin recargar y lleva la vista arriba.
 */
export function PiePagina({ onReportar }: { onReportar?: () => void }) {
  const { catalogo, version, conteos } = __DATOS__;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-6xl space-y-3 px-4 py-6 text-sm text-ink-muted sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <Icon name="candado" size={16} className="mt-0.5 shrink-0" />
            <span>
              Lo que escribes o abres se analiza en tu navegador y no se sube a ningún servidor.
              Solo sale lo que tú decides enviar: un reporte de error o una clave para mejorar la herramienta.
            </span>
          </p>
          <p title={`Versión de los datos: ${version}`}>
            Catálogos SAT Carta Porte 3.1 · c_ClaveProdServCP v{catalogo.version} rev. {catalogo.revision} ({catalogo.publicacion}) ·{' '}
            {conteos.claves.toLocaleString('es-MX')} claves
          </p>
        </div>
        <p>
          ¿Una clave no es correcta o falta en el catálogo?{' '}
          <a
            href="/#reportar"
            className={ENLACE}
            onClick={
              onReportar &&
              ((e) => {
                e.preventDefault();
                onReportar();
              })
            }
          >
            Reportar un error
          </a>
        </p>
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <span>
            © {MARCA.anio} {MARCA.autor}
          </span>
          <span aria-hidden="true">·</span>
          <Enlace href={MARCA.portafolio}>Portafolio</Enlace>
          <span aria-hidden="true">·</span>
          <Enlace href={MARCA.github}>GitHub</Enlace>
          <span aria-hidden="true">·</span>
          <Enlace href={MARCA.repositorio}>Código abierto ({MARCA.licencia})</Enlace>
        </p>
      </div>
    </footer>
  );
}

/** Enlace externo del pie: abre en otra pestaña y no comparte la página de origen. */
function Enlace({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={ENLACE}
    >
      {children}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}
