/**
 * Guías. Cada regla del complemento sale de un documento del SAT (ver fuentes.ts):
 * si algo no se puede respaldar ahí, no va aquí.
 */
import type { ReactNode } from 'react';
import { Table } from '../ui/index.ts';
import { Clave, Valor, conClaves, type Catalogo, type ClaveCatalogo } from './catalogo.tsx';
import { AbrirHerramienta, ENLACE, EnlaceExterno, FuentesYAviso, Lista, Parrafo, Plantilla, Seccion, type Miga } from './Plantilla.tsx';
import { CARGAS, GUIAS, LISTA_GUIAS, RUTA_CLAVES, rutaCarga } from './rutas.ts';
import { SEGMENTOS } from './segmentos.ts';

export interface PropsGuia {
  cat: Catalogo;
  migas: readonly Miga[];
}

export interface Pregunta {
  pregunta: string;
  respuesta: string;
}

const n = (x: number) => x.toLocaleString('es-MX');
const NOMBRES = new Map<string, string>(CARGAS);

function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={ENLACE}>
      {children}
    </a>
  );
}

/* ---------- Clave SAT para Carta Porte ---------- */

/** Se muestran en la página y son las mismas del FAQPage en JSON-LD. */
export const PREGUNTAS_CLAVE: readonly Pregunta[] = [
  {
    pregunta: '¿Qué clave va en BienesTransp?',
    respuesta: 'Una clave del catálogo c_ClaveProdServCP que corresponda a los bienes o mercancías que se trasladan. Va en cada mercancía del complemento Carta Porte.',
  },
  {
    pregunta: '¿c_ClaveProdServ y c_ClaveProdServCP son lo mismo?',
    respuesta:
      'No. c_ClaveProdServ es el catálogo del CFDI y se usa en los conceptos de la factura. c_ClaveProdServCP es el catálogo del complemento Carta Porte, se usa en BienesTransp e indica además si la mercancía puede ser material peligroso.',
  },
  {
    pregunta: '¿La clave del concepto y la de BienesTransp deben ser iguales?',
    respuesta:
      'Depende del tipo de CFDI. En el de tipo traslado, el instructivo del SAT pide que sean la misma. En el de tipo ingreso, el concepto lleva la clave del servicio de transporte y BienesTransp la de la mercancía.',
  },
  {
    pregunta: '¿Quién responde por la clave elegida?',
    respuesta: 'Quien emite el CFDI. Una herramienta de búsqueda ayuda a encontrar opciones, pero la decisión final es del emisor.',
  },
];

