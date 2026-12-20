/**
 * Pestaña "Validar XML": revisa uno o varios CFDI con complemento Carta Porte 3.1
 * (mercancías y autotransporte) antes de timbrar. Todo ocurre en el navegador.
 * Reglas en `@ccp/engine` (packages/engine/src/xml); aquí solo la interfaz.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { mensajeExcel } from '../../app/sheetjs.ts';
import { Button, Card, CardHeader, CopyButton, EmptyState, escalonar, useToast } from '../../ui/index.ts';
import { EJEMPLOS, cargarEjemplo } from './ejemplos.ts';
import { EntradaXml } from './EntradaXml.tsx';
import { descargarExcel } from './excel.ts';
import { useValidacionXml, type ArchivoXml } from './estado.ts';
import { textoReporte, type ReporteArchivo } from './reporte.ts';
import { ReporteDocumento } from './ReporteDocumento.tsx';

let pegados = 0;

export function XmlTab() {
  const v = useValidacionXml();
  const { notify } = useToast();
  const [exportando, setExportando] = useState(false);

  const listos: ReporteArchivo[] = v.archivos
    .filter((a): a is Extract<ArchivoXml, { estado: 'listo' }> => a.estado === 'listo')
    .map((a) => ({ nombre: a.nombre, validacion: a.validacion, descripciones: v.descripciones ?? undefined }));
  const conErrores = listos.filter((a) => a.validacion.resumen.estado === 'error').length;
  const validando = v.archivos.some((a) => a.estado === 'validando');

  const avisarRepetidos = (n: number) => {
    if (n) notify({ message: n === 1 ? 'Ese XML ya estaba en la lista.' : `${n} XML ya estaban en la lista.`, tone: 'info' });
  };

  const pegar = (texto: string) => {
    pegados++;
    avisarRepetidos(v.agregarTextos([{ nombre: pegados === 1 ? 'XML pegado' : `XML pegado ${pegados}`, texto }]));
  };

  const ejemplo = async (archivo: string) => {
    try {
      avisarRepetidos(v.agregarTextos([{ nombre: `Ejemplo · ${archivo}`, texto: await cargarEjemplo(archivo) }]));
    } catch {
      notify({ message: 'No se pudo cargar el ejemplo.', tone: 'error' });
    }
  };

  const excel = async () => {
    setExportando(true);
    try {
      await descargarExcel(listos);
      notify({ message: 'Excel descargado', tone: 'ok' });
    } catch (e) {
      notify({ message: mensajeExcel(e, 'No se pudo generar el Excel.'), tone: 'error' });
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card as="section">
        <CardHeader
          title="Validar XML de Carta Porte"
          description="Revisa el XML antes de timbrar: claves de producto, material peligroso, pesos, vehículo, remolques y seguros. Te decimos qué está mal, dónde y cómo corregirlo."
        />
        <EntradaXml compacta={v.archivos.length > 0} onArchivos={(f) => void v.agregarArchivos(f).then(avisarRepetidos)} onTexto={pegar} />
      </Card>

      <p className="sr-only" role="status" aria-live="polite">
        {v.anuncio}
      </p>

      {v.archivos.length === 0 ? (
        <Card padding="none">
          <EmptyState
            icon="xml"
            title="Aquí aparecerá el reporte de cada XML"
            description="Los errores por los que el PAC rechazaría el timbrado (como CP155 o CP184), las advertencias que conviene revisar y cómo corregir cada uno."
            action={
              <div className="flex flex-col items-center gap-2">
                <p className="text-sm text-ink-muted">¿No tienes un XML a la mano? Prueba con un ejemplo:</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {EJEMPLOS.map((e) => (
                    <Button key={e.archivo} variant="secondary" size="sm" onClick={() => void ejemplo(e.archivo)}>
                      {e.etiqueta}
                    </Button>
                  ))}
                </div>
              </div>
            }
          />
        </Card>
      ) : (
        <section aria-labelledby="xml-resultados" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="xml-resultados" className="text-base font-semibold tracking-tight text-ink sm:text-lg">
                Resultados
              </h2>
              <p className="text-sm text-ink-muted">
                {v.archivos.length === 1 ? '1 archivo' : `${v.archivos.length} archivos`}
                {listos.length ? ` · ${conErrores === 0 ? 'ninguno con errores' : conErrores === 1 ? '1 con errores' : `${conErrores} con errores`}` : ''}
                {validando ? ' · validando…' : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {listos.length ? (
                <>
                  <CopyButton
                    text={textoReporte(listos)}
                    label={listos.length === 1 ? 'Copiar reporte' : 'Copiar todos'}
                    toastMessage="Reporte copiado"
                    size="md"
                  />
                  <Button icon="descargar" loading={exportando} onClick={() => void excel()}>
                    Descargar Excel
                  </Button>
                </>
              ) : null}
              <Button variant="ghost" icon="cerrar" onClick={v.limpiar}>
                Quitar todo
              </Button>
            </div>
          </div>
          <motion.ul variants={escalonar} initial="oculto" animate="visible" className="space-y-4">
            <AnimatePresence initial={false}>
              {v.archivos.map((a) => (
                <ReporteDocumento
                  key={a.id}
                  archivo={a}
                  descripciones={v.descripciones}
                  varios={v.archivos.length > 1}
                  catalogoListo={v.catalogoListo}
                  onQuitar={() => v.quitar(a.id)}
                />
              ))}
            </AnimatePresence>
          </motion.ul>
        </section>
      )}
    </div>
  );
}
