import type { DatosAutotransporte } from '@ccp/engine';
import type { ReactNode } from 'react';
import { Badge, Callout, Card, CardHeader, CopyButton, Icon } from '../../ui/index.ts';
import { ANIO_MODELO, ASEGURADORA, PLACA_REMOLQUES, PLACA_VEHICULO, POLIZA } from './datos-inventados.ts';
import { DibujoVehiculo, type Carroceria } from './DibujoVehiculo.tsx';
import { contar, geometria } from './geometria.ts';
import { aToneladas, erroresComunes, PERMISO_INVENTADO, porqueConfig, type Permiso } from './maqueta.ts';
import { ID_FOCO } from './Preguntas.tsx';

export interface ClavePrincipalProps {
  clave: string;
  descripcion: string;
  carroceria: Carroceria;
  camioneta: boolean;
  /** Remolques que se capturan. */
  remolques: number;
}

/** Lo primero que se ve: la clave de configuración y el dibujo que la explica. */
export function ClavePrincipal({ clave, descripcion, carroceria, camioneta, remolques }: ClavePrincipalProps) {
  const g = geometria(clave, camioneta);
  const n = g ? contar(g) : null;
  return (
    <Card as="section" tone="primary" aria-labelledby={ID_FOCO}>
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="min-w-0">
          <h2 id={ID_FOCO} tabIndex={-1} className="text-sm font-medium text-ink-muted outline-none">
            Configuración de tu vehículo <span className="font-mono">(ConfigVehicular)</span>
          </h2>
          <p className="mt-1 font-mono text-5xl leading-none font-semibold tracking-wide">{clave}</p>
          <p className="mt-3 text-lg leading-snug">{descripcion}</p>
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
          <DibujoVehiculo clave={clave} carroceria={carroceria} camioneta={camioneta} detalle className="mx-auto w-full" />
          <figcaption className="mt-3 text-center text-sm text-ink-muted">De lado y desde arriba, para contar las llantas.</figcaption>
        </figure>
      </div>
    </Card>
  );
}

interface DatoProps {
  nombre: string;
  atributo: string;
  /** `null`: todavía no hay qué capturar. */
  valor: string | null;
  sinValor?: string;
  descripcion?: string | undefined;
  porque: ReactNode;
  inventado?: boolean;
  /** Las claves y números van en mono; las frases y nombres, no. */
  texto?: boolean;
  children?: ReactNode;
}

function Dato({ nombre, atributo, valor, sinValor, descripcion, porque, inventado, texto, children }: DatoProps) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-4 md:grid-cols-[11rem_minmax(0,1fr)_auto] md:gap-x-5">
      <div className="col-span-2 mb-1 flex flex-wrap items-baseline gap-x-2 md:col-span-1 md:mb-0 md:block">
        <h4 className="text-sm font-semibold">{nombre}</h4>
        <p className="font-mono text-xs text-ink-muted">{atributo}</p>
      </div>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={valor === null ? 'text-lg font-semibold' : texto ? 'text-lg font-semibold' : 'font-mono text-lg font-semibold break-all'}>{valor ?? sinValor}</span>
          {inventado ? (
            <Badge tone="info" withIcon={false}>
              Inventado
            </Badge>
          ) : null}
        </p>
        {descripcion ? <p>{descripcion}</p> : null}
        <p className="mt-0.5 text-sm text-ink-muted">{porque}</p>
        {children}
      </div>
      {valor === null ? null : <CopyButton text={valor} label={`Copiar ${atributo}`} iconOnly size="md" className="w-11 self-start px-0" />}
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
  /** Tipo de caja de cada remolque (c_SubTipoRem). */
  subTipo: string | undefined;
  remolques: number;
  permiso: Permiso;
  catalogo: DatosAutotransporte;
  vacioKg: number;
  cargaKg: number;
  onPeso(cual: 'vacioKg' | 'cargaKg', kg: number): void;
}