export function GuiaClave({ cat, migas }: PropsGuia) {
  return (
    <Plantilla
      h1="Clave SAT para Carta Porte: qué es y cómo elegirla"
      intro="En Carta Porte 3.1 cada mercancía lleva una clave de 8 dígitos en el atributo BienesTransp. Sale del catálogo c_ClaveProdServCP, que no es el mismo que usas en los conceptos de la factura."
      migas={migas}
      ruta={GUIAS.clave.ruta}
    >
      <AbrirHerramienta ejemplos={['AMORTIGUADOR DELANTERO', 'TARIMAS DE MADERA']} />
      <Seccion titulo="Qué es BienesTransp">
        <Parrafo>
          Es el campo «Bienes transportados» de cada mercancía. El instructivo del SAT pide registrar ahí una clave de c_ClaveProdServCP que corresponda con lo que
          se traslada, y pone como ejemplo {conClaves('{24131510}', cat)}.
        </Parrafo>
        <Parrafo>
          La clave también decide otro dato: según lo que diga su columna «Material peligroso», el XML debe llevar o no el atributo MaterialPeligroso. Lo explicamos en{' '}
          <A href={GUIAS.peligroso.ruta}>material peligroso en Carta Porte</A>.
        </Parrafo>
      </Seccion>
      <Seccion titulo="c_ClaveProdServ y c_ClaveProdServCP: la diferencia">
        <Table
          caption="Diferencias entre los dos catálogos"
          columns={[
            { id: 'dato', header: 'Dato', cell: (f) => f[0], primary: true },
            { id: 'cfdi', header: 'c_ClaveProdServ', cell: (f) => f[1] },
            { id: 'ccp', header: 'c_ClaveProdServCP', cell: (f) => f[2] },
          ]}
          rows={[
            ['Dónde se usa', 'Conceptos del CFDI (ClaveProdServ)', 'Mercancías del complemento Carta Porte (BienesTransp)'],
            ['Qué describe en un CFDI de ingreso', 'El servicio de transporte', 'La mercancía que va en el vehículo'],
            ['Qué describe en un CFDI de traslado', 'La mercancía: la misma clave que en BienesTransp', 'La mercancía'],
            ['Columna «Material peligroso»', 'No es donde se consulta', 'Sí: 0, 1 o 0,1'],
          ]}
          rowKey={(f) => f[0]!}
        />
        <Parrafo>
          En el CFDI de ingreso, el ejemplo del instructivo para el concepto es <Clave>78101802</Clave>, servicios de transporte de carga por carretera.
        </Parrafo>
      </Seccion>
      <Seccion titulo="Cómo elegir la clave, paso a paso">
        <ol className="max-w-[72ch] list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary">
          <li>Parte de qué es el artículo, no de la marca ni del número de parte: «filtro de aceite», no «LF9009».</li>
          <li>
            Busca también con otro nombre. El catálogo dice «pallets» donde aquí decimos tarimas ({conClaves('{=24112701}', cat)}) y «triplex» en lugar de triplay (
            {conClaves('{=11122001}', cat)}). La columna de palabras similares ayuda.
          </li>
          <li>
            Compara la descripción completa de las opciones. {conClaves('{40161504}', cat)} y {conClaves('{40161505}', cat)} cambian solo en el último dígito.
          </li>
          <li>
            Si hay una clave específica, es más clara que la de grupo. Las que terminan en 00 suelen nombrar al grupo, como {conClaves('{30111600}', cat)}, y dentro está{' '}
            {conClaves('{30111601}', cat)}.
          </li>
          <li>Revisa la columna «Material peligroso» de la clave elegida antes de armar el XML.</li>
          <li>Guarda la clave en tu catálogo de productos para usar siempre la misma en el mismo artículo.</li>
        </ol>
        <Parrafo>
          Los pasos son una recomendación práctica nuestra. Si tu mercancía es común, empieza por las <A href={RUTA_CLAVES}>claves por tipo de mercancía</A>.
        </Parrafo>
      </Seccion>
      <Seccion titulo="Preguntas frecuentes">
        {PREGUNTAS_CLAVE.map((p) => (
          <div key={p.pregunta} className="space-y-1">
            <h3 className="pt-1 font-semibold">{p.pregunta}</h3>
            <Parrafo>{p.respuesta}</Parrafo>
          </div>
        ))}
      </Seccion>
      <FuentesYAviso fuentes={['instructivo', 'preguntas', 'catalogos']} />
    </Plantilla>
  );
}

/* ---------- Catálogo por segmento ---------- */

