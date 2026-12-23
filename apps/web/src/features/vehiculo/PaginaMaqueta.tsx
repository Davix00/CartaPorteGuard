import { Logo } from '../../app/Logo.tsx';
import { MARCA } from '../../app/marca.ts';
import { PESTANAS, type IdPestana } from '../../app/pestanas.ts';
import { PiePagina } from '../../app/PiePagina.tsx';
import { SelectorTema } from '../../app/SelectorTema.tsx';
import { TituloPortada } from '../../paginas/Presentacion.tsx';
import type { DatosAutotransporte } from '@ccp/engine';
import { TabPanel, Tabs, type TabItem } from '../../ui/index.ts';
import { VehiculoTab } from './VehiculoTab.tsx';

const CON_VEHICULO: readonly TabItem<IdPestana | 'vehiculo'>[] = [...PESTANAS, { id: 'vehiculo', label: 'Vehículo', icon: 'camion' }];

/** La pestaña dentro del encabezado y el pie de la app. Las otras pestañas abren la app real. */
export function PaginaMaqueta({ catalogo, inicial }: { catalogo: DatosAutotransporte; inicial: string | null }) {
  return (
    <div className="flex min-h-dvh flex-col text-ink">
      <div className="fondo-manchas" aria-hidden="true" />
      <header className="vidrio-fuerte border-b border-line sm:sticky sm:top-0 sm:z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Logo className="size-8 sm:size-9" />
            <div className="min-w-0">
              <p className="text-[0.9375rem] leading-tight font-bold tracking-tight sm:text-xl">
                {MARCA.partes[0]}
                <span className="text-primary">{MARCA.partes[1]}</span>
              </p>
              <p className="text-xs text-ink-muted sm:text-sm">Maqueta con datos inventados</p>
            </div>
          </div>
          <SelectorTema />
        </div>
        <nav aria-label="Herramientas" className="mx-auto max-w-6xl px-4 pb-3 sm:px-6">
          {/* Con cuatro pestañas, en celular el ícono va arriba del texto: en una línea no caben desde 320 px. */}
          <Tabs
            items={CON_VEHICULO}
            value="vehiculo"
            onChange={(id) => {
              if (id !== 'vehiculo') window.location.href = `./#${id}`;
            }}
            label="Herramientas"
            idPrefix="maqueta"
            className="w-full sm:w-auto max-sm:[&_button]:px-1 max-sm:[&_button]:py-1.5 max-sm:[&_button]:text-xs max-sm:[&_button>span:last-child]:flex-col max-sm:[&_button>span:last-child]:gap-0.5"
          />
        </nav>
      </header>
      <main id="contenido" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <TituloPortada />
        <TabPanel id="vehiculo" idPrefix="maqueta">
          <VehiculoTab catalogo={catalogo} inicial={inicial} />
        </TabPanel>
      </main>
      <PiePagina />
    </div>
  );
}