/** Todos los datos del nodo Autotransporte, en el orden en que se capturan. */
export function DatosParaCapturar({ clave, subTipo, remolques, permiso, catalogo, vacioKg, cargaKg, onPeso }: DatosParaCapturarProps) {
  const desc = (lista: readonly { clave: string; descripcion: string }[], c: string | null | undefined) => lista.find((x) => x.clave === c)?.descripcion;
  const total = vacioKg + cargaKg;
  return (
    <Card as="section" aria-labelledby="vehiculo-datos">
      <CardHeader title={<span id="vehiculo-datos">Datos para tu Carta Porte</span>} description="Además de la configuración de arriba, copia cada uno en el campo con el mismo nombre." />
      <div className="space-y-4">
        <Grupo titulo="Permiso">
          <Dato
            nombre="Tipo de permiso"
            atributo="PermSCT"
            valor={permiso.clave}
            sinValor="Falta el permiso"
            descripcion={desc(catalogo.tipoPermiso, permiso.clave)}
            porque={permiso.porque}
          />
          <Dato
            nombre="Número de permiso"
            atributo="NumPermisoSCT"
            valor={permiso.numero}
            sinValor="Todavía no hay número"
            texto
            inventado={permiso.numero === PERMISO_INVENTADO}
            porque={permiso.porqueNumero}
          />
        </Grupo>
        <Grupo titulo="Vehículo">
          <Dato
            nombre="Peso bruto vehicular"
            atributo="PesoBrutoVehicular"
            valor={aToneladas(total)}
            descripcion="toneladas"
            porque="Es el vehículo vacío más la carga, en toneladas y con 2 decimales."
          >
            <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
              <Kilos etiqueta="Vehículo vacío (kg)" valor={vacioKg} onCambio={(kg) => onPeso('vacioKg', kg)} />
              <Kilos etiqueta="Carga (kg)" valor={cargaKg} onCambio={(kg) => onPeso('cargaKg', kg)} />
            </div>
            <p className="mt-2 text-sm" aria-live="polite">
              {total.toLocaleString('es-MX')} kg ÷ 1,000 = <strong className="font-semibold">{aToneladas(total)} t</strong>
            </p>
          </Dato>
          <Dato nombre="Placa del vehículo" atributo="PlacaVM" valor={PLACA_VEHICULO} inventado porque="Va la de tu tarjeta de circulación: de 5 a 7 caracteres, sin guiones ni espacios." />
          <Dato nombre="Año modelo" atributo="AnioModeloVM" valor={ANIO_MODELO} inventado porque="Cuatro cifras. También viene en la tarjeta de circulación." />
        </Grupo>
        <Grupo titulo="Remolques">
          {remolques === 0 ? (
            <Dato
              nombre="Remolques"
              atributo="Remolques"
              valor={null}
              sinValor="Ninguno: no agregues este nodo"
              porque={
                clave === 'VL'
                  ? 'La caja va montada en el chasis. VL admite un remolque, pero solo si de verdad jalas uno.'
                  : `La caja va montada en el chasis y ${clave} no lleva remolque. Si lo agregas, el SAT lo rechaza (CP184).`
              }
            />
          ) : (
            Array.from({ length: remolques }, (_, i) => {
              const cual = remolques > 1 ? ` ${i + 1}` : '';
              return [
                <Dato
                  key={`t${i}`}
                  nombre={`Tipo de remolque${cual}`}
                  atributo="SubTipoRem"
                  valor={subTipo ?? null}
                  descripcion={desc(catalogo.subTipoRem, subTipo)}
                  porque={i ? 'Es la segunda caja.' : `${clave} exige remolque; si falta, el SAT lo rechaza (CP184).${remolques > 1 ? ' Aquí son dos: captura ambos.' : ''}`}
                />,
                <Dato key={`p${i}`} nombre={`Placa del remolque${cual}`} atributo="Placa" valor={PLACA_REMOLQUES[i] ?? ''} inventado porque="Es la placa de la caja, distinta de la del tractocamión." />,
              ];
            })
          )}
        </Grupo>
        <Grupo titulo="Seguro de responsabilidad civil">
          <Dato nombre="Aseguradora" atributo="AseguraRespCivil" valor={ASEGURADORA} texto inventado porque="Es obligatorio: el nombre de la compañía que cubre daños a terceros." />
          <Dato nombre="Póliza" atributo="PolizaRespCivil" valor={POLIZA} inventado porque="Número de esa póliza. El seguro ambiental solo va con material peligroso." />
        </Grupo>
      </div>
    </Card>
  );
}

function Kilos({ etiqueta, valor, onCambio }: { etiqueta: string; valor: number; onCambio(kg: number): void }) {
  return (
    <label className="flex flex-col justify-end text-sm">
      <span className="mb-1 text-ink-muted">{etiqueta}</span>
      <input
        inputMode="numeric"
        value={valor ? valor.toLocaleString('es-MX') : ''}
        onChange={(e) => onCambio(Number(e.target.value.replace(/\D/g, '').slice(0, 6)))}
        className="min-h-11 w-full rounded-control border border-line-strong/70 bg-surface px-3 text-base tabular-nums hover:border-line-strong focus-visible:border-primary"
      />
    </label>
  );
}

/** Aviso cuando no hay un permiso que capturar. */
export function AvisoPermiso({ permiso }: { permiso: Permiso }) {
  if (permiso.clave) return null;
  return (
    <Callout tone="advertencia" title="Falta un permiso antes de timbrar">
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

/** Cinco errores que se repiten; los de este vehículo van primero. */
export function ErroresComunes({ clave, totalKg }: { clave: string; totalKg: number }) {
  return (
    <Card as="section" aria-labelledby="vehiculo-errores">
      <CardHeader title={<span id="vehiculo-errores">Revisa esto antes de timbrar</span>} description="Son los errores más comunes al capturar el vehículo." />
      <ul>
        {erroresComunes(clave, totalKg).map((e) => (
          <li key={e.id} className="border-t border-line py-4">
            <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
              {e.titulo}
              {e.tuCaso ? <Badge tone="advertencia">Cuida este</Badge> : null}
            </h3>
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
    </Card>
  );
}

/** Cuándo puede no hacer falta el complemento y hasta dónde llega la herramienta. */
export function Notas() {
  return (
    <div className="space-y-2 text-sm text-ink-muted">
      <p>
        <strong className="font-semibold text-ink">Quizá no necesites el complemento</strong> si no pasas por tramo federal (regla 2.7.7.2.1) o si usas hasta un C2 y recorres
        hasta 30 km de tramo federal (regla 2.7.7.2.8 de la RMF 2026). Hay excepciones, como comercio exterior, medicamentos e hidrocarburos.
      </p>
      <p>Esta herramienta orienta; no sustituye a tu contador ni a tu gestor de permisos.</p>
    </div>
  );
}