export function GuiaCatalogo({ cat, migas }: PropsGuia) {
  const porSegmento = new Map<string, ClaveCatalogo[]>();
  for (const f of cat.filas) {
    const s = f.clave.slice(0, 2);
    porSegmento.set(s, [...(porSegmento.get(s) ?? []), f]);
  }
  const filas = [...porSegmento].sort(([a], [b]) => a.localeCompare(b));
  const total = (mp: string) => cat.filas.filter((f) => f.mp === mp).length;
  return (
    <Plantilla
      h1="Catálogo c_ClaveProdServCP de Carta Porte 3.1, por segmento"
      intro={`El catálogo del SAT para Carta Porte tiene ${n(cat.filas.length)} claves de 8 dígitos. Las claves de productos parecidos empiezan igual, y saberlo ayuda a revisar si una clave tiene sentido.`}
      migas={migas}
      ruta={GUIAS.catalogo.ruta}
    >
      <Seccion titulo="Cómo leer una clave">
        <Parrafo>Mientras más dígitos comparten dos claves, más se parecen los productos. Con el cemento se ve así:</Parrafo>
        <Lista>
          <li>
            <Clave>30</Clave>: materiales y piezas para construcción.
          </li>
          <li>
            <Clave>301116</Clave>: el grupo de {conClaves('{30111600}', cat)}.
          </li>
          <li>{conClaves('{30111601}', cat)}: el producto.</li>
        </Lista>
        <Parrafo>
          Cada fila del catálogo tiene además «palabras similares», útiles porque muchas descripciones no usan el español de México, y la columna «Material peligroso».
        </Parrafo>
      </Seccion>
      <Seccion titulo="Material peligroso en números">
        <Lista>
          <li>
            {n(total('0'))} claves con <Valor>0</Valor>: no peligrosas.
          </li>
          <li>
            {n(total('0,1'))} claves con <Valor>0,1</Valor>: depende del producto y hay que declararlo.
          </li>
          <li>
            {n(total('1'))} claves con <Valor>1</Valor>: peligrosas.
          </li>
        </Lista>
        <Parrafo>
          Qué hacer con cada valor está en <A href={GUIAS.peligroso.ruta}>material peligroso en Carta Porte</A>.
        </Parrafo>
      </Seccion>
      <AbrirHerramienta />
      <Seccion titulo="Los segmentos del catálogo">
        <Parrafo>
          Los conteos salen del catálogo. La descripción de cada segmento es nuestra, porque el archivo del SAT no trae un nombre para los dos primeros dígitos.
        </Parrafo>
        <Table
          caption="Segmentos de c_ClaveProdServCP"
          dense
          columns={[
            { id: 'segmento', header: 'Empieza con', cell: ([s]) => <Clave>{s}</Clave>, className: 'md:w-28' },
            { id: 'contenido', header: 'Qué contiene', cell: ([s]) => SEGMENTOS[s]?.contenido ?? sinSegmento(s) },
            { id: 'claves', header: 'Claves', align: 'end', cell: ([, f]) => n(f.length) },
            { id: 'declarar', header: 'Con 0,1 o 1', align: 'end', cell: ([, f]) => n(f.filter((x) => x.mp !== '0').length) },
            {
              id: 'paginas',
              header: 'Ejemplos',
              cell: ([s]) => {
                const p = SEGMENTOS[s]?.paginas;
                return p ? (
                  <span className="flex flex-col gap-1">
                    {p.map((x) => (
                      <A key={x} href={rutaCarga(x)}>
                        {NOMBRES.get(x)}
                      </A>
                    ))}
                  </span>
                ) : null;
              },
              className: 'md:w-60',
            },
          ]}
          rows={filas}
          rowKey={([s]) => s}
        />
      </Seccion>
      <FuentesYAviso fuentes={['catalogos', 'portal', 'preguntas']} />
    </Plantilla>
  );
}

function sinSegmento(s: string): never {
  throw new Error(`Falta describir el segmento ${s} en segmentos.ts`);
}

/* ---------- Validar XML ---------- */

/** Validaciones de la Matriz de errores 3.1 que la herramienta revisa. */
const REGLAS_XML: readonly (readonly [codigo: string, texto: string])[] = [
  ['CP148', 'Hay al menos una mercancía y un medio de transporte.'],
  ['CP149', 'PesoBrutoTotal es igual a la suma de PesoEnKg de las mercancías.'],
  ['CP154', 'NumTotalMercancias coincide con el número de mercancías.'],
  ['CP155', 'MaterialPeligroso va cuando la clave tiene 1 o 0,1 en el catálogo, y no va cuando tiene 0.'],
  ['CP156', 'CveMaterialPeligroso existe solo si MaterialPeligroso es «Sí» y está en el catálogo.'],
  ['CP157', 'Embalaje existe cuando hay clave de material peligroso y está en el catálogo.'],
  ['CP182', 'AseguraMedAmbiente va cuando alguna mercancía es material peligroso, y no va en otro caso.'],
  ['CP183', 'PolizaMedAmbiente acompaña a la aseguradora de medio ambiente.'],
  ['CP184', 'Los remolques corresponden a la configuración vehicular.'],
  ['CP194', 'Hay al menos una figura de transporte de tipo operador.'],
  ['CP196', 'El operador tiene número de licencia.'],
];

