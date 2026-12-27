import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { Button, Dropzone, TextArea, transicionSuave } from '../../ui/index.ts';

export interface EntradaXmlProps {
  onArchivos(files: File[]): void;
  /** Texto de un XML pegado (cuadro de texto o Ctrl+V en la página). */
  onTexto(texto: string): void;
  /** Ya hay resultados: la zona se muestra en su versión baja. */
  compacta: boolean;
}

/** Zona para subir, arrastrar o pegar uno o varios XML. */
export function EntradaXml({ onArchivos, onTexto, compacta }: EntradaXmlProps) {
  const [pegando, setPegando] = useState(false);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) {
      setError('Pega aquí el contenido del XML (empieza con <?xml o <cfdi:Comprobante).');
      return;
    }
    onTexto(texto);
    setTexto('');
    setError(null);
    setPegando(false);
  };

  return (
    <div className="space-y-3">
      <Dropzone
        accept=".xml"
        multiple
        pasteScope="document"
        compact={compacta}
        title={compacta ? 'Agregar más XML: arrastra o haz clic' : 'Arrastra tus XML aquí o haz clic para elegirlos'}
        hint="Puedes subir varios a la vez o pegar el XML con Ctrl+V. Tu XML no sale de tu computadora."
        onFiles={onArchivos}
        onText={onTexto}
      />
      <div>
        {/* Bajo 360 px el texto no cabe en una línea y ensanchaba la página. */}
        <Button
          variant="ghost"
          size="sm"
          icon="copiar"
          aria-expanded={pegando}
          aria-controls="xml-pegar"
          onClick={() => setPegando((v) => !v)}
          className="max-[359px]:py-1.5 max-[359px]:text-left max-[359px]:whitespace-normal"
        >
          {pegando ? 'Cerrar el cuadro de texto' : '¿Tienes el XML como texto? Pégalo aquí'}
        </Button>
        <div id="xml-pegar">
          <AnimatePresence initial={false}>
            {pegando ? (
              <motion.form
                key="pegar"
                onSubmit={enviar}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={transicionSuave}
                className="overflow-hidden"
              >
                <div className="space-y-3 px-0.5 pt-2 pb-1">
                  <TextArea
                    label="Contenido del XML"
                    mono
                    rows={8}
                    spellCheck={false}
                    autoFocus
                    placeholder={'<?xml version="1.0" encoding="UTF-8"?>\n<cfdi:Comprobante …>'}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    error={error ?? undefined}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" variant="primary" icon="check">
                      Validar este XML
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setTexto('');
                        setError(null);
                      }}
                    >
                      Borrar
                    </Button>
                  </div>
                </div>
              </motion.form>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
