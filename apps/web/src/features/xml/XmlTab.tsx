/**
 * Pestaña "Validar XML" (mercancías + autotransporte) — STUB de la fase 1.
 *
 * El agente de esta pestaña la reemplaza (solo trabaja en src/features/xml/).
 * Herramientas disponibles: `api.classifyMany(items, { limite: 5, forzarClave: false, conCabeza: true })`,
 * `api.lookupMany`, `api.peligrosos()`, `api.autotransporte()`, `api.mercancias()`, <Dropzone>, <Table>.
 */
import { Card, CardHeader, Dropzone, EmptyState, useToast } from '../../ui/index.ts';

export function XmlTab() {
  const { notify } = useToast();
  return (
    <Card as="section">
      <CardHeader
        title="Validar XML de Carta Porte"
        description="Revisa mercancías y autotransporte antes de timbrar: claves, material peligroso, pesos, configuración vehicular y remolques."
      />
      <Dropzone
        accept=".xml"
        title="Arrastra el XML aquí, o haz clic para elegirlo"
        onFiles={(f) => notify({ message: `Recibido: ${f[0]?.name ?? ''} (la validación llega en la siguiente fase)`, tone: 'info' })}
        onText={() => notify({ message: 'XML pegado recibido (la validación llega en la siguiente fase)', tone: 'info' })}
      />
      <EmptyState
        icon="xml"
        title="Aquí aparecerán los errores y advertencias del XML"
        description="Lo que rechazaría el PAC (por ejemplo CP155) y lo que conviene revisar."
      />
    </Card>
  );
}
