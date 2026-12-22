import { AnimatePresence, motion } from 'motion/react';
import type { JSX } from 'react';
import { CargaCatalogo } from './app/CargaCatalogo.tsx';
import { EstadoCatalogo } from './app/EstadoCatalogo.tsx';
import { Logo } from './app/Logo.tsx';
import { MARCA } from './app/marca.ts';
import { PESTANAS, usePestanaActiva, type IdPestana } from './app/pestanas.ts';
import { PiePagina } from './app/PiePagina.tsx';
import { SelectorTema } from './app/SelectorTema.tsx';
import { ClasificarTab } from './features/clasificar/ClasificarTab.tsx';
import { ListaTab } from './features/lista/ListaTab.tsx';
import { XmlTab } from './features/xml/XmlTab.tsx';
import { Presentacion, TituloPortada } from './paginas/Presentacion.tsx';
import { TabPanel, Tabs, panel } from './ui/index.ts';

const CONTENIDO: Record<IdPestana, () => JSX.Element> = {
  clasificar: ClasificarTab,
  lista: ListaTab,
  xml: XmlTab,
};

const ID = 'principal';

export function App() {
  const [activa, cambiar] = usePestanaActiva();
  const Contenido = CONTENIDO[activa];

  return (
    <div className="flex min-h-dvh flex-col text-ink">
      {/* Manchas de color fijas que se ven a través del vidrio (index.css). */}
      <div className="fondo-manchas" aria-hidden="true" />
      <a
        href="#contenido"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('contenido')?.focus();
        }}
        className="sr-only z-50 rounded-control bg-surface px-4 py-2 font-medium shadow-raised focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <header className="vidrio-fuerte border-b border-line sm:sticky sm:top-0 sm:z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Logo className="size-8 sm:size-9" />
            <div className="min-w-0">
              <p className="text-[0.9375rem] leading-tight font-bold tracking-tight sm:text-xl">
                {MARCA.partes[0]}
                <span className="text-primary">{MARCA.partes[1]}</span>
              </p>
              <p className="truncate text-xs text-ink-muted sm:hidden">{MARCA.subtituloCorto}</p>
              <p className="hidden truncate text-sm text-ink-muted sm:block">{MARCA.subtitulo}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* En móvil se omite: la tarjeta de carga ya muestra el avance y los errores del catálogo. */}
            <div className="hidden sm:flex">
              <EstadoCatalogo />
            </div>
            <SelectorTema />
          </div>
        </div>
        <nav aria-label="Herramientas" className="mx-auto max-w-6xl px-4 pb-3 sm:px-6">
          <Tabs items={PESTANAS} value={activa} onChange={cambiar} label="Herramientas" idPrefix={ID} className="w-full sm:w-auto" />
        </nav>
      </header>

      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
        <TituloPortada />
        <CargaCatalogo />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={activa} variants={panel} initial="oculto" animate="visible" exit="salida">
            <TabPanel id={activa} idPrefix={ID}>
              <Contenido />
            </TabPanel>
          </motion.div>
        </AnimatePresence>
        <Presentacion />
      </main>

      <PiePagina />
    </div>
  );
}
