/** Armazón de las páginas estáticas: mismo encabezado, pie, fondo y tarjetas que la app, sin JavaScript. */
import type { ReactNode } from 'react';
import { Logo } from '../app/Logo.tsx';
import { MARCA } from '../app/marca.ts';
import { PiePagina } from '../app/PiePagina.tsx';
import { Card, Icon, cn } from '../ui/index.ts';
import { FUENTES, type IdFuente } from './fuentes.ts';
import { GUIAS, RUTA_CLAVES, type Enlace } from './rutas.ts';

export interface Miga {
  nombre: string;
  ruta: string;
}

const MENU: readonly Pick<Enlace, 'ruta' | 'nombre'>[] = [
  { ruta: RUTA_CLAVES, nombre: 'Claves por mercancía' },
  GUIAS.clave,
  GUIAS.catalogo,
  GUIAS.xml,
  GUIAS.peligroso,
];

export const ENLACE = 'font-medium text-ink underline decoration-primary/60 decoration-1 underline-offset-3 hover:text-primary hover:decoration-primary';
const BOTON =
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-4 text-[0.9375rem] font-medium text-on-primary shadow-sm transition-colors hover:bg-primary-hover';

export function Plantilla({ h1, intro, migas, ruta, children }: { h1: string; intro: ReactNode; migas: readonly Miga[]; ruta: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col text-ink">
      <div className="fondo-manchas" aria-hidden="true" />
      <a
        href="#contenido"
        className="sr-only z-50 rounded-control bg-surface px-4 py-2 font-medium shadow-raised focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <header className="vidrio-fuerte border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <a href="/" className="flex min-w-0 items-center gap-2.5 rounded-control sm:gap-3">
            <Logo className="size-8 sm:size-9" />
            <span className="min-w-0">
              <span className="block text-[0.9375rem] leading-tight font-bold tracking-tight sm:text-xl">
                {MARCA.partes[0]}
                <span className="text-primary">{MARCA.partes[1]}</span>
              </span>
              <span className="hidden truncate text-sm text-ink-muted sm:block">{MARCA.subtitulo}</span>
            </span>
          </a>
          <a href="/#clasificar" className={BOTON}>
            <Icon name="buscar" size={18} />
            Buscar clave
          </a>
        </div>
        <nav aria-label="Guías" className="mx-auto max-w-6xl px-4 pb-3 sm:px-6">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {MENU.map((m) => (
              <li key={m.ruta}>
                <a
                  href={m.ruta}
                  aria-current={m.ruta === ruta ? 'page' : undefined}
                  className={cn('inline-flex min-h-8 items-center rounded-sm', m.ruta === ruta ? 'font-semibold text-primary' : 'text-ink-muted hover:text-ink')}
                >
                  {m.nombre}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
        <nav aria-label="Ruta de navegación" className="text-sm text-ink-muted">
          <ol className="flex flex-wrap gap-x-2 gap-y-1">
            {migas.map((m, i) => (
              <li key={m.ruta} className="flex gap-2">
                {i ? <span aria-hidden="true">/</span> : null}
                {i === migas.length - 1 ? (
                  <span aria-current="page">{m.nombre}</span>
                ) : (
                  <a href={m.ruta} className={ENLACE}>
                    {m.nombre}
                  </a>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="mt-4 text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">{h1}</h1>
        <p className="mt-3 max-w-[68ch] text-base sm:text-lg">{intro}</p>
        <div className="mt-6 space-y-6">{children}</div>
      </main>
      <PiePagina />
    </div>
  );
}

/** Bloque con título: tarjeta igual a las de la app. */
export function Seccion({ titulo, id, children }: { titulo: string; id?: string; children: ReactNode }) {
  return (
    <Card as="section">
      <h2 id={id} className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
        {titulo}
      </h2>
      <div className="mt-3 space-y-3">{children}</div>
    </Card>
  );
}

export function Subtitulo({ children }: { children: ReactNode }) {
  return <h3 className="pt-2 font-semibold text-ink">{children}</h3>;
}

export function Parrafo({ children }: { children: ReactNode }) {
  return <p className="max-w-[72ch]">{children}</p>;
}

export function Lista({ children }: { children: ReactNode }) {
  return <ul className="max-w-[72ch] list-disc space-y-1.5 pl-5 marker:text-primary">{children}</ul>;
}

export function EnlaceExterno({ fuente, children }: { fuente: IdFuente; children?: ReactNode }) {
  return (
    <a href={FUENTES[fuente].url} target="_blank" rel="noopener" className={ENLACE}>
      {children ?? FUENTES[fuente].titulo}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}

/** Fuentes del SAT y aviso de responsabilidad: va al final de todas las páginas. */
export function FuentesYAviso({ fuentes }: { fuentes: readonly IdFuente[] }) {
  return (
    <Seccion titulo="Fuentes y aviso">
      <Lista>
        {[...new Set(fuentes)].map((f) => (
          <li key={f}>
            <EnlaceExterno fuente={f} />
          </li>
        ))}
      </Lista>
      <Parrafo>
        Esta página orienta y no sustituye los documentos del SAT. La elección final de la clave y de los datos del CFDI es responsabilidad de quien lo
        emite.
      </Parrafo>
    </Seccion>
  );
}

/** Llamada a usar la herramienta, con ejemplos de qué escribir. */
export function AbrirHerramienta({ ejemplos }: { ejemplos?: readonly string[] }) {
  return (
    <Card as="section" tone="primary" aria-label="Abrir la herramienta">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">Busca la clave de tu artículo</p>
          <p className="mt-0.5 text-sm text-ink-muted">
            Escribe la descripción como la tienes en tu sistema
            {ejemplos?.length ? <>, por ejemplo {ejemplos.map((e) => `«${e}»`).join(' o ')}</> : null}. Se busca en tu navegador, sin enviarla.
          </p>
        </div>
        <a href="/#clasificar" className={BOTON}>
          Abrir el buscador
          <Icon name="derecha" size={18} />
        </a>
      </div>
    </Card>
  );
}
