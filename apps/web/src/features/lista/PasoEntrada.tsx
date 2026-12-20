import { motion } from 'motion/react';
import { useState, type ClipboardEvent, type FormEvent } from 'react';
import { mensajeExcel } from '../../app/sheetjs.ts';
import { Badge, Button, Callout, Card, Dropzone, Spinner, TextArea, aparecer, escalonar, useToast } from '../../ui/index.ts';
import { descargarConXlsx, leerArchivo } from './archivo.ts';
import { crearEjemplo, hojaEjemplo, NOMBRE_EJEMPLO } from './ejemplo.ts';
import { BotonConfirmaciones, usePanelConfirmaciones } from '../confirmaciones/index.ts';
import { EncabezadoPaso } from './EncabezadoPaso.tsx';
import { ESTADOS, ORDEN_ESTADOS } from './estados.ts';
import { pedirFoco } from './foco.ts';
import type { EstadoSesion } from './sesion.ts';
import { sesionLista } from './useSesionLista.ts';

const ACEPTA = '.xlsx,.xls,.csv,.txt,.tsv';

/** Paso 1: subir, arrastrar o pegar la lista (o usar el ejemplo). */
export function PasoEntrada({ estado }: { estado: EstadoSesion }) {
  const { notify } = useToast();
  const [descargando, setDescargando] = useState(false);
  const leyendo = estado.fase === 'leyendo';
  // Con "Mis confirmaciones" abierto, lo que se pegue es para importar, no para esta lista.
  const panelAbierto = usePanelConfirmaciones();

  async function recibirArchivos(archivos: File[]) {
    const archivo = archivos[0];
    if (!archivo) return;
    sesionLista.leyendo(archivo.name);
    try {
      const hojas = await leerArchivo(archivo);
      pedirFoco();
      sesionLista.cargarHojas(hojas, { tipo: 'archivo', nombre: archivo.name });
    } catch (e) {
      // Sin red, el problema no es el archivo: decirlo así.
      sesionLista.errorLectura(mensajeExcel(e, `No pudimos leer «${archivo.name}». Ábrelo en Excel, guárdalo como .xlsx o .csv e inténtalo de nuevo.`));
    }
  }

  function cargarTexto(texto: string) {
    pedirFoco();
    sesionLista.cargarTexto(texto);
  }

  // Pegar varias celdas en el área las lee de inmediato; lo escrito a mano espera a "Continuar".
  function alPegar(e: ClipboardEvent<HTMLTextAreaElement>) {
    const texto = e.clipboardData.getData('text/plain');
    if (/[\t\n]/.test(texto.trim())) {
      e.preventDefault();
      cargarTexto(texto);
    }
  }

  function continuar(e: FormEvent) {
    e.preventDefault();
    if (estado.texto.trim()) cargarTexto(estado.texto);
  }

  async function descargarEjemplo() {
    setDescargando(true);
    try {
      await descargarConXlsx(NOMBRE_EJEMPLO, crearEjemplo);
      notify({ message: `Descargaste ${NOMBRE_EJEMPLO}`, tone: 'ok' });
    } catch (e) {
      notify({ message: mensajeExcel(e, 'No se pudo generar el ejemplo. Inténtalo de nuevo.'), tone: 'error' });
    } finally {
      setDescargando(false);
    }
  }

  function probarEjemplo() {
    pedirFoco();
    sesionLista.cargarHojas([hojaEjemplo()], { tipo: 'ejemplo', nombre: 'Lista de ejemplo' });
  }

  return (
    <div className="space-y-6">
      <Card as="section" aria-labelledby="lista-entrada">
        <EncabezadoPaso
          id="lista-entrada"
          titulo="Validar lista de artículos"
          descripcion="Revisa cientos o miles de artículos a la vez: te decimos cuáles tienen la clave mal y cuál conviene usar. Todo se procesa en tu navegador; tu archivo no se sube a ningún lado."
          acciones={<BotonConfirmaciones />}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <Dropzone
            accept={ACEPTA}
            title="Arrastra tu Excel o CSV aquí, o haz clic para elegirlo"
            hint="Formatos: .xlsx, .xls, .csv · también puedes pegar celdas con Ctrl+V"
            onFiles={(f) => void recibirArchivos(f)}
            onText={cargarTexto}
            pasteScope={panelAbierto ? 'self' : 'document'}
            disabled={leyendo}
          />
          <form onSubmit={continuar} className="flex flex-col gap-3">
            <TextArea
              label="O pega aquí las celdas copiadas de Excel"
              rows={5}
              value={estado.texto}
              onChange={(e) => sesionLista.fijarTexto(e.target.value)}
              onPaste={alPegar}
              placeholder={'Descripción\tClave actual\nAMORTIGUADOR DELANTERO\t25172003\nFILTRO DE ACEITE\t40161504'}
              hint="Basta con la descripción; la clave actual es opcional. Con o sin encabezados."
              spellCheck={false}
              disabled={leyendo}
            />
            <div>
              <Button type="submit" disabled={!estado.texto.trim() || leyendo} icon="derecha">
                Continuar
              </Button>
            </div>
          </form>
        </div>

        {leyendo ? (
          <p role="status" className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
            <Spinner /> Leyendo «{estado.origen?.nombre}»…
          </p>
        ) : null}
        {estado.error ? (
          <Callout tone="error" title="No pudimos usar esa lista" className="mt-4">
            {estado.error}
          </Callout>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <p className="text-sm text-ink-muted">¿No sabes qué formato usar? Descarga el ejemplo o pruébalo aquí mismo.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon="descargar" loading={descargando} onClick={() => void descargarEjemplo()}>
              Descargar ejemplo
            </Button>
            <Button variant="secondary" icon="lista" onClick={probarEjemplo} disabled={leyendo}>
              Probar con el ejemplo
            </Button>
          </div>
        </div>
      </Card>

      <Card as="section" aria-labelledby="lista-que-obtienes">
        <h2 id="lista-que-obtienes" className="text-base font-semibold tracking-tight text-ink">
          Qué vas a obtener
        </h2>
        <p className="mt-0.5 text-sm text-ink-muted">
          Cada artículo sale con un semáforo, las 3 claves más parecidas del catálogo del SAT y lo que conviene hacer. Al final descargas el Excel con la
          clave corregida.
        </p>
        <motion.ul variants={escalonar} initial="oculto" animate="visible" className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORDEN_ESTADOS.map((e) => (
            <motion.li key={e} variants={aparecer} className="flex min-w-0 flex-col items-start gap-1">
              <Badge tone={ESTADOS[e].tono}>{ESTADOS[e].etiqueta}</Badge>
              <span className="text-sm text-ink-muted">{ESTADOS[e].ayuda}</span>
            </motion.li>
          ))}
        </motion.ul>
      </Card>
    </div>
  );
}
