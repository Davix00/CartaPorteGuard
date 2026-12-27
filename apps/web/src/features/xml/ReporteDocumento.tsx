import type { Hallazgo, MercanciaXml, ValidacionXml } from '@ccp/engine';
import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Badge, Button, Callout, Card, CopyButton, Icon, ProgressBar, Spinner, aparecer, cn, type BadgeTone } from '../../ui/index.ts';
import type { ArchivoXml, Descripciones } from './estado.ts';
import { ListaHallazgos } from './HallazgoItem.tsx';
import { estadoLegible, lineaComprobante, persona, resumirConfig, ruta, textoReporteArchivo } from './reporte.ts';
import { SeccionPlegable } from './SeccionPlegable.tsx';

export interface ReporteDocumentoProps {
  archivo: ArchivoXml;
  descripciones: Descripciones | null;
  /** Hay más de un archivo en la lista (las secciones sin problemas empiezan plegadas). */
  varios: boolean;
  catalogoListo: boolean;
  onQuitar(): void;
}

const ESTADO: Record<ValidacionXml['resumen']['estado'], { tono: BadgeTone; etiqueta: string }> = {
  error: { tono: 'error', etiqueta: 'Con errores' },
  advertencia: { tono: 'advertencia', etiqueta: 'Revisar' },
  ok: { tono: 'ok', etiqueta: 'Sin problemas' },
};

