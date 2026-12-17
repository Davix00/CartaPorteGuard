/**
 * Pestaña "Clasificar artículo" — STUB de la fase 1.
 *
 * Es una vista previa mínima que demuestra la API del worker y los componentes
 * base. El agente de esta pestaña la reemplaza por completo (solo trabaja en
 * src/features/clasificar/). Ver DESIGN.md → "Pestaña Clasificar".
 */
import { atributosXml, confianza, mpInfo, type Resultado } from '@ccp/engine';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { Badge, Button, Card, CardHeader, CopyButton, EmptyState, Table, TextInput, aparecer, type Column } from '../../ui/index.ts';
import { useCatalogo } from '../../worker/index.ts';

type Candidata = Resultado['list'][number];

const EJEMPLOS = ['COMPRESOR PWR PRO PARA KENWORTH T680', 'MORTIGUADOR DELANTERO', 'BOLSA DE AIRE PARA SUSPENSION 1R14', 'GUANTE DE NITRILO'];

const COLUMNAS: Column<Candidata>[] = [
  { id: 'clave', header: 'Clave', primary: true, className: 'font-mono w-28', cell: (c) => c.code },
  { id: 'desc', header: 'Descripción', cell: (c) => c.desc },
  {
    id: 'compat',
    header: 'Compatibilidad',
    align: 'end',
    cell: (c) => <Badge tone={confianza(c.score).tono}>{c.score} %</Badge>,
  },
  { id: 'mp', header: 'Material peligroso', cell: (c) => <Badge tone={mpInfo(c.mp).tono}>{mpInfo(c.mp).etiqueta}</Badge> },
];

export function ClasificarTab() {
  const { api } = useCatalogo();
  const [texto, setTexto] = useState('');
  const [resultado, setResultado] = useState<{ q: string; r: Resultado } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function clasificar(q: string) {
    const limpio = q.trim();
    if (!limpio) return;
    setOcupado(true);
    try {
      setResultado({ q: limpio, r: await api.classify(limpio) });
    } finally {
      setOcupado(false);
    }
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void clasificar(texto);
  };

  const mejor = resultado?.r.list[0];

  return (
    <div className="space-y-6">
      <Card as="section">
        <CardHeader
          title="Clasificar artículo"
          description="Escribe el nombre del artículo como lo tienes en tu sistema. Marcas, números de parte y medidas se ignoran solos."
        />
        <form onSubmit={enviar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <TextInput
            label="Descripción del artículo"
            hideLabel
            size="lg"
            className="flex-1"
            placeholder="p. ej. AMORTIGUADOR DELANTERO PARA CAMIÓN"
            autoComplete="off"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <Button type="submit" variant="primary" size="lg" icon="buscar" loading={ocupado}>
            Clasificar
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <span>Ejemplos:</span>
          {EJEMPLOS.map((ej) => (
            <Button
              key={ej}
              size="sm"
              variant="ghost"
              wrap
              className="border border-line"
              onClick={() => {
                setTexto(ej);
                void clasificar(ej);
              }}
            >
              {ej}
            </Button>
          ))}
        </div>
      </Card>

      <AnimatePresence mode="wait">
        {!resultado ? null : mejor ? (
          <motion.div key={resultado.q} variants={aparecer} initial="oculto" animate="visible" exit="salida" className="space-y-4">
            <Card tone="primary" as="section" aria-label="Clave sugerida">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm text-ink-muted">Clave sugerida · leído como «{resultado.r.head.join(' ')}»</p>
                  <p className="mt-1 font-mono text-4xl font-semibold tracking-wide text-ink">{mejor.code}</p>
                  <p className="mt-1 text-lg">{mejor.desc}</p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <Badge tone={confianza(mejor.score).tono}>
                    {mejor.score} % · confianza {confianza(mejor.score).nivel.toLowerCase()}
                  </Badge>
                  <Badge tone={mpInfo(mejor.mp).tono}>{mpInfo(mejor.mp).descripcion}</Badge>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <CopyButton text={mejor.code} label="Copiar clave" variant="primary" size="md" toastMessage={`Clave ${mejor.code} copiada`} />
                <CopyButton text={atributosXml(mejor.code, mejor.mp)} label="Copiar atributos XML" size="md" />
              </div>
            </Card>
            <Table caption="Otras claves posibles" columns={COLUMNAS} rows={resultado.r.list.slice(1)} rowKey={(c) => c.code} />
          </motion.div>
        ) : (
          <motion.div key={`vacio-${resultado.q}`} variants={aparecer} initial="oculto" animate="visible" exit="salida">
            <Card>
              <EmptyState
                icon="buscar"
                title={`Sin coincidencias para «${resultado.q}»`}
                description="Prueba con el nombre genérico de la pieza (p. ej. «válvula», «manguera»)."
              />
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
