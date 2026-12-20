import { mpInfo, onuSugeridas } from '@ccp/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Badge, Callout, Card, CardHeader, CopyButton, SegmentedControl, aparecer } from '../../ui/index.ts';
import { armarAtributosXml, requiereDatosPeligroso, type RespuestaPeligroso } from './atributos.ts';
import type { SeleccionPeligroso } from './memoria.ts';
import { esExplosivo, terminosParaSugerir } from './peligrosos.ts';
import { SelectorCatalogo } from './SelectorCatalogo.tsx';
import { useBuscarMateriales, useEmbalajes } from './usePeligrosos.ts';

export interface MaterialPeligrosoProps {
  clave: string;
  /** Columna "Material Peligroso" de la clave: "0", "0,1" o "1". */
  mp: string;
  seleccion: SeleccionPeligroso;
  onCambiar(seleccion: SeleccionPeligroso): void;
  /** Palabras del artículo (raíces del motor) para sugerir materiales. */
  tokens: readonly string[];
}

const OPCIONES_RESPUESTA = [
  { value: 'no', label: 'No es peligroso' },
  { value: 'si', label: 'Sí es peligroso' },
] as const;

const FALTA: Record<string, string> = { CveMaterialPeligroso: 'la clave del material', Embalaje: 'el embalaje' };

