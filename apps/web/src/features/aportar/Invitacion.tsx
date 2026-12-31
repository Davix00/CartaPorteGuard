import { Button } from '../../ui/index.ts';
import { useCatalogo } from '../../worker/index.ts';
import type { Oferta } from './aporte.ts';
import { sesionAporte, useAporte } from './panel.ts';

/** Abre el aporte con la clave buscada en el catálogo que ya está cargado. */
function useAbrir() {
  const { api } = useCatalogo();
  return (oferta: Oferta) => sesionAporte.abrir(oferta, (clave) => api.lookup(clave));
}

/** Junto a la confirmación, solo si la herramienta no estaba segura. No interrumpe: se puede ignorar. */
export function Invitacion({ oferta, onRechazar }: { oferta: Oferta; onRechazar(): void }) {
  useAporte(); // al enviar o rechazar deja de mostrarse
  const abrir = useAbrir();
  if (sesionAporte.yaDecidida(oferta.texto)) return null;
  const rechazar = () => {
    sesionAporte.rechazar(oferta.texto);
    onRechazar();
  };
  return (
    <div className="mt-4 border-t border-line pt-4">
      <p className="text-sm font-semibold text-ink">¿Nos ayudas a mejorar?</p>
      <p className="mt-0.5 text-sm text-ink-muted">La herramienta no estaba segura de este artículo. Si compartes la clave que elegiste, podemos agregarla. Verás todo antes de enviarlo.</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <Button size="sm" aria-haspopup="dialog" onClick={() => abrir(oferta)}>
          Compartir esta clave
        </Button>
        <Button size="sm" variant="ghost" onClick={rechazar}>
          No, gracias
        </Button>
      </div>
    </div>
  );
}

/** Donde no hay ninguna clave que elegir: para quien la encontró por otro lado. */
export function YaSeLaClave({ oferta, className }: { oferta: Oferta; className?: string }) {
  useAporte();
  const abrir = useAbrir();
  if (sesionAporte.yaDecidida(oferta.texto)) return null;
  return (
    <Button size="sm" variant="ghost" icon="check" aria-haspopup="dialog" onClick={() => abrir(oferta)} className={className}>
      Ya sé cuál es la clave: compartirla
    </Button>
  );
}
