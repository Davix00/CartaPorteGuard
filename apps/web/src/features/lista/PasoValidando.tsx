import { Button, Card, Icon, ProgressBar } from '../../ui/index.ts';
import { useCatalogo } from '../../worker/index.ts';
import { EncabezadoPaso } from './EncabezadoPaso.tsx';
import { pedirFoco } from './foco.ts';
import type { EstadoSesion } from './sesion.ts';
import { sesionLista } from './useSesionLista.ts';

const num = (n: number) => n.toLocaleString('es-MX');

/** Paso 3: avance de la validación (en el worker) con opción de cancelar. */
export function PasoValidando({ estado }: { estado: EstadoSesion }) {
  const { carga } = useCatalogo();
  const { hechos, total } = estado.avance ?? { hechos: 0, total: 0 };
  const esperandoCatalogo = carga.estado === 'cargando';
  const pct = total ? Math.round((hechos / total) * 100) : 0;

  return (
    <Card as="section" aria-labelledby="lista-validando" aria-busy="true">
      <EncabezadoPaso
        id="lista-validando"
        titulo="Revisando tu lista"
        descripcion={
          carga.estado === 'listo'
            ? `Comparamos cada artículo con las ${num(carga.info.claves)} claves del catálogo del SAT.`
            : 'Comparamos cada artículo con el catálogo del SAT.'
        }
      />
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Icon name="lista" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <ProgressBar label="Avance de la validación" value={esperandoCatalogo || !hechos ? undefined : hechos / total} />
          <p className="mt-3 text-sm text-ink">
            {esperandoCatalogo ? (
              'Esperando a que termine de cargar el catálogo…'
            ) : (
              <>
                <span className="font-semibold tabular-nums">{num(hechos)}</span> de <span className="tabular-nums">{num(total)}</span> artículos
                {hechos ? <span className="text-ink-muted"> · {pct} %</span> : null}
              </>
            )}
          </p>
          <p className="mt-1 text-sm text-ink-muted">Puedes cambiar de pestaña mientras tanto; la revisión sigue.</p>
          <Button
            className="mt-4"
            icon="cerrar"
            onClick={() => {
              pedirFoco();
              sesionLista.cancelar();
            }}
          >
            Cancelar
          </Button>
        </div>
      </div>
    </Card>
  );
}
