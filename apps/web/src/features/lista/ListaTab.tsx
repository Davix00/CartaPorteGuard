/**
 * Pestaña "Validar lista" — STUB de la fase 1.
 *
 * El agente de esta pestaña la reemplaza (solo trabaja en src/features/lista/).
 * Herramientas disponibles: `api.classifyMany(items, { limite: 80, top: 3, onProgress, signal })`,
 * `api.lookupMany`, `api.peligrosos()`, <Dropzone>, <Table>, <Pagination>, `xlsx` (SheetJS).
 */
import { Card, CardHeader, Dropzone, EmptyState, useToast } from '../../ui/index.ts';

export function ListaTab() {
  const { notify } = useToast();
  return (
    <Card as="section">
      <CardHeader
        title="Validar lista de artículos"
        description="Sube o pega tu lista (Excel o CSV). Basta con la descripción; la clave actual, la clave ONU y el embalaje son opcionales."
      />
      <Dropzone
        accept=".xlsx,.xls,.csv,.txt,.tsv"
        title="Arrastra tu Excel o CSV aquí, o haz clic para elegirlo"
        onFiles={(f) => notify({ message: `Recibido: ${f[0]?.name ?? ''} (la validación llega en la siguiente fase)`, tone: 'info' })}
        onText={() => notify({ message: 'Texto pegado recibido (la validación llega en la siguiente fase)', tone: 'info' })}
      />
      <EmptyState
        icon="lista"
        title="Aquí aparecerá el resumen de tu lista"
        description="Errores, claves que conviene cambiar, compatibilidad de la clave actual y material peligroso, con descarga a Excel."
      />
    </Card>
  );
}
