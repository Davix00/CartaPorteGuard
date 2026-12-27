/** Portada: el título de la página (sobre la herramienta) y, debajo, qué hace y las guías. */
import { MARCA } from '../app/marca.ts';
import type { IdSeccion } from '../app/pestanas.ts';
import { Card } from '../ui/index.ts';
import { CARGAS, LISTA_GUIAS, RUTA_CLAVES, rutaCarga } from './rutas.ts';
import { TITULOS } from './titulos.ts';

const ENLACE = 'font-medium text-ink underline decoration-primary/60 decoration-1 underline-offset-3 hover:text-primary hover:decoration-primary';

export function TituloPortada({ seccion }: { seccion: IdSeccion }) {
  const t = TITULOS[seccion];
  return (
    <div className="mb-5">
      <h1 className="text-xl leading-tight font-bold tracking-tight text-balance sm:text-2xl">{t.titulo}</h1>
      <p className="mt-1 max-w-[80ch] text-sm text-ink-muted sm:text-base">
        {t.texto}
      </p>
    </div>
  );
}

const USOS = [
  {
    titulo: 'Artículos, uno por uno',
    texto: 'Escribe la descripción y recibe la clave sugerida, otras opciones, el motivo y si debes declarar material peligroso.',
  },
  { titulo: 'Artículos, lista completa', texto: 'Sube un Excel o CSV con tus artículos y claves actuales para ver cuáles revisar.' },
  { titulo: 'Vehículos', texto: 'Dinos qué manejas y arma la configuración, el permiso, el peso y los remolques del complemento.' },
  { titulo: 'XML', texto: 'Revisa mercancías, pesos, seguros, vehículo y operador antes de mandar a timbrar.' },
];

export function Presentacion() {
  return (
    <div className="mt-10 space-y-6 border-t border-line pt-8">
      <section aria-labelledby="que-hace">
        <h2 id="que-hace" className="text-lg font-semibold tracking-tight sm:text-xl">
          Qué puedes hacer aquí
        </h2>
        <p className="mt-2 max-w-[75ch]">
          {MARCA.nombre} busca en las {__DATOS__.conteos.claves.toLocaleString('es-MX')} claves del catálogo del SAT que se usan en el atributo BienesTransp. Es gratis,
          no pide registro y lo que escribes o abres se analiza en tu navegador.
        </p>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {USOS.map((u) => (
            <li key={u.titulo}>
              <h3 className="font-semibold">{u.titulo}</h3>
              <p className="mt-0.5 text-sm text-ink-muted">{u.texto}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-[75ch] text-sm text-ink-muted">
          Los resultados son sugerencias. La elección final de la clave es responsabilidad de quien emite el CFDI.
        </p>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card as="section" aria-labelledby="guias">
          <h2 id="guias" className="text-base font-semibold tracking-tight sm:text-lg">
            Guías de Carta Porte
          </h2>
          <ul className="mt-3 space-y-3">
            {LISTA_GUIAS.map((g) => (
              <li key={g.ruta}>
                <a href={g.ruta} className={ENLACE}>
                  {g.nombre}
                </a>
                <p className="text-sm text-ink-muted">{g.resumen}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card as="section" aria-labelledby="mercancias">
          <h2 id="mercancias" className="text-base font-semibold tracking-tight sm:text-lg">
            <a href={RUTA_CLAVES} className={ENLACE}>
              Claves por tipo de mercancía
            </a>
          </h2>
          <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {CARGAS.map(([slug, nombre]) => (
              <li key={slug}>
                <a href={rutaCarga(slug)} className={`${ENLACE} inline-flex min-h-8 items-center`}>
                  {nombre}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