/** Qué exige el XML según la clave y, si aplica, la elección de clave ONU y embalaje. */
export function MaterialPeligroso({ clave, mp, seleccion, onCambiar, tokens }: MaterialPeligrosoProps) {
  const info = mpInfo(mp);
  const pideDatos = requiereDatosPeligroso(mp, seleccion.peligroso);
  const xml = armarAtributosXml({
    clave,
    mp,
    peligroso: seleccion.peligroso,
    cveMaterial: seleccion.material?.clave ?? null,
    embalaje: seleccion.embalaje?.clave ?? null,
  });

  return (
    <Card as="section" aria-labelledby="clasificar-mp-titulo">
      <CardHeader
        title={<span id="clasificar-mp-titulo">Material peligroso y XML</span>}
        actions={<Badge tone={info.tono}>{info.etiqueta}</Badge>}
      />

      {mp === '1' ? (
        <p className="text-sm text-ink">
          Esta clave <strong>siempre es material peligroso</strong>. El nodo Mercancia debe llevar <Codigo>MaterialPeligroso="Sí"</Codigo>, la clave del
          material (<Codigo>CveMaterialPeligroso</Codigo>) y el tipo de embalaje (<Codigo>Embalaje</Codigo>).
        </p>
      ) : mp === '0,1' ? (
        <>
          <p className="text-sm text-ink">
            Esta clave <strong>puede ser material peligroso</strong>, así que el atributo <Codigo>MaterialPeligroso</Codigo> es obligatorio: «No», o «Sí»
            con la clave del material y el embalaje. Si falta, el SAT rechaza la Carta Porte (error CP155).
          </p>
          <div className="mt-4">
            <p id="clasificar-mp-pregunta" className="mb-1.5 text-sm font-medium text-ink">
              ¿Este artículo es material peligroso?
            </p>
            <SegmentedControl<RespuestaPeligroso>
              label="¿Este artículo es material peligroso?"
              options={OPCIONES_RESPUESTA}
              value={seleccion.peligroso}
              onChange={(peligroso) => onCambiar({ ...seleccion, peligroso })}
            />
            <p className="mt-1.5 text-xs text-ink-muted">
              Si no estás seguro, revisa la hoja de datos de seguridad del producto (sección 14, «Información relativa al transporte»): ahí viene el número ONU.
            </p>
          </div>
        </>
      ) : (
        <p className="text-sm text-ink">
          Esta clave <strong>no es material peligroso</strong>: en el XML no agregues el atributo <Codigo>MaterialPeligroso</Codigo>.
        </p>
      )}

      <AnimatePresence initial={false}>
        {pideDatos ? (
          <motion.div key="datos" variants={aparecer} initial="oculto" animate="visible" exit="salida">
            <DatosPeligroso clave={clave} seleccion={seleccion} onCambiar={onCambiar} tokens={tokens} />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="mt-5">
        <p className="text-sm font-medium text-ink">Atributos para el nodo Mercancia</p>
        <pre className="mt-1.5 rounded-control border border-line bg-surface-2 px-3.5 py-3 font-mono text-[0.8125rem] leading-relaxed break-all whitespace-pre-wrap text-ink">
          <code>{xml.texto}</code>
        </pre>
        {xml.faltantes.length ? (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-warn">
            <Badge tone="advertencia">Falta {xml.faltantes.map((f) => FALTA[f]).join(' y ')}</Badge>
            <span className="text-ink-muted">Puedes copiarlo así y completarlo después; vacío, el SAT lo rechaza.</span>
          </p>
        ) : null}
        <div className="mt-3">
          <CopyButton text={xml.texto} label="Copiar atributos XML" size="md" toastMessage="Atributos XML copiados" />
        </div>
      </div>
    </Card>
  );
}

function Codigo({ children }: { children: string }) {
  return <code className="rounded bg-surface-2 px-1 py-px font-mono text-[0.8125rem] break-words">{children}</code>;
}

function DatosPeligroso({ clave, seleccion, onCambiar, tokens }: Pick<MaterialPeligrosoProps, 'clave' | 'seleccion' | 'onCambiar' | 'tokens'>) {
  const [textoMaterial, setTextoMaterial] = useState('');
  const [textoEmbalaje, setTextoEmbalaje] = useState('');
  const terminos = terminosParaSugerir(tokens, onuSugeridas(clave));
  const materiales = useBuscarMateriales(textoMaterial, terminos);
  const embalajes = useEmbalajes(textoEmbalaje);
  const explosivo = seleccion.material && esExplosivo(seleccion.material.clase) ? seleccion.material : null;

  return (
    <div className="mt-5 grid gap-5 md:grid-cols-2">
      <SelectorCatalogo
        etiqueta="Clave del material (CveMaterialPeligroso)"
        ayuda="Número ONU de la hoja de seguridad, p. ej. 1950 para aerosoles."
        placeholder="Busca por nombre o número ONU"
        texto={textoMaterial}
        onTexto={setTextoMaterial}
        opciones={materiales.lista}
        claveDe={(m) => m.clave}
        descripcionDe={(m) => m.descripcion}
        extraDe={(m) => (m.clase ? `Clase ${m.clase}` : '')}
        seleccionada={seleccion.material}
        onElegir={(material) => onCambiar({ ...seleccion, material })}
        cargando={materiales.cargando}
        encabezado={materiales.sugeridos ? (materiales.lista.length ? 'Coincidencias con tu artículo (revisa antes de elegir)' : null) : 'Resultados'}
        vacio={
          materiales.error
            ? 'No se pudo cargar el catálogo de materiales peligrosos. Revisa tu conexión y vuelve a intentar.'
            : materiales.sugeridos
              ? 'Escribe el nombre del material o su número ONU, p. ej. «aerosol» o «1950».'
              : `Sin coincidencias para «${textoMaterial.trim()}». Prueba con otra palabra o con el número ONU.`
        }
        aviso={
          explosivo ? (
            <Callout tone="advertencia" title={`La clase ${explosivo.clase} es de explosivos`}>
              Úsala solo si el artículo de verdad es un explosivo; para refacciones y consumibles casi nunca aplica.
            </Callout>
          ) : null
        }
      />
      <SelectorCatalogo
        etiqueta="Tipo de embalaje (Embalaje)"
        ayuda="Cómo va empacado, p. ej. 4G para cajas de cartón."
        placeholder="Busca por clave o material del empaque"
        texto={textoEmbalaje}
        onTexto={setTextoEmbalaje}
        opciones={embalajes.opciones}
        claveDe={(e) => e.clave}
        descripcionDe={(e) => e.descripcion}
        seleccionada={seleccion.embalaje}
        onElegir={(embalaje) => onCambiar({ ...seleccion, embalaje })}
        cargando={embalajes.cargando}
        encabezado={textoEmbalaje.trim() ? 'Resultados' : 'Todos los tipos de embalaje'}
        vacio={
          embalajes.error
            ? 'No se pudo cargar el catálogo de embalajes. Revisa tu conexión y vuelve a intentar.'
            : `Sin coincidencias para «${textoEmbalaje.trim()}». Prueba con «caja», «bidón» o «cartón».`
        }
      />
    </div>
  );
}
