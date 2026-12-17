import { Icon } from '../ui/index.ts';

/** Pie discreto: privacidad y versión de los catálogos del SAT. */
export function PiePagina() {
  const { catalogo, version, conteos } = __DATOS__;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-start gap-2">
          <Icon name="candado" size={16} className="mt-0.5 shrink-0" />
          Los archivos se procesan en tu navegador; no se suben a ningún servidor.
        </p>
        <p title={`Versión de los datos: ${version}`}>
          Catálogos SAT Carta Porte 3.1 · c_ClaveProdServCP v{catalogo.version} rev. {catalogo.revision} ({catalogo.publicacion}) ·{' '}
          {conteos.claves.toLocaleString('es-MX')} claves
        </p>
      </div>
    </footer>
  );
}
