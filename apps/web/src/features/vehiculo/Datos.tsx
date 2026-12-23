import type { DatosAutotransporte } from '@ccp/engine';
import { useId, useState, type ReactNode } from 'react';
import { Badge, Button, Callout, Card, CardHeader, cn, CopyButton, Icon } from '../../ui/index.ts';
import { avisos, paraCopiar, pesoDesdeKilos, type Aviso, type Campos, type IdCampo } from './reglas/campos.ts';
import { esGrua, type Permiso } from './reglas/configurar.ts';
import { remolque } from './reglas/remolques.ts';
import { acciones } from './sesion.ts';

const FILA = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-4 md:grid-cols-[11rem_minmax(0,1fr)_auto] md:gap-x-5';

function Rotulo({ nombre, atributo, campo }: { nombre: string; atributo: string; campo?: string }) {
  return (
    <div className="col-span-2 mb-1 flex flex-wrap items-baseline gap-x-2 md:col-span-1 md:mb-0 md:block">
      {campo ? (
        <label htmlFor={campo} className="text-sm font-semibold">
          {nombre}
        </label>
      ) : (
        <h4 className="text-sm font-semibold">{nombre}</h4>
      )}
      <p className="font-mono text-xs text-ink-muted">{atributo}</p>
    </div>
  );
}

const Copiar = ({ valor, atributo }: { valor: string; atributo: string }) => <CopyButton text={valor} label={`Copiar ${atributo}`} iconOnly size="md" className="w-11 self-start px-0" />;

interface DatoProps {
  nombre: string;
  atributo: string;
  /** `null`: no hay qué capturar y no se ofrece copiar. */
  valor: string | null;
  sinValor?: string;
  descripcion?: string | undefined;
  porque: ReactNode;
  /** Las claves van en mono; las frases, no. */
  texto?: boolean;
}

/** Un dato que sale de las respuestas. */
function Dato({ nombre, atributo, valor, sinValor, descripcion, porque, texto }: DatoProps) {
  return (
    <li className={FILA}>
      <Rotulo nombre={nombre} atributo={atributo} />
      <div className="min-w-0">
        <p className={cn('text-lg font-semibold', valor !== null && !texto && 'font-mono break-all')}>{valor ?? sinValor}</p>
        {descripcion ? <p>{descripcion}</p> : null}
        <p className="mt-0.5 text-sm text-ink-muted">{porque}</p>
      </div>
      {valor === null ? null : <Copiar valor={valor} atributo={atributo} />}
    </li>
  );
}

const CONTROL =
  'min-h-11 w-full rounded-control border border-line-strong/70 bg-surface px-3 text-base text-ink placeholder:text-ink-muted/80 hover:border-line-strong focus-visible:border-primary aria-invalid:border-error';

