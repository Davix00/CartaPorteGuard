import { useEffect, useId, useRef, useState, type ClipboardEvent as ReactClipboardEvent, type DragEvent, type KeyboardEvent } from 'react';
import { cn } from './cn.ts';
import { Icon } from './Icon.tsx';

export interface DropzoneProps {
  /** Extensiones aceptadas, como en `<input accept>`: ".xlsx,.xls,.csv". */
  accept: string;
  /** Archivos aceptados (arrastrados, elegidos o pegados). */
  onFiles(files: File[]): void;
  /** Texto pegado cuando el portapapeles no trae archivos (p. ej. celdas copiadas de Excel o un XML). */
  onText?(text: string): void;
  multiple?: boolean;
  /** Título visible. */
  title?: string;
  /** Línea de ayuda bajo el título. */
  hint?: string;
  disabled?: boolean;
  /**
   * Dónde se escucha Ctrl+V: `self` (cuando la zona tiene el foco) o `document`
   * (en toda la página, salvo dentro de campos de texto).
   */
  pasteScope?: 'self' | 'document';
  /** Versión baja (una línea) para cuando ya hay un archivo cargado. */
  compact?: boolean;
  className?: string;
}

function extensiones(accept: string): string[] {
  return accept
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter((x) => x.startsWith('.'));
}

function aceptado(file: File, exts: string[]): boolean {
  if (!exts.length) return true;
  const nombre = file.name.toLowerCase();
  return exts.some((e) => nombre.endsWith(e));
}

function esCampoDeTexto(el: EventTarget | null): boolean {
  return el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

/** Zona para arrastrar, elegir o pegar archivos. Accesible con teclado (Enter/Espacio abre el selector). */
export function Dropzone({
  accept,
  onFiles,
  onText,
  multiple = false,
  title = 'Arrastra un archivo aquí o haz clic para elegirlo',
  hint,
  disabled = false,
  pasteScope = 'self',
  compact = false,
  className,
}: DropzoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const [encima, setEncima] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idAyuda = useId();
  const idError = useId();
  const exts = extensiones(accept);

  const recibir = (lista: FileList | File[] | null | undefined) => {
    const files = [...(lista ?? [])];
    if (!files.length || disabled) return;
    const buenos = files.filter((f) => aceptado(f, exts)).slice(0, multiple ? undefined : 1);
    if (!buenos.length) {
      setError(`Ese tipo de archivo no se puede leer aquí. Usa: ${exts.join(', ')}`);
      return;
    }
    setError(null);
    onFiles(buenos);
  };

  const pegar = (datos: DataTransfer | null) => {
    if (!datos || disabled) return false;
    if (datos.files.length) {
      recibir(datos.files);
      return true;
    }
    const texto = datos.getData('text/plain');
    if (texto && onText) {
      setError(null);
      onText(texto);
      return true;
    }
    return false;
  };

  // Pegado en toda la página (fuera de campos de texto).
  const pegarRef = useRef(pegar);
  useEffect(() => {
    pegarRef.current = pegar;
  });
  useEffect(() => {
    if (pasteScope !== 'document') return;
    const alPegar = (e: ClipboardEvent) => {
      if (esCampoDeTexto(e.target)) return;
      if (pegarRef.current(e.clipboardData)) e.preventDefault();
    };
    document.addEventListener('paste', alPegar);
    return () => document.removeEventListener('paste', alPegar);
  }, [pasteScope]);

  const alPegarAqui = (e: ReactClipboardEvent<HTMLDivElement>) => {
    if (pasteScope === 'document') return; // ya lo atiende el listener de documento
    if (pegar(e.clipboardData)) e.preventDefault();
  };

  const alArrastrar = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled) setEncima(true);
  };

  const alSoltar = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setEncima(false);
    recibir(e.dataTransfer.files);
  };

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.current?.click();
    }
  };

  const ayuda = hint ?? `Formatos: ${exts.join(', ')}${onText ? ' · también puedes pegar (Ctrl+V)' : ''}`;

  return (
    <div className={className}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-describedby={cn(idAyuda, error && idError) || undefined}
        onClick={() => !disabled && input.current?.click()}
        onKeyDown={alTeclear}
        onPaste={alPegarAqui}
        onDragOver={alArrastrar}
        onDragEnter={alArrastrar}
        onDragLeave={() => setEncima(false)}
        onDrop={alSoltar}
        className={cn(
          'group flex cursor-pointer items-center rounded-card border-2 border-dashed text-center transition-colors duration-150',
          compact ? 'gap-3 px-4 py-3 text-left' : 'flex-col justify-center gap-3 px-6 py-8 sm:py-10',
          encima ? 'border-primary bg-primary-soft' : 'border-line-strong/50 bg-surface hover:border-primary/60 hover:bg-overlay',
          error && !encima && 'border-error/60',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <span
          className={cn(
            'grid shrink-0 place-items-center rounded-full bg-primary-soft text-primary transition-transform duration-200',
            compact ? 'size-9' : 'size-12',
            encima && 'scale-110',
          )}
        >
          <Icon name="subir" size={compact ? 18 : 22} />
        </span>
        <span className="min-w-0">
          <span className="block font-medium text-ink">{encima ? 'Suelta el archivo para leerlo' : title}</span>
          <span id={idAyuda} className="mt-0.5 block text-sm text-ink-muted">
            {ayuda}
          </span>
        </span>
        <input
          ref={input}
          type="file"
          accept={accept}
          multiple={multiple}
          hidden
          tabIndex={-1}
          onChange={(e) => {
            recibir(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
      {error ? (
        <p id={idError} role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-error">
          <Icon name="error" size={16} />
          {error}
        </p>
      ) : null}
    </div>
  );
}
