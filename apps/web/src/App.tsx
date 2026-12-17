import { AnimatePresence, motion } from 'motion/react';
import type { JSX } from 'react';
import { CargaCatalogo } from './app/CargaCatalogo.tsx';
import { EstadoCatalogo } from './app/EstadoCatalogo.tsx';
import { Logo } from './app/Logo.tsx';
import { PESTANAS, usePestanaActiva, type IdPestana } from './app/pestanas.ts';
import { PiePagina } from './app/PiePagina.tsx';
import { SelectorTema } from './app/SelectorTema.tsx';
import { ClasificarTab } from './features/clasificar/ClasificarTab.tsx';
import { ListaTab } from './features/lista/ListaTab.tsx';
import { XmlTab } from './features/xml/XmlTab.tsx';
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
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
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
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <div className="min-w-0">
              <h1 className="text-[0.9375rem] leading-tight font-semibold tracking-tight sm:text-lg">
                Clasificador <span className="block sm:inline">Carta Porte 3.1</span>
              </h1>
              <p className="hidden truncate text-sm text-ink-muted sm:block">Clave de producto, material peligroso y validación de XML</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <EstadoCatalogo />
            <SelectorTema />
          </div>
        </div>
        <nav aria-label="Herramientas" className="mx-auto max-w-6xl px-4 pb-3 sm:px-6">
          <Tabs items={PESTANAS} value={activa} onChange={cambiar} label="Herramientas" idPrefix={ID} className="w-full sm:w-auto" />
        </nav>
      </header>

      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
        <CargaCatalogo />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={activa} variants={panel} initial="oculto" animate="visible" exit="salida">
            <TabPanel id={activa} idPrefix={ID}>
              <Contenido />
            </TabPanel>
          </motion.div>
        </AnimatePresence>
      </main>

      <PiePagina />
    </div>
  );
}