function AvisoCampo({ id, aviso, onUsar }: { id: string; aviso: Aviso | undefined; onUsar(v: string): void }) {
  return (
    <div aria-live="polite">
      {aviso ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p id={id} className={cn('flex gap-1.5 text-sm', aviso.tono === 'error' ? 'text-error' : 'text-warn')}>
            <Icon name={aviso.tono === 'error' ? 'error' : 'alerta'} size={16} className="mt-0.5 shrink-0" />
            {aviso.texto}
          </p>
          {aviso.sugerencia ? (
            <Button className="min-h-11" onClick={() => onUsar(aviso.sugerencia!)}>
              Usar {aviso.sugerencia}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface CampoProps {
  id: IdCampo;
  nombre: string;
  atributo: string;
  porque: ReactNode;
  campos: Campos;
  aviso: Aviso | undefined;
  placeholder?: string;
  numerico?: 'numeric' | 'decimal';
  /** Placas y números de permiso: en mayúsculas y mono. */
  codigo?: boolean;
  children?: ReactNode;
}

/** Un dato que escribe la persona: se revisa mientras escribe y se copia cuando está bien. */
function Campo({ id, nombre, atributo, porque, campos, aviso, placeholder, numerico, codigo, children }: CampoProps) {
  const uid = useId();
  const listo = paraCopiar(campos, id, aviso);
  return (
    <li className={FILA}>
      <Rotulo nombre={nombre} atributo={atributo} campo={uid} />
      <div className={cn('min-w-0', listo === null && 'col-span-2')}>
        <input
          id={uid}
          value={campos[id]}
          onChange={(e) => acciones.capturar(id, e.target.value)}
          placeholder={placeholder}
          inputMode={numerico}
          autoComplete="off"
          autoCapitalize={codigo ? 'characters' : undefined}
          autoCorrect="off"
          spellCheck={false}
          maxLength={60}
          aria-invalid={aviso?.tono === 'error' ? true : undefined}
          aria-describedby={`${uid}-ayuda${aviso ? ` ${uid}-aviso` : ''}`}
          className={cn(CONTROL, 'max-w-md', codigo && 'font-mono uppercase placeholder:font-sans placeholder:normal-case')}
        />
        <AvisoCampo id={`${uid}-aviso`} aviso={aviso} onUsar={(v) => acciones.capturar(id, v)} />
        <p id={`${uid}-ayuda`} className="mt-1 text-sm text-ink-muted">
          {porque}
        </p>
        {children}
      </div>
      {listo === null ? null : <Copiar valor={listo} atributo={atributo} />}
    </li>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="border-t border-line pt-4 first-of-type:border-t-0 first-of-type:pt-0">
      <h3 className="font-semibold text-primary">{titulo}</h3>
      <ul className="divide-y divide-line">{children}</ul>
    </div>
  );
}

export interface DatosParaCapturarProps {
  clave: string;
  /** SubTipoRem de cada remolque. */
  tipos: readonly string[];
  permiso: Permiso;
  catalogo: DatosAutotransporte | null;
  campos: Campos;
}

/** Todos los datos del nodo Autotransporte, en el orden en que se capturan. */
export function DatosParaCapturar({ clave, tipos, permiso, catalogo, campos }: DatosParaCapturarProps) {
  const a = avisos(campos, { remolques: tipos.length, sinNumero: permiso.frase !== null || permiso.clave === null, anioActual: new Date().getFullYear() });
  const campo = (id: IdCampo) => ({ id, campos, aviso: a[id] });
  return (
    <Card as="section" aria-labelledby="vehiculo-datos">
      <CardHeader
        title={<span id="vehiculo-datos">Datos para tu Carta Porte</span>}
        description="Además de la configuración de arriba, copia cada uno en el campo con el mismo nombre. Lo que escribes aquí no se guarda ni sale de tu navegador."
      />
      <div className="space-y-4">
        <Grupo titulo="Permiso">
          <Dato
            nombre="Tipo de permiso"
            atributo="PermSCT"
            valor={permiso.clave}
            sinValor={permiso.porElegir ? 'Falta saber cuál' : 'Falta el permiso'}
            descripcion={catalogo?.tipoPermiso.find((t) => t.clave === permiso.clave)?.descripcion}
            porque={permiso.porque}
          />
          {permiso.frase || !permiso.clave ? (
            <Dato nombre="Número de permiso" atributo="NumPermisoSCT" valor={permiso.frase} sinValor={permiso.porElegir ? 'Primero define la clave' : 'Todavía no hay número'} texto porque={permiso.porqueNumero} />
          ) : (
            <Campo {...campo('permiso')} nombre="Número de permiso" atributo="NumPermisoSCT" codigo porque={permiso.porqueNumero} />
          )}
          {permiso.duda ? (
            <li className="py-4">
              <Callout tone="advertencia" title="Por confirmar: permiso para full">
                {permiso.duda}
              </Callout>
            </li>
          ) : null}
        </Grupo>
        <Grupo titulo="Vehículo">
          <Campo {...campo('peso')} nombre="Peso bruto vehicular" atributo="PesoBrutoVehicular" numerico="decimal" placeholder="Toneladas, p. ej. 2.30" porque="El vehículo vacío más la carga, en toneladas y con 2 decimales.">
            <Kilos campos={campos} vacio={a.vacio} carga={a.carga} />
          </Campo>
          <Campo {...campo('placa')} nombre="Placa del vehículo" atributo="PlacaVM" codigo porque="La de tu tarjeta de circulación: de 5 a 7 caracteres, sin guiones ni espacios." />
          <Campo {...campo('anio')} nombre="Año modelo" atributo="AnioModeloVM" numerico="numeric" placeholder="p. ej. 2020" porque="Cuatro cifras. También viene en la tarjeta de circulación." />
        </Grupo>
        <Grupo titulo="Remolques">
          {tipos.length === 0 ? (
            <Dato
              nombre="Remolques"
              atributo="Remolques"
              valor={null}
              sinValor="Ninguno: no agregues este nodo"
              porque={
                esGrua(clave)
                  ? `${clave} no admite remolque. Si lo agregas, el SAT lo rechaza (CP184).`
                  : clave === 'VL'
                  ? 'Dijiste que no jala un remolque. VL admite uno, pero solo si de verdad lo llevas.'
                  : `Dijiste que no jala un remolque y ${clave} no lo admite. Si lo agregas, el SAT lo rechaza (CP184).`
              }
            />
          ) : (
            tipos.flatMap((t, i) => {
              const cual = tipos.length > 1 ? ` ${i + 1}` : '';
              return [
                <Dato
                  key={`t${i}`}
                  nombre={`Tipo de remolque${cual}`}
                  atributo="SubTipoRem"
                  valor={t}
                  descripcion={catalogo?.subTipoRem.find((x) => x.clave === t)?.descripcion ?? remolque(t)?.nombre}
                  porque={
                    i ? 'Es la segunda caja.' : clave === 'VL' ? 'VL admite uno o ningún remolque; tú llevas uno.' : `${clave} exige remolque; si falta, el SAT lo rechaza (CP184).${tipos.length > 1 ? ' Aquí son dos: captura ambos.' : ''}`
                  }
                />,
                <Campo key={`p${i}`} {...campo(i ? 'placa2' : 'placa1')} nombre={`Placa del remolque${cual}`} atributo="Placa" codigo porque="Es la placa de la caja o remolque, distinta de la del vehículo." />,
              ];
            })
          )}
        </Grupo>
        <Grupo titulo="Seguro de responsabilidad civil">
          <Campo {...campo('aseguradora')} nombre="Aseguradora" atributo="AseguraRespCivil" porque="Es obligatorio: el nombre de la compañía que cubre daños a terceros." />
          <Campo {...campo('poliza')} nombre="Póliza" atributo="PolizaRespCivil" codigo porque="El número de esa póliza. El seguro ambiental solo va con material peligroso." />
        </Grupo>
      </div>
    </Card>
  );
}

/** Ayuda para quien tiene los pesos en kilos: suma y convierte. */
function Kilos({ campos, vacio, carga }: { campos: Campos; vacio: Aviso | undefined; carga: Aviso | undefined }) {
  const [abierto, setAbierto] = useState(campos.vacio !== '' || campos.carga !== '');
  const total = vacio?.tono === 'error' || carga?.tono === 'error' ? null : pesoDesdeKilos(campos);
  return (
    <details open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)} className="mt-2">
      <summary className="min-h-11 w-fit cursor-pointer py-3 text-sm font-medium text-primary">Calcularlo con kilos</summary>
      <div className="grid max-w-md grid-cols-2 items-start gap-3">
        <Kilo id="vacio" etiqueta="Vehículo vacío (kg)" valor={campos.vacio} aviso={vacio} />
        <Kilo id="carga" etiqueta="Carga de hoy (kg)" valor={campos.carga} aviso={carga} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3" aria-live="polite">
        {total ? (
          <>
            <Badge tone="ok">{total} toneladas</Badge>
            {campos.peso === total ? null : (
              <Button className="min-h-11" onClick={() => acciones.capturar('peso', total)}>
                Usar {total}
              </Button>
            )}
          </>
        ) : null}
      </div>
    </details>
  );
}

function Kilo({ id, etiqueta, valor, aviso }: { id: 'vacio' | 'carga'; etiqueta: string; valor: string; aviso: Aviso | undefined }) {
  const uid = useId();
  return (
    <div>
      <label htmlFor={uid} className="mb-1 block text-sm text-ink-muted">
        {etiqueta}
      </label>
      <input
        id={uid}
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        value={valor}
        onChange={(e) => acciones.capturar(id, e.target.value)}
        aria-invalid={aviso?.tono === 'error' ? true : undefined}
        aria-describedby={aviso ? `${uid}-aviso` : undefined}
        className={cn(CONTROL, 'tabular-nums')}
      />
      <AvisoCampo id={`${uid}-aviso`} aviso={aviso} onUsar={(v) => acciones.capturar(id, v)} />
    </div>
  );
}
