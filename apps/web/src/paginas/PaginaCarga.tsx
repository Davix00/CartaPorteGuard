/** Página de un tipo de mercancía: tabla de claves, confusiones frecuentes y material peligroso. */
import { CONTENIDO, type Carga } from './cargas.ts';
import { Clave, TablaClaves, Valor, conClaves, type Catalogo } from './catalogo.tsx';
import type { IdFuente } from './fuentes.ts';
import { AbrirHerramienta, ENLACE, EnlaceExterno, FuentesYAviso, Lista, Parrafo, Plantilla, Seccion, Subtitulo, type Miga } from './Plantilla.tsx';
import { CARGAS, GUIAS, rutaCarga, type SlugCarga } from './rutas.ts';

const NOMBRES = new Map<string, string>(CARGAS);

export const clavesDe = (c: Carga) => c.grupos.flatMap((g) => g.claves);

export const fuentesDe = (c: Carga): IdFuente[] => ['catalogos', 'instructivo', 'preguntas', ...(c.regla?.fuentes ?? [])];

export function PaginaCarga({ slug, migas, cat }: { slug: SlugCarga; migas: readonly Miga[]; cat: Catalogo }) {
  const c = CONTENIDO[slug];
  return (
    <Plantilla h1={c.h1} intro={conClaves(c.intro, cat)} migas={migas} ruta={rutaCarga(slug)}>
      <Seccion titulo="Claves principales">
        {c.grupos.map((g) => (
          <div key={g.titulo} className="space-y-3">
            <Subtitulo>{g.titulo}</Subtitulo>
            <TablaClaves claves={g.claves} titulo={g.titulo} cat={cat} />
          </div>
        ))}
        <p className="text-sm text-ink-muted">
          Es una selección. Las descripciones, las palabras similares y el valor de material peligroso son los del catálogo c_ClaveProdServCP del SAT.
        </p>
      </Seccion>

      <AbrirHerramienta ejemplos={c.ejemplos} />

      <Seccion titulo="Claves que se confunden">
        {c.confusiones.map((x) => (
          <div key={x.titulo} className="space-y-1">
            <Subtitulo>{x.titulo}</Subtitulo>
            <Parrafo>{conClaves(x.texto, cat)}</Parrafo>
          </div>
        ))}
      </Seccion>

      <Seccion titulo="¿Es material peligroso?">
        <ResumenPeligroso claves={clavesDe(c)} cat={cat} />
        {c.notaPeligroso ? <Parrafo>{conClaves(c.notaPeligroso, cat)}</Parrafo> : null}
        <Parrafo>
          La regla completa está en{' '}
          <a href={GUIAS.peligroso.ruta} className={ENLACE}>
            material peligroso en Carta Porte
          </a>
          .
        </Parrafo>
      </Seccion>

      {c.regla ? (
        <Seccion titulo={c.regla.titulo}>
          <Parrafo>{conClaves(c.regla.texto, cat)}</Parrafo>
          <p className="text-sm text-ink-muted">
            Fuente:{' '}
            {c.regla.fuentes.map((f, i) => (
              <span key={f}>
                {i ? '; ' : ''}
                <EnlaceExterno fuente={f} />
              </span>
            ))}
            .
          </p>
        </Seccion>
      ) : null}

      <Seccion titulo="Otras mercancías">
        <Lista>
          {c.relacionadas.map((s) => (
            <li key={s}>
              <a href={rutaCarga(s)} className={ENLACE}>
                {NOMBRES.get(s)}
              </a>
            </li>
          ))}
        </Lista>
      </Seccion>

      <FuentesYAviso fuentes={fuentesDe(c)} />
    </Plantilla>
  );
}

/** Sale de los valores del catálogo, no de un texto escrito a mano. */
function ResumenPeligroso({ claves, cat }: { claves: readonly string[]; cat: Catalogo }) {
  const con = (mp: string) => claves.filter((k) => cat.leer(k).mp === mp);
  const [no, depende, si] = [con('0'), con('0,1'), con('1')];
  if (no.length === claves.length)
    return (
      <Parrafo>
        Las {claves.length} claves de esta página tienen <Valor>0</Valor> en la columna «Material peligroso»: el catálogo no las considera peligrosas y el XML no
        debe llevar el atributo MaterialPeligroso.
      </Parrafo>
    );
  return (
    <>
      <Parrafo>De las {claves.length} claves de esta página:</Parrafo>
      <Lista>
        {si.length ? (
          <li>
            <strong>{si.length}</strong> con <Valor>1</Valor>, siempre peligrosas (<Claves claves={si} />
            ). El XML lleva MaterialPeligroso con «Sí», la clave del material, el embalaje y el seguro de daños al medio ambiente.
          </li>
        ) : null}
        {depende.length ? (
          <li>
            <strong>{depende.length}</strong> con <Valor>0,1</Valor>, depende del producto (<Claves claves={depende} />
            ). El atributo MaterialPeligroso es obligatorio y tú declaras «Sí» o «No».
          </li>
        ) : null}
        {no.length ? (
          <li>
            <strong>{no.length}</strong> con <Valor>0</Valor>, no peligrosas. El atributo no debe ir en el XML.
          </li>
        ) : null}
      </Lista>
    </>
  );
}

function Claves({ claves }: { claves: readonly string[] }) {
  return claves.map((k, i) => (
    <span key={k}>
      {i ? ', ' : ''}
      <Clave>{k}</Clave>
    </span>
  ));
}
