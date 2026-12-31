import { Badge, Button, Callout, Card, CardHeader, CopyButton, Icon } from '../../ui/index.ts';
import { FUENTES } from '../../paginas/fuentes.ts';
import { DibujoVehiculo } from './DibujoVehiculo.tsx';
import { contar, geometria } from './geometria.ts';
import { ID_FOCO } from './Preguntas.tsx';
import { erroresComunes, esGrua, porqueConfig, type ErrorComun, type Permiso } from './reglas/configurar.ts';
import type { Forma } from './reglas/modelos.ts';
import type { Carroceria } from './reglas/remolques.ts';
import { acciones } from './sesion.ts';

export interface ClavePrincipalProps {
  clave: string;
  /** Descripción oficial, cuando ya cargó el catálogo. */
  descripcion: string | undefined;
  /** Carrocería de cada unidad que lleva carga. */
  cajas: readonly Carroceria[];
  forma: Forma;
  camioneta: boolean;
  /** Remolques que se capturan. */
  remolques: number;
}

/** Lo primero que se ve: la clave de configuración y el dibujo que la explica. */
export function ClavePrincipal({ clave, descripcion, cajas, forma, camioneta, remolques }: ClavePrincipalProps) {
  const aparte = clave === 'VL' && remolques > 0;
  const g = geometria(clave, camioneta);
  const n = g ? contar(g) : null;
  return (
    <Card as="section" tone="primary" aria-labelledby={ID_FOCO}>
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="min-w-0">
          <h2 id={ID_FOCO} tabIndex={-1} className="scroll-mt-40 text-sm font-medium text-ink-muted outline-none">
            Configuración de tu vehículo <span className="font-mono">(ConfigVehicular)</span>
          </h2>
          <p className="mt-1 font-mono text-5xl leading-none font-semibold tracking-wide">{clave}</p>
          {descripcion ? <p className="mt-3 text-lg leading-snug">{descripcion}</p> : null}
          <p className="mt-2 text-ink-muted">{porqueConfig(clave)}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {n ? (
              <Badge>
                {n.ejes} ejes, {n.llantas} llantas
              </Badge>
            ) : null}
            <Badge>{remolques ? `Con ${remolques} ${remolques === 1 ? 'remolque' : 'remolques'}` : 'Sin remolque'}</Badge>
          </div>
          <CopyButton text={clave} label="Copiar clave" variant="primary" size="md" className="mt-5" toastMessage={`Clave ${clave} copiada`} />
        </div>
        <figure className="min-w-0">
          <DibujoVehiculo clave={clave} cajas={cajas} forma={forma} aparte={aparte} camioneta={camioneta} detalle className="mx-auto w-full" />
          <figcaption className="mt-3 text-center text-sm text-ink-muted">{esGrua(clave) ? 'Dibujo ilustrativo: la clave de una grúa no dice cuántos ejes tiene.' : 'De lado y desde arriba, para contar las llantas.'}{aparte ? ' Los ejes del remolque son ilustrativos.' : ''}</figcaption>
        </figure>
      </div>
    </Card>
  );
}

/** Aviso cuando no hay un permiso que capturar. */
export function AvisoPermiso({ permiso }: { permiso: Permiso }) {
  if (permiso.clave) return null;
  return (
    <Callout tone="advertencia" title={permiso.porElegir ? 'Falta saber la clave de tu permiso' : 'Falta un permiso antes de timbrar'}>
      {permiso.porque} No pongas TPXX00 para salir del paso: revísalo con tu gestor.
    </Callout>
  );
}

/** Aclaración sobre la caja propia, con el cuidado que pide la fuente. */
export function AvisoCaja() {
  return (
    <Callout tone="info" title="Por qué la caja no es un remolque">
      No se engancha ni tiene ejes propios. Es una conclusión a partir de las definiciones de la NOM-012-SCT-2-2017 (4.26); el SAT no lo dice así para camionetas.
    </Callout>
  );
}

/** Los errores que tocan a este vehículo a la vista; los demás, en un desplegable. */
export function ErroresComunes({ clave, remolques, sinPermiso, auto }: { clave: string; remolques: number; sinPermiso: boolean; auto: boolean }) {
  const todos = erroresComunes(clave, remolques, sinPermiso, auto);
  const otros = todos.filter((e) => !e.tuCaso);
  return (
    <Card as="section" aria-labelledby="vehiculo-errores">
      <CardHeader title={<span id="vehiculo-errores">Revisa esto antes de timbrar</span>} description="Errores comunes con un vehículo como el tuyo." />
      <ListaErrores errores={todos.filter((e) => e.tuCaso)} />
      {otros.length ? (
        <details className="border-t border-line pt-2">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-primary">Otros errores comunes ({otros.length})</summary>
          <ListaErrores errores={otros} />
        </details>
      ) : null}
    </Card>
  );
}

