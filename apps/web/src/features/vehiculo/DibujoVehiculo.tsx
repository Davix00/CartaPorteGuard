import { cn } from '../../ui/index.ts';
import { contar, geometria, type Unidad } from './geometria.ts';

export type Carroceria = 'caja' | 'redilas';

const PISO = 92;
const RADIO = 10;
const FONDO_CAJA = 74;

export interface DibujoVehiculoProps {
  clave: string;
  carroceria?: Carroceria;
  /** Un C2 se dibuja con cabina de camioneta, no de camión. */
  camioneta?: boolean;
  /** Agrega la vista de arriba, donde se cuentan las llantas, y la parte de la clave de cada unidad. */
  detalle?: boolean;
  className?: string;
}

/** Vehículo visto de lado (y de arriba con `detalle`), dibujado desde su clave. Mira a la izquierda: se lee en el orden de la clave. */
export function DibujoVehiculo({ clave, carroceria = 'caja', camioneta = false, detalle = false, className }: DibujoVehiculoProps) {
  const g = geometria(clave, camioneta);
  if (!g) return null;
  const { ejes, llantas } = contar(g);
  // Con una sola unidad no hay partes de la clave que rotular.
  const arriba = g.unidades.length > 1 ? 0 : 12;
  return (
    <svg
      viewBox={detalle ? `0 ${arriba} ${g.ancho} ${156 - arriba}` : `0 10 ${g.ancho} 84`}
      {...(detalle ? { role: 'img', 'aria-label': `Dibujo de ${clave} de lado y desde arriba: ${ejes} ejes y ${llantas} llantas` } : { 'aria-hidden': true })}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={cn('block', className)}
      style={detalle ? { maxWidth: g.ancho * 2 } : undefined}
    >
      <line x1="0" x2={g.ancho} y1={PISO + 1} y2={PISO + 1} className="stroke-line-strong" strokeWidth="1" />
      {g.unidades.map((u, i) => (
        <g key={i}>
          {detalle && g.unidades.length > 1 ? (
            <text x={u.x + u.ancho / 2 - (u.tipo === 'tracto' ? 24 : 0)} y="10" textAnchor="middle" className="fill-ink-muted font-mono text-[11px] font-semibold">
              {u.etiqueta}
            </text>
          ) : null}
          {i > 0 && u.tipo !== 'semirremolque' ? <line x1={u.x - 16} x2={u.x} y1="78" y2="78" className="stroke-ink" strokeWidth="3" /> : null}
          {i > 1 && u.tipo === 'semirremolque' ? <line x1={u.x - 16} x2={u.x + 6} y1="78" y2="78" className="stroke-ink" strokeWidth="3" /> : null}
          <DeLado unidad={u} carroceria={carroceria} />
        </g>
      ))}
      {g.unidades.flatMap((u) =>
        u.ejes.map((e) => (
          <g key={e.x}>
            <circle cx={e.x} cy={PISO - RADIO} r={RADIO} className="fill-ink stroke-surface" strokeWidth="1.5" />
            <circle cx={e.x} cy={PISO - RADIO} r="3.5" className="fill-surface" />
          </g>
        )),
      )}
      {detalle ? g.unidades.map((u, i) => <DeArriba key={i} unidad={u} />) : null}
    </svg>
  );
}

