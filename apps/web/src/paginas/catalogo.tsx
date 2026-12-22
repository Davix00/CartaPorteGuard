/** Catálogo del SAT para las páginas (solo en el build) y textos con claves entre llaves. */
import { mpInfo, type FilaCatalogo } from '@ccp/engine';
import type { ReactNode } from 'react';
import { Badge, Table, type Column } from '../ui/index.ts';

export interface ClaveCatalogo {
  clave: string;
  descripcion: string;
  similares: string;
  mp: string;
}

export class Catalogo {
  readonly filas: readonly ClaveCatalogo[];
  readonly #porClave: Map<string, ClaveCatalogo>;

  constructor(filas: readonly FilaCatalogo[]) {
    this.filas = filas.map(([clave, descripcion, similares, mp]) => ({ clave, descripcion: descripcion.replace(/\s+/g, ' ').trim(), similares, mp }));
    this.#porClave = new Map(this.filas.map((f) => [f.clave, f]));
  }

  /** Una clave que no está en el catálogo es un error de contenido: detiene el build. */
  leer(clave: string): ClaveCatalogo {
    const f = this.#porClave.get(clave);
    if (!f) throw new Error(`La clave ${clave} no está en c_ClaveProdServCP (catalogo.json)`);
    return f;
  }
}

/** `{clave}` → clave y descripción · `{=clave}` → solo la clave · `{mp:clave}` → su valor de material peligroso. */
export function conClaves(texto: string, cat: Catalogo): ReactNode[] {
  return texto.split(/(\{(?:=|mp:)?\d{8}\})/).map((parte, i) => {
    const m = /^\{(=|mp:)?(\d{8})\}$/.exec(parte);
    if (!m) return parte;
    const f = cat.leer(m[2]!);
    if (m[1] === 'mp:') return <Valor key={i}>{f.mp}</Valor>;
    return (
      <span key={i}>
        <Clave>{f.clave}</Clave>
        {m[1] ? null : ` (${f.descripcion})`}
      </span>
    );
  });
}

export function Clave({ children }: { children: string }) {
  return <code className="font-mono font-semibold whitespace-nowrap text-ink">{children}</code>;
}

/** Valor de la columna «Material peligroso» u otro dato literal del XML. */
export function Valor({ children }: { children: string }) {
  return <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.9em] text-ink">{children}</code>;
}

/** Palabras similares recortadas en una coma, para que la tabla no crezca de más. */
export function recortarSimilares(s: string, max = 80): string {
  const limpio = s.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.lastIndexOf(',', max);
  return `${corte > 0 ? limpio.slice(0, corte) : limpio.slice(0, max)}…`;
}

const COLUMNAS: Column<ClaveCatalogo>[] = [
  { id: 'clave', header: 'Clave', cell: (f) => <Clave>{f.clave}</Clave>, className: 'md:w-28' },
  { id: 'descripcion', header: 'Descripción en el catálogo', mobileLabel: 'Descripción', cell: (f) => f.descripcion },
  { id: 'similares', header: 'Palabras similares', cell: (f) => recortarSimilares(f.similares) || null, className: 'text-ink-muted md:w-64' },
  {
    id: 'mp',
    header: 'Material peligroso',
    cell: (f) => {
      const info = mpInfo(f.mp);
      return <Badge tone={info.tono}>{`${f.mp} · ${info.etiqueta}`}</Badge>;
    },
    className: 'md:w-48',
  },
];

export function TablaClaves({ claves, titulo, cat }: { claves: readonly string[]; titulo: string; cat: Catalogo }) {
  return <Table columns={COLUMNAS} rows={claves.map((c) => cat.leer(c))} rowKey={(f) => f.clave} caption={titulo} />;
}