function ListaErrores({ errores }: { errores: readonly ErrorComun[] }) {
  return (
    <ul className="divide-y divide-line">
      {errores.map((e) => (
        <li key={e.id} className="py-4 first:pt-0">
          <h3 className="font-semibold">{e.titulo}</h3>
          <p className="mt-1.5 flex gap-2 text-sm">
            <Icon name="error" size={17} className="mt-0.5 shrink-0 text-error" />
            <span className="min-w-0">
              <span className="sr-only">Mal: </span>
              {e.mal}
            </span>
          </p>
          <p className="mt-1 flex gap-2 text-sm">
            <Icon name="ok" size={17} className="mt-0.5 shrink-0 text-ok" />
            <span className="min-w-0">
              <span className="sr-only">Bien: </span>
              {e.bien}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}

const ENLACE = 'font-medium text-ink underline decoration-primary/60 underline-offset-3 hover:text-primary';

const SIN_CLAVE = {
  moto: 'No hay clave para motos ni bicicletas',
  pasajeros: 'No hay clave para autobuses',
  industrial: 'No hay clave para grúas industriales',
  grua: 'Falta un dato para darte la clave de tu grúa',
  ejes: 'El catálogo no trae una clave para esa combinación',
} as const;

/** El catálogo no trae una clave: se dice, sin ofrecer una parecida. */
export function SinClave({ motivo }: { motivo: keyof typeof SIN_CLAVE }) {
  return (
    <Card as="section" tone="primary" aria-labelledby={ID_FOCO}>
      <h2 id={ID_FOCO} tabIndex={-1} className="scroll-mt-40 text-xl font-semibold tracking-tight text-balance outline-none sm:text-2xl">
        {SIN_CLAVE[motivo]}
      </h2>
      {motivo === 'moto' ? (
        <>
          <p className="mt-2 max-w-[70ch]">
            El catálogo de configuraciones empieza en vehículos de cuatro llantas. El SAT dice que, si mueves la mercancía en bicicleta o motocicleta, no estás obligado a emitir la factura con complemento
            Carta Porte.
          </p>
          <p className="mt-2 max-w-[70ch] text-sm text-ink-muted">
            Lo dicen el{' '}
            <a href={FUENTES.instructivo.url} target="_blank" rel="noreferrer" className={ENLACE}>
              instructivo de autotransporte 3.1 (nota 4 de la configuración vehicular)
            </a>{' '}
            y la{' '}
            <a href={FUENTES.preguntas.url} target="_blank" rel="noreferrer" className={ENLACE}>
              pregunta frecuente 58
            </a>
            , que también cubre motocarros. Ambos citan la RMF 2024, y las reglas de Carta Porte de la{' '}
            <a href={FUENTES.rmf.url} target="_blank" rel="noreferrer" className={ENLACE}>
              RMF 2027
            </a>{' '}
            no mencionan motos ni bicicletas: confirma con tu contador que siga igual.
          </p>
        </>
      ) : motivo === 'pasajeros' ? (
        <>
          <p className="mt-2 max-w-[70ch]">
            Un autobús es un vehículo de pasajeros. El catálogo de configuraciones del SAT trae camiones, tractocamiones, grúas y vehículos ligeros de carga, pero ninguna clave de autobús. Si llevas mercancía
            en uno, consulta a tu gestor: no uses la clave de un camión parecido.
          </p>
          <p className="mt-2 max-w-[70ch] text-sm text-ink-muted">
            Lo revisé en los{' '}
            <a href={FUENTES.catalogos.url} target="_blank" rel="noreferrer" className={ENLACE}>
              catálogos de Carta Porte 3.1 (c_ConfigAutotransporte)
            </a>
            . Si en realidad es una van o un camión de carga, escribe su marca y modelo.
          </p>
        </>
      ) : motivo === 'industrial' ? (
        <>
          <p className="mt-2 max-w-[70ch]">
            Las grúas del catálogo de configuraciones son las del servicio de arrastre: de pluma, de plataforma y «Servicio de Grúas». Ninguna dice «industrial». Consulta a tu gestor: no uses una de esas claves
            por parecido.
          </p>
          <p className="mt-2 max-w-[70ch] text-sm text-ink-muted">
            Lo revisé en los{' '}
            <a href={FUENTES.catalogos.url} target="_blank" rel="noreferrer" className={ENLACE}>
              catálogos de Carta Porte 3.1 (c_ConfigAutotransporte)
            </a>
            . Para grúas industriales solo traen un permiso, TPAF15, y un tipo de remolque, CTR015.
          </p>
          <Button className="mt-4 min-h-11" onClick={() => acciones.abrir('grua')}>
            Es otro tipo de grúa
          </Button>
        </>
      ) : motivo === 'grua' ? (
        <>
          <p className="mt-2 max-w-[70ch]">
            El catálogo trae grúas de pluma y de plataforma, cada una de tipo A, B, C o D, y «Servicio de Grúas». El tipo viene en la placa de especificaciones del equipo o en su constancia de fabricación.
          </p>
          <p className="mt-2 max-w-[70ch] text-sm text-ink-muted">
            Lo que debe decir la placa está en la{' '}
            <a href="https://sidof.segob.gob.mx/notas/docFuente/5732999" target="_blank" rel="noreferrer" className={ENLACE}>
              NOM-053-SCT-2-2023 (6.1.4.2)
            </a>
            .
          </p>
        </>
      ) : (
        <p className="mt-2 max-w-[70ch]">Vuelve a contar los ejes, sin mezclar los del vehículo con los de la caja. Si son correctos, consulta a tu gestor: no uses una clave parecida.</p>
      )}
    </Card>
  );
}

/** Cuándo puede no hacer falta el complemento y hasta dónde llega la herramienta. */
export function Notas() {
  return (
    <div className="space-y-2 text-sm text-ink-muted">
      <p>
        <strong className="font-semibold text-ink">Quizá no necesites el complemento</strong> si no pasas por tramo federal (regla 2.7.7.2.1) o si usas hasta un C2 y recorres
        hasta 30 km de tramo federal (regla 2.7.7.2.8). Las dos son de la{' '}
        <a href={FUENTES.rmf.url} target="_blank" rel="noreferrer" className={ENLACE}>
          RMF 2027
        </a>{' '}
        y dicen lo mismo que en 2026. Hay excepciones, como comercio exterior, medicamentos e hidrocarburos.
      </p>
      <p>Esta herramienta orienta; no sustituye a tu contador ni a tu gestor de permisos.</p>
    </div>
  );
}