export function GuiaXml({ migas }: PropsGuia) {
  return (
    <Plantilla
      h1="Validar un XML de Carta Porte 3.1 antes de timbrar"
      intro="Abre o pega tu XML y la herramienta revisa las mercancías y el autotransporte contra reglas y catálogos del SAT. El archivo se procesa en tu navegador y no se sube a ningún servidor."
      migas={migas}
      ruta={GUIAS.xml.ruta}
    >
      <Seccion titulo="Cómo se usa">
        <ol className="max-w-[72ch] list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary">
          <li>
            Abre la pestaña <A href="/#xml">Validar XML</A>.
          </li>
          <li>Arrastra uno o varios archivos, elígelos o pega el texto del XML.</li>
          <li>Lee los hallazgos: cada uno dice dónde está, qué pasa y cómo corregirlo.</li>
          <li>Corrige en tu sistema de facturación y vuelve a revisar antes de timbrar.</li>
        </ol>
      </Seccion>
      <Seccion titulo="Reglas con código de error del SAT">
        <Parrafo>
          Estas validaciones están en la <EnlaceExterno fuente="matriz">Matriz de errores 3.1</EnlaceExterno>. Si tu proveedor de timbrado te devolvió uno de estos códigos, aquí ves qué
          revisar.
        </Parrafo>
        <Table
          caption="Códigos de la Matriz de errores que revisa la herramienta"
          dense
          columns={[
            { id: 'codigo', header: 'Código', cell: (r) => <Clave>{r[0]}</Clave>, className: 'md:w-28' },
            { id: 'regla', header: 'Qué se revisa', cell: (r) => r[1] },
          ]}
          rows={REGLAS_XML}
          rowKey={(r) => r[0]}
        />
      </Seccion>
      <Seccion titulo="Otras revisiones">
        <Lista>
          <li>Que cada clave de BienesTransp exista en c_ClaveProdServCP.</li>
          <li>Que el peso de cada mercancía exista, sea mayor que cero y no pase de tres decimales.</li>
          <li>Permiso, configuración vehicular, peso bruto vehicular, placa, año modelo y remolques.</li>
          <li>Seguros y pólizas de responsabilidad civil.</li>
        </Lista>
        <Parrafo>
          También da avisos que no son reglas del SAT, sino señales de un posible error de captura: una clave que no parece corresponder a la descripción, la misma pieza con
          claves distintas o un peso de 1 kg que parece de relleno.
        </Parrafo>
      </Seccion>
      <Seccion titulo="Qué no hace">
        <Lista>
          <li>No timbra ni modifica el XML.</li>
          <li>No revisa sellos, certificados ni si un RFC está activo.</li>
          <li>Las reglas de transporte son las de autotransporte; las propias de marítimo, aéreo y ferroviario no se revisan.</li>
        </Lista>
        <Parrafo>Que no aparezcan errores no garantiza que el timbrado sea aceptado: tu proveedor de certificación hace la validación completa.</Parrafo>
      </Seccion>
      <FuentesYAviso fuentes={['matriz', 'estandar', 'instructivo']} />
    </Plantilla>
  );
}

/* ---------- Material peligroso ---------- */