function DeLado({ unidad: u, carroceria }: { unidad: Unidad; carroceria: Carroceria }) {
  switch (u.tipo) {
    case 'camioneta':
      return (
        <>
          <rect x={u.x + 4} y="74" width={u.ancho - 4} height="5" className="fill-ink" />
          <path d="M8 78V63q0-4 4-5l18-3 11-15q2-3 6-3h23v41Z" className="fill-brand stroke-ink" strokeWidth="1.5" />
          <path d="M37 55 46 43h16v12Z" className="fill-surface stroke-ink" strokeWidth="1.5" />
          <Caja x={74} ancho={u.x + u.ancho - 74} arriba={26} carroceria={carroceria} />
        </>
      );
    case 'camion':
      return (
        <>
          <rect x={u.x + 4} y="74" width={u.ancho - 4} height="5" className="fill-ink" />
          <path d="M8 78V54l6-24q1-4 5-4h31v52Z" className="fill-brand stroke-ink" strokeWidth="1.5" />
          <path d="m14 52 5-18h15v18Z" className="fill-surface stroke-ink" strokeWidth="1.5" />
          <Caja x={56} ancho={u.x + u.ancho - 56} arriba={18} carroceria={carroceria} />
        </>
      );
    case 'tracto':
      return (
        <>
          <rect x={u.x + 4} y="75" width={u.ancho - 4} height="5" className="fill-ink" />
          <path d="M8 79V60q0-4 4-5l20-3 6-24q1-4 5-4h33v55Z" className="fill-brand stroke-ink" strokeWidth="1.5" />
          <path d="m39 50 4-17h13v17Z" className="fill-surface stroke-ink" strokeWidth="1.5" />
        </>
      );
    case 'semirremolque':
    case 'remolque':
      return (
        <>
          <rect x={u.x + (u.tipo === 'remolque' ? 0 : u.ancho * 0.45)} y="73" width={u.ancho * (u.tipo === 'remolque' ? 1 : 0.55)} height="6" className="fill-ink" />
          <Caja x={u.x} ancho={u.ancho} arriba={18} carroceria={carroceria} />
        </>
      );
  }
}

function Caja({ x, ancho, arriba, carroceria }: { x: number; ancho: number; arriba: number; carroceria: Carroceria }) {
  if (carroceria === 'redilas') {
    const alto = FONDO_CAJA - arriba - 8;
    const postes = Math.max(3, Math.round(ancho / 22));
    return (
      <g className="stroke-ink" strokeWidth="2" fill="none">
        <rect x={x} y={FONDO_CAJA - 6} width={ancho} height="6" className="fill-track" strokeWidth="1.5" />
        {[0, 1, 2].map((i) => (
          <line key={i} x1={x} x2={x + ancho} y1={arriba + 10 + (i * alto) / 3} y2={arriba + 10 + (i * alto) / 3} />
        ))}
        {Array.from({ length: postes + 1 }, (_, i) => (
          <line key={i} x1={x + 1 + (i * (ancho - 2)) / postes} x2={x + 1 + (i * (ancho - 2)) / postes} y1={arriba + 8} y2={FONDO_CAJA} />
        ))}
      </g>
    );
  }
  const paneles = Math.max(2, Math.round(ancho / 36));
  return (
    <>
      <rect x={x} y={arriba} width={ancho} height={FONDO_CAJA - arriba} rx="2.5" className="fill-surface-2 stroke-ink" strokeWidth="1.5" />
      {Array.from({ length: paneles - 1 }, (_, i) => {
        const px = x + ((i + 1) * ancho) / paneles;
        return <line key={i} x1={px} x2={px} y1={arriba + 5} y2={FONDO_CAJA - 5} className="stroke-line-strong" strokeWidth="1" />;
      })}
    </>
  );
}

/** Desde arriba: una llanta por lado (sencilla) o dos (doble). */
function DeArriba({ unidad: u }: { unidad: Unidad }) {
  return (
    <g>
      <rect x={u.x} y="123" width={u.ancho} height="12" rx="3" className="fill-track" />
      {u.ejes.map((e) => (
        <g key={e.x} className="fill-ink">
          <rect x={e.x - 1.5} y="110" width="3" height="38" />
          {(e.llantas === 4 ? [105, 113, 139, 147] : [105, 147]).map((y) => (
            <rect key={y} x={e.x - 8} y={y} width="16" height="6.5" rx="2" />
          ))}
        </g>
      ))}
    </g>
  );
}