/** Tarjeta con el resultado de un XML. */
export function ReporteDocumento({ archivo, descripciones, varios, catalogoListo, onQuitar }: ReporteDocumentoProps) {
  const listo = archivo.estado === 'listo' ? archivo.validacion : null;
  const texto = listo ? textoReporteArchivo({ nombre: archivo.nombre, validacion: listo, descripciones: descripciones ?? undefined }) : '';
  return (
    <motion.li variants={aparecer} initial="oculto" animate="visible" exit="salida">
      <Card as="article" aria-label={`Resultado de ${archivo.nombre}`} className="space-y-5">
        <header className="flex flex-wrap items-start gap-x-3 gap-y-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            <Icon name="xml" size={20} />
          </span>
          <div className="min-w-0 flex-1 basis-48">
            <h3 className="font-semibold break-all text-ink sm:text-lg">{archivo.nombre}</h3>
            <p className="text-sm text-ink-muted">
              {listo ? lineaComprobante(listo.documento) || 'Comprobante sin folio ni fecha' : archivo.estado === 'validando' ? 'Validando…' : 'No se pudo validar'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {listo ? <Badge tone={ESTADO[listo.resumen.estado].tono}>{ESTADO[listo.resumen.estado].etiqueta}</Badge> : null}
            {listo ? <CopyButton text={texto} label="Copiar" toastMessage="Reporte copiado" /> : null}
            <Button variant="ghost" size="sm" icon="cerrar" onClick={onQuitar} aria-label={`Quitar ${archivo.nombre}`} title="Quitar de la lista" />
          </div>
        </header>

        {archivo.estado === 'validando' ? (
          <div className="space-y-2" aria-busy="true">
            <p className="flex items-center gap-2 text-sm text-ink-muted">
              <Spinner />
              {catalogoListo ? 'Revisando claves, material peligroso, pesos y vehículo…' : 'Esperando a que termine de cargar el catálogo del SAT…'}
            </p>
            <ProgressBar label={`Validando ${archivo.nombre}`} />
          </div>
        ) : null}

        {archivo.estado === 'fallo' ? (
          <Callout tone="error" title={archivo.error}>
            {archivo.detalle ? <p>{archivo.detalle}</p> : null}
            <p className="mt-1">Asegúrate de subir el XML del comprobante (no el PDF) y de que el archivo esté completo.</p>
          </Callout>
        ) : null}

        {listo ? <Contenido v={listo} descripciones={descripciones} varios={varios} /> : null}
      </Card>
    </motion.li>
  );
}

function Contenido({ v, descripciones, varios }: { v: ValidacionXml; descripciones: Descripciones | null; varios: boolean }) {
  const doc = v.documento;
  const r = ruta(doc);
  const delDocumento = v.hallazgos.filter((h) => h.seccion === 'documento');
  const deMercancias = v.hallazgos.filter((h) => h.seccion === 'mercancias');
  const delVehiculo = v.hallazgos.filter((h) => h.seccion === 'vehiculo');
  const cuenta = (hs: readonly Hallazgo[], s: Hallazgo['severidad']) => hs.filter((h) => h.severidad === s).length;
  const rechazos = [...new Set(v.hallazgos.map((h) => h.codigoSat).filter(Boolean))];

  return (
    <>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Dato etiqueta="Emisor">{persona(doc.comprobante.emisor)}</Dato>
        <Dato etiqueta="Receptor">{persona(doc.comprobante.receptor)}</Dato>
        {r ? (
          <Dato etiqueta="Ruta" className="sm:col-span-2 lg:col-span-1">
            {r.origen} <span aria-hidden="true">→</span>
            <span className="sr-only"> a </span> {r.destino}
            {r.paradas ? ` (+${r.paradas} ${r.paradas === 1 ? 'parada' : 'paradas'})` : ''}
            {r.km ? <span className="text-ink-muted"> · {Number(r.km).toLocaleString('es-MX')} km</span> : null}
          </Dato>
        ) : null}
      </dl>

      <ul className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Resumen">
        <Contador valor={v.resumen.errores} etiqueta={v.resumen.errores === 1 ? 'Error' : 'Errores'} tono={v.resumen.errores ? 'error' : 'neutral'} />
        <Contador
          valor={v.resumen.advertencias}
          etiqueta={v.resumen.advertencias === 1 ? 'Advertencia' : 'Advertencias'}
          tono={v.resumen.advertencias ? 'advertencia' : 'neutral'}
        />
        <Contador
          valor={v.resumen.mercanciasSinObservaciones}
          de={v.resumen.mercancias}
          etiqueta="Mercancías sin observaciones"
          tono={v.resumen.mercancias && v.resumen.mercanciasSinObservaciones === v.resumen.mercancias ? 'ok' : 'neutral'}
        />
      </ul>

      <Callout tone={v.resumen.estado} title={estadoLegible(v)}>
        {rechazos.length ? `Lo marcado con ${rechazos.join(', ')} lo rechazaría el PAC al timbrar.` : v.resumen.estado === 'ok' ? 'Claves, material peligroso, pesos, vehículo, remolques y seguros en orden.' : null}
      </Callout>

      {delDocumento.length ? <ListaHallazgos doc={v.documento} items={delDocumento} /> : null}

      <div className="space-y-3">
        <SeccionPlegable
          titulo="Mercancías"
          icono="lista"
          resumen={`${v.resumen.mercancias.toLocaleString('es-MX')} ${v.resumen.mercancias === 1 ? 'mercancía' : 'mercancías'} · ${v.resumen.pesoMercanciasKg.toLocaleString('es-MX')} kg`}
          errores={cuenta(deMercancias, 'error')}
          advertencias={cuenta(deMercancias, 'advertencia')}
          abiertaInicial={!varios || deMercancias.some((h) => h.severidad !== 'info')}
        >
          <Mercancias v={v} hallazgos={deMercancias} />
        </SeccionPlegable>
        <SeccionPlegable
          titulo="Vehículo y remolques"
          icono="camion"
          resumen={resumenVehiculo(v, descripciones)}
          errores={cuenta(delVehiculo, 'error')}
          advertencias={cuenta(delVehiculo, 'advertencia')}
          abiertaInicial={!varios || delVehiculo.some((h) => h.severidad !== 'info')}
        >
          <Vehiculo v={v} hallazgos={delVehiculo} descripciones={descripciones} />
        </SeccionPlegable>
      </div>
    </>
  );
}

function Dato({ etiqueta, children, className }: { etiqueta: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{etiqueta}</dt>
      <dd className="mt-0.5 break-words text-ink">{children}</dd>
    </div>
  );
}

const TONO_CONTADOR: Record<'error' | 'advertencia' | 'ok' | 'neutral', string> = {
  error: 'bg-error-soft text-error border-error/25',
  advertencia: 'bg-warn-soft text-warn border-warn/25',
  ok: 'bg-ok-soft text-ok border-ok/25',
  neutral: 'bg-surface-2/60 text-ink border-line',
};

function Contador({ valor, de, etiqueta, tono }: { valor: number; de?: number; etiqueta: string; tono: keyof typeof TONO_CONTADOR }) {
  return (
    <li className={cn('rounded-control border px-3 py-2.5 sm:px-4 sm:py-3', TONO_CONTADOR[tono])}>
      <p className="font-mono text-2xl leading-none font-semibold sm:text-3xl">
        {valor.toLocaleString('es-MX')}
        {de !== undefined ? <span className="text-base font-normal opacity-80 sm:text-lg"> de {de.toLocaleString('es-MX')}</span> : null}
      </p>
      <p className="mt-1 text-xs leading-tight font-medium sm:text-sm">{etiqueta}</p>
    </li>
  );
}

/* ---------- Mercancías ---------- */

function Mercancias({ v, hallazgos }: { v: ValidacionXml; hallazgos: readonly Hallazgo[] }) {
  const [verLimpias, setVerLimpias] = useState(false);
  const generales = hallazgos.filter((h) => !h.donde.renglon);
  const porRenglon = new Map<number, Hallazgo[]>();
  for (const h of hallazgos) if (h.donde.renglon) porRenglon.set(h.donde.renglon, [...(porRenglon.get(h.donde.renglon) ?? []), h]);
  const conObservaciones = v.documento.mercancias.filter((m) => porRenglon.get(m.renglon)?.some((h) => h.severidad !== 'info'));
  const soloNotas = v.documento.mercancias.filter((m) => porRenglon.has(m.renglon) && !conObservaciones.includes(m));
  const limpias = v.documento.mercancias.filter((m) => !conObservaciones.includes(m));

  return (
    <div className="space-y-5">
      {generales.length ? (
        <div>
          <h4 className="mb-2 text-sm font-semibold text-ink">Totales</h4>
          <ListaHallazgos doc={v.documento} items={generales} />
        </div>
      ) : null}
      {[...conObservaciones, ...soloNotas].map((m) => (
        <div key={m.renglon}>
          <EncabezadoMercancia m={m} />
          <ListaHallazgos doc={v.documento} items={porRenglon.get(m.renglon) ?? []} />
        </div>
      ))}
      {limpias.length ? (
        <div>
          <Button variant="ghost" size="sm" icon={verLimpias ? 'izquierda' : 'ok'} aria-expanded={verLimpias} onClick={() => setVerLimpias((x) => !x)} className="text-ok">
            {verLimpias ? 'Ocultar' : 'Ver'} {limpias.length === 1 ? 'la mercancía sin observaciones' : `las ${limpias.length.toLocaleString('es-MX')} mercancías sin observaciones`}
          </Button>
          {verLimpias ? (
            <ul className="mt-2 divide-y divide-line rounded-control border border-line text-sm">
              {limpias.map((m) => (
                <li key={m.renglon} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2">
                  <span className="w-6 shrink-0 font-mono text-ink-muted">{m.renglon}</span>
                  <span className="font-mono text-ink">{m.bienesTransp ?? '—'}</span>
                  <span className="min-w-0 flex-1 basis-40 break-words text-ink">{m.descripcion ?? ''}</span>
                  <span className="font-mono text-ink-muted">{m.pesoEnKg ? `${m.pesoEnKg} kg` : ''}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {!hallazgos.length ? <p className="text-sm text-ok">Todas las mercancías están en orden.</p> : null}
    </div>
  );
}

function EncabezadoMercancia({ m }: { m: MercanciaXml }) {
  return (
    <h4 className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
      <span className="font-semibold text-ink">Mercancía {m.renglon}</span>
      {m.bienesTransp ? <code className="font-mono text-ink">{m.bienesTransp}</code> : null}
      <span className="min-w-0 break-words text-ink-muted">{m.descripcion ?? 'Sin descripción'}</span>
      {m.pesoEnKg ? <span className="font-mono text-ink-muted">· {m.pesoEnKg} kg</span> : null}
    </h4>
  );
}

/* ---------- Vehículo ---------- */

function resumenVehiculo(v: ValidacionXml, d: Descripciones | null): string {
  const at = v.documento.autotransporte;
  if (!at) return v.documento.otrosTransportes.length ? 'No es autotransporte' : 'Sin datos de autotransporte';
  const iv = at.identificacion;
  const partes = [
    iv?.configVehicular ? `${iv.configVehicular}${d?.config?.[iv.configVehicular] ? ` · ${resumirConfig(d.config[iv.configVehicular] as string)}` : ''}` : null,
    iv?.placaVM ? `placa ${iv.placaVM}` : null,
  ].filter(Boolean);
  return partes.join(' · ') || 'Autotransporte';
}

function Vehiculo({ v, hallazgos, descripciones }: { v: ValidacionXml; hallazgos: readonly Hallazgo[]; descripciones: Descripciones | null }) {
  const at = v.documento.autotransporte;
  const operador = v.documento.figuras?.find((f) => f.tipo === '01');
  const visibles = hallazgos.filter((h) => h.severidad !== 'info');
  return (
    <div className="space-y-4">
      {at ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-control bg-surface-2/50 p-3 text-sm sm:grid-cols-3 sm:p-4 lg:grid-cols-4">
          <Dato etiqueta="Configuración">
            {at.identificacion?.configVehicular ?? '—'}
            {at.identificacion?.configVehicular && descripciones?.config?.[at.identificacion.configVehicular] ? (
              <span className="block text-xs text-ink-muted">{descripciones.config[at.identificacion.configVehicular]}</span>
            ) : null}
          </Dato>
          <Dato etiqueta="Placa · modelo">
            <span className="font-mono">{at.identificacion?.placaVM ?? '—'}</span> · {at.identificacion?.anioModeloVM ?? '—'}
          </Dato>
          <Dato etiqueta="Peso bruto vehicular">{at.identificacion?.pesoBrutoVehicular ? `${at.identificacion.pesoBrutoVehicular} t` : '—'}</Dato>
          <Dato etiqueta="Permiso SICT">
            {at.permSCT ?? '—'}
            {at.numPermisoSCT ? <span className="block font-mono text-xs break-all text-ink-muted">{at.numPermisoSCT}</span> : null}
          </Dato>
          <Dato etiqueta="Remolques">
            {at.remolques?.length
              ? at.remolques.map((r) => (
                  <span key={r.renglon} className="block">
                    {r.subTipoRem ? (descripciones?.subTipoRem?.[r.subTipoRem] ?? r.subTipoRem) : '—'} <span className="font-mono text-ink-muted">{r.placa ?? ''}</span>
                  </span>
                ))
              : 'Sin remolque'}
          </Dato>
          <Dato etiqueta="Seguro de resp. civil">
            {at.seguros?.aseguraRespCivil ?? '—'}
            {at.seguros?.polizaRespCivil ? <span className="block font-mono text-xs text-ink-muted">{at.seguros.polizaRespCivil}</span> : null}
          </Dato>
          <Dato etiqueta="Seguro medio ambiente">{at.seguros?.aseguraMedAmbiente ?? 'No declarado'}</Dato>
          <Dato etiqueta="Operador">{operador ? (operador.nombre ?? operador.rfc ?? 'Sin nombre') : '—'}</Dato>
        </dl>
      ) : null}
      {hallazgos.length ? <ListaHallazgos doc={v.documento} items={hallazgos} /> : null}
      {at && !visibles.length ? (
        <p className="flex items-center gap-2 text-sm text-ok">
          <Icon name="ok" size={18} />
          Permiso, vehículo, remolques, seguros y operador en orden.
        </p>
      ) : null}
    </div>
  );
}