export function GuiaPeligroso({ cat, migas }: PropsGuia) {
  return (
    <Plantilla
      h1="Material peligroso en Carta Porte 3.1: cuándo se declara"
      intro="Depende de la clave de la mercancía. La columna «Material peligroso» de c_ClaveProdServCP tiene tres valores posibles, y cada uno pide algo distinto en el XML."
      migas={migas}
      ruta={GUIAS.peligroso.ruta}
    >
      <Seccion titulo="Qué significa cada valor">
        <Table
          caption="Valores de la columna Material peligroso"
          columns={[
            { id: 'valor', header: 'Valor', cell: (f) => <Valor>{f[0]!}</Valor>, className: 'md:w-20' },
            { id: 'significa', header: 'Significa', cell: (f) => f[1] },
            { id: 'xml', header: 'En el XML', cell: (f) => f[2] },
            { id: 'ejemplo', header: 'Ejemplo', cell: (f) => conClaves(f[3]!, cat) },
          ]}
          rows={[
            ['0', 'No es peligroso', 'El atributo MaterialPeligroso se omite', '{30111601}'],
            ['1', 'Es peligroso', 'MaterialPeligroso debe existir, con «Sí»', '{15101505}'],
            ['0,1', 'Puede serlo, según su composición', 'MaterialPeligroso debe existir: «Sí» o «No»', '{26111703}'],
          ]}
          rowKey={(f) => f[0]!}
        />
        <Parrafo>
          Un error fácil de cometer es dejar vacío el dato en una clave con <Valor>0,1</Valor> pensando que «no es peligroso» equivale a no ponerlo. Si no lo es, el atributo va con
          «No». Cuando falta o sobra, el código de error es <Clave>CP155</Clave>.
        </Parrafo>
      </Seccion>
      <Seccion titulo="Si la respuesta es «Sí»">
        <Lista>
          <li>
            <strong>CveMaterialPeligroso</strong>: la clave de c_MaterialPeligroso que corresponde al material, conforme a la NOM-002-SCT-SEMAR-ARTF/2023 o la que la sustituya.
          </li>
          <li>
            <strong>Embalaje</strong>: una clave de c_TipoEmbalaje.
          </li>
          <li>
            <strong>DescripEmbalaje</strong>: la descripción del embalaje.
          </li>
          <li>
            <strong>AseguraMedAmbiente y PolizaMedAmbiente</strong>: en autotransporte, la aseguradora y la póliza de daños al medio ambiente. Basta una mercancía peligrosa para
            que se pidan.
          </li>
        </Lista>
        <Parrafo>Con «No», la clave del material y el embalaje no deben existir.</Parrafo>
      </Seccion>
      <Seccion titulo="Quién decide si es peligroso">
        <Parrafo>
          El SAT indica que clasificar la sustancia es responsabilidad de quien carga, despacha, embarca o envía el material. Puede auxiliarse del catálogo o del resultado de un
          laboratorio de pruebas acreditado.
        </Parrafo>
        <Parrafo>En la práctica, pide al fabricante la hoja de datos de seguridad: ahí viene el número ONU cuando el producto está regulado para transporte.</Parrafo>
      </Seccion>
      <Seccion titulo="Cantidades exceptuadas">
        <Parrafo>
          Para mercancías peligrosas embaladas conforme a la NOM-011-1-SCT-2-2022, el SAT describe un llenado especial: se conserva el «Sí» con su clave y embalaje, y en los
          campos del seguro de medio ambiente se registran la leyenda y el número que identifican a la norma. El texto exacto está en la nota 7 del{' '}
          <EnlaceExterno fuente="instructivo">instructivo</EnlaceExterno> y en la pregunta 55 de las <EnlaceExterno fuente="preguntas">preguntas frecuentes</EnlaceExterno>.
        </Parrafo>
      </Seccion>
      <Seccion titulo="Envases vacíos">
        <Parrafo>
          Si trasladas embalajes o contenedores vacíos que llevaron material peligroso, el instructivo pide emitir un CFDI con complemento Carta Porte para ese traslado.
        </Parrafo>
      </Seccion>
      <Seccion titulo="Mercancías comunes que piden declararlo">
        <Parrafo>Estas claves tienen 0,1 y es fácil pasarlas por alto:</Parrafo>
        <Lista>
          {(
            [
              ['{14111507}', 'papel-y-carton'],
              ['{24131510}', 'electrodomesticos'],
              ['{50121539}', 'carne-pescado-y-lacteos'],
              ['{50202201}', 'bebidas'],
              ['{25174002}', 'refacciones'],
              ['{31211502}', 'pinturas-y-solventes'],
            ] as const
          ).map(([clave, slug]) => (
            <li key={clave}>
              {conClaves(clave, cat)}: <A href={rutaCarga(slug)}>{NOMBRES.get(slug)}</A>
            </li>
          ))}
        </Lista>
      </Seccion>
      <AbrirHerramienta ejemplos={['PINTURA EN AEROSOL', 'BATERÍA PARA CAMIÓN']} />
      <FuentesYAviso fuentes={['preguntas', 'instructivo', 'estandar', 'matriz']} />
    </Plantilla>
  );
}

/* ---------- Índice de mercancías ---------- */

export function IndiceClaves({ migas }: PropsGuia) {
  return (
    <Plantilla
      h1="Claves SAT para Carta Porte por tipo de mercancía"
      intro="Elige lo que transportas para ver sus claves principales de c_ClaveProdServCP, las que se confunden entre sí y si hay que declarar material peligroso."
      migas={migas}
      ruta={RUTA_CLAVES}
    >
      <Seccion titulo="Mercancías">
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {CARGAS.map(([slug, nombre]) => (
            <li key={slug}>
              <a href={rutaCarga(slug)} className={`${ENLACE} inline-flex min-h-9 items-center`}>
                {nombre}
              </a>
            </li>
          ))}
        </ul>
      </Seccion>
      <AbrirHerramienta />
      <Seccion titulo="Guías">
        <Lista>
          {LISTA_GUIAS.map((g) => (
            <li key={g.ruta}>
              <A href={g.ruta}>{g.nombre}</A>: {g.resumen}
            </li>
          ))}
        </Lista>
      </Seccion>
      <FuentesYAviso fuentes={['catalogos', 'portal']} />
    </Plantilla>
  );
}
