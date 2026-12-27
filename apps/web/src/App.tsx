import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useEffect, type ComponentType } from 'react';
import { CargaCatalogo } from './app/CargaCatalogo.tsx';
import { EstadoCatalogo } from './app/EstadoCatalogo.tsx';
import { Logo } from './app/Logo.tsx';
import { MARCA } from './app/marca.ts';
import { MODOS_ARTICULOS, SECCIONES, abrirPestana, abrirSeccion, seccionDe, usePestanaActiva, type IdPestana } from './app/pestanas.ts';
import { PiePagina } from './app/PiePagina.tsx';
import { SelectorTema } from './app/SelectorTema.tsx';
import { ClasificarTab } from './features/clasificar/ClasificarTab.tsx';
import { DialogoReportar, ReportarTab } from './features/reportar/index.ts';
import { ListaTab } from './features/lista/ListaTab.tsx';
import { XmlTab } from './features/xml/XmlTab.tsx';
import { Presentacion, TituloPortada } from './paginas/Presentacion.tsx';
import { DOCUMENTOS } from './paginas/titulos.ts';
import { Button, Callout, TabPanel, Tabs, panel } from './ui/index.ts';

/** Si el archivo de la sección no baja (sin conexión, o se publicó otra versión), se dice y se puede recargar. */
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
  reportar: ReportarTab,
};

const ID = 'principal';
const ID_MODO = 'articulos';

/** Ancho parejo: al cambiar de sección el menú no se mueve. */
const MENU = 'w-full sm:w-auto sm:[&_button]:min-w-36';

export function App() {
  const activa = usePestanaActiva();
  const seccion = seccionDe(activa);
  const Contenido = CONTENIDO[activa];

  useEffect(() => {
    document.title = DOCUMENTOS[activa];
  }, [activa]);

  const irAReportar = () => {
    abrirPestana('reportar');
    window.scrollTo({ top: 0 });
    document.getElementById('contenido')?.focus({ preventScroll: true });
  };

  const contenido = (
    <Suspense fallback={<p className="py-10 text-center text-ink-muted">Abriendo…</p>}>
      <Contenido />
    </Suspense>
  );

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
          <Tabs items={SECCIONES} value={seccion} onChange={abrirSeccion} label="Herramientas" idPrefix={ID} className={MENU} />
        </nav>
      </header>

      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
        <TituloPortada seccion={seccion} />
        <CargaCatalogo />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={seccion} variants={panel} initial="oculto" animate="visible" exit="salida">
            {activa === 'clasificar' || activa === 'lista' ? (
              // El selector queda fuera de lo que se anima al cambiar de modo: conserva el foco del teclado.
              <TabPanel id={seccion} idPrefix={ID} enfocable={false}>
                <Tabs items={MODOS_ARTICULOS} value={activa} onChange={abrirPestana} label="Cómo revisar tus artículos" idPrefix={ID_MODO} variant="secundaria" className="mb-5" />
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={activa} variants={panel} initial="oculto" animate="visible" exit="salida">
                    <TabPanel id={activa} idPrefix={ID_MODO}>
                      {contenido}
                    </TabPanel>
                  </motion.div>
                </AnimatePresence>
              </TabPanel>
            ) : (
              <TabPanel id={seccion} idPrefix={ID}>
                {contenido}
              </TabPanel>
            )}
          </motion.div>
        </AnimatePresence>
        <Presentacion />
      </main>

      <PiePagina onReportar={irAReportar} />
      <DialogoReportar />
    </div>
  );
}
