import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useEffect, type ComponentType } from 'react';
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
import { TITULOS } from './paginas/titulos.ts';
import { Button, Callout, TabPanel, Tabs, panel } from './ui/index.ts';

/** Si el archivo de la pestaña no baja (sin conexión, o se publicó otra versión), se dice y se puede recargar. */
function SinPestana() {
  return (
    <Callout tone="error" title="No se pudo abrir esta herramienta">
      <p>Revisa tu conexión y vuelve a cargar la página.</p>
      <Button className="mt-3" onClick={() => window.location.reload()}>
        Volver a cargar
      </Button>
    </Callout>
  );
}

/** Se descarga al abrirla: no pesa en la carga inicial. */
const VehiculoTab = lazy(() =>
  import('./features/vehiculo/VehiculoTab.tsx').then(
    (m) => ({ default: m.VehiculoTab as ComponentType }),
    () => ({ default: SinPestana as ComponentType }),
  ),
);

const CONTENIDO: Record<IdPestana, ComponentType> = {
  clasificar: ClasificarTab,
  lista: ListaTab,
  xml: XmlTab,
  vehiculo: VehiculoTab,
};

const ID = 'principal';

/** En celular el ícono va arriba del nombre: así caben las cuatro. */
const PESTANAS_CELULAR =
  'w-full sm:w-auto max-sm:[&_button]:px-1 max-sm:[&_button]:py-1.5 max-sm:[&_button]:text-xs max-sm:[&_button>span:last-child]:flex-col max-sm:[&_button>span:last-child]:gap-0.5';

export function App() {
  const [activa, cambiar] = usePestanaActiva();
  const Contenido = CONTENIDO[activa];

  useEffect(() => {
    document.title = TITULOS[activa].documento;
  }, [activa]);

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
          <Tabs items={PESTANAS} value={activa} onChange={cambiar} label="Herramientas" idPrefix={ID} className={PESTANAS_CELULAR} />
        </nav>
      </header>

      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
        <TituloPortada pestana={activa} />
        <CargaCatalogo />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={activa} variants={panel} initial="oculto" animate="visible" exit="salida">
            <TabPanel id={activa} idPrefix={ID}>
              <Suspense fallback={<p className="py-10 text-center text-ink-muted">Abriendo…</p>}>
                <Contenido />
              </Suspense>
            </TabPanel>
          </motion.div>
        </AnimatePresence>
        <Presentacion />
      </main>

      <PiePagina />
    </div>
  );
}
