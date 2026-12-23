import { cn } from '../../ui/index.ts';
import { contar, geometria, type Unidad } from './geometria.ts';
import type { Forma } from './reglas/modelos.ts';
import type { Carroceria } from './reglas/remolques.ts';

const PISO = 92;
const RADIO = 10;
const FONDO_CAJA = 74;

export interface DibujoVehiculoProps {
  clave: string;
  /** Carrocería de cada unidad que lleva carga, de adelante hacia atrás. */
  cajas?: readonly Carroceria[];
  /** Silueta de una camioneta. */
  forma?: Forma;
  /** Una camioneta (VL) que jala un remolque. */
  aparte?: boolean;
  /** Un C2 se dibuja con cabina de camioneta, no de camión. */
  camioneta?: boolean;
  /** Agrega la vista de arriba, donde se cuentan las llantas, y la parte de la clave de cada unidad. */
  detalle?: boolean;
  className?: string;
}

/** Vehículo visto de lado (y de arriba con `detalle`), dibujado desde su clave. Mira a la izquierda: se lee en el orden de la clave. */
export function DibujoVehiculo({ clave, cajas = [], forma = 'chasis', aparte = false, camioneta = false, detalle = false, className }: DibujoVehiculoProps) {
  const g = geometria(clave, camioneta, aparte);
  if (/^G|^OTROSG$/.test(clave)) return <Grua plataforma={clave.startsWith('GPLAT')} clave={clave} detalle={detalle} className={className} />;
  if (!g) return null;
  const { ejes, llantas } = contar(g);
  // El tractocamión no lleva carga: su primera caja es la del semirremolque.
  const caja = (i: number) => cajas[g.unidades[0]?.tipo === 'tracto' ? i - 1 : i] ?? cajas.at(-1) ?? 'caja';
  // Con una sola unidad no hay partes de la clave que rotular.
  const arriba = g.unidades.length > 1 ? 0 : 12;
  return (
    <svg
      viewBox={detalle ? `0 ${arriba} ${g.ancho} ${156 - arriba}` : `0 10 ${g.ancho} 84`}
      {...(detalle ? { role: 'img', 'aria-label': `Dibujo de ${clave} de lado y desde arriba: ${ejes} ejes y ${llantas} llantas${aparte ? ', más un remolque' : ''}` } : { 'aria-hidden': true })}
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
          <DeLado unidad={u} carroceria={caja(i)} forma={forma} />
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

/** Una grúa de pluma o de plataforma. Es ilustrativa: su clave no dice ejes ni llantas. */
function Grua({ clave, plataforma, detalle, className }: { clave: string; plataforma: boolean; detalle: boolean; className: string | undefined }) {
  return (
    <svg
      viewBox="0 10 176 84"
      {...(detalle ? { role: 'img', 'aria-label': `Dibujo ilustrativo de una grúa (${clave})` } : { 'aria-hidden': true })}
      strokeLinejoin="round"
      strokeLinecap="round"
      className={cn('block', className)}
      style={detalle ? { maxWidth: 352 } : undefined}
    >
      <line x1="0" x2="176" y1={PISO + 1} y2={PISO + 1} className="stroke-line-strong" strokeWidth="1" />
      <rect x="10" y="74" width="150" height="5" className="fill-ink" />
      <path d="M8 78V54l6-24q1-4 5-4h31v52Z" className="fill-brand stroke-ink" strokeWidth="1.5" />
      <path d="m14 52 5-18h15v18Z" className="fill-surface stroke-ink" strokeWidth="1.5" />
      <rect x="28" y="20" width="12" height="6" rx="2" className="fill-ink" />
      {plataforma ? (
        <>
          <rect x="56" y="66" width="114" height="7" className="fill-track stroke-ink" strokeWidth="1.5" />
          <path d="M58 66V46" className="stroke-ink" strokeWidth="3" />
          <path d="M74 60v-8q0-3 3-3l15-2 10-9q2-2 5-2h19q3 0 5 2l9 9 11 2q3 1 3 3v8Z" className="fill-surface-2 stroke-ink" strokeWidth="1.5" />
          <circle cx="88" cy="60" r="6" className="fill-ink" />
          <circle cx="138" cy="60" r="6" className="fill-ink" />
        </>
      ) : (
        <>
          <path d="M56 74V54h46l10 20Z" className="fill-surface-2 stroke-ink" strokeWidth="1.5" />
          <path d="m76 54 76-30M100 54l24-19" className="stroke-ink" strokeWidth="4" fill="none" />
          <path d="M152 24v26m0 0q8 0 6 7-4 5-9 1" className="stroke-ink" strokeWidth="2" fill="none" />
        </>
      )}
      {[28, 128].map((x) => (
        <g key={x}>
          <circle cx={x} cy={PISO - RADIO} r={RADIO} className="fill-ink stroke-surface" strokeWidth="1.5" />
          <circle cx={x} cy={PISO - RADIO} r="3.5" className="fill-surface" />
        </g>
      ))}
    </svg>
  );
}

function DeLado({ unidad: u, carroceria, forma }: { unidad: Unidad; carroceria: Carroceria; forma: Forma }) {
  switch (u.tipo) {
    case 'camioneta':
      if (forma !== 'chasis') return <Camioneta forma={forma} />;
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

/** Vehículos de una sola pieza; las ruedas van en los mismos ejes que el chasis con caja. */
function Camioneta({ forma }: { forma: Exclude<Forma, 'chasis'> }) {
  const cuerpo = {
    van: 'M8 80V62q0-4 4-5l16-4 15-23q2-3 6-3h94q5 0 5 5v48Z',
    pickup: 'M8 80V63q0-4 4-5l22-3 13-15q2-3 6-3h25q4 0 4 4v14h66v25Z',
    auto: 'M8 80V67q0-4 4-5l26-4 18-15q3-2 7-2h38q4 0 7 3l15 14 21 3q4 1 4 5v14Z',
  }[forma];
  const ventana = { van: 'm37 53 11-17h20v17Z', pickup: 'm43 55 9-12h24v12Z', auto: 'm50 57 12-10h36l11 10Z' }[forma];
  return (
    <>
      <path d={cuerpo} className="fill-brand stroke-ink" strokeWidth="1.5" />
      <path d={ventana} className="fill-surface stroke-ink" strokeWidth="1.5" />
    </>
  );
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
  if (carroceria === 'plataforma' || carroceria === 'contenedor') {
    return (
      <>
        <rect x={x} y={FONDO_CAJA - 6} width={ancho} height="6" className="fill-track stroke-ink" strokeWidth="1.5" />
        {carroceria === 'contenedor' ? (
          <g className="stroke-ink" strokeWidth="1.5">
            <rect x={x + 4} y={arriba + 8} width={ancho - 8} height={FONDO_CAJA - arriba - 14} className="fill-surface-2" />
            {Array.from({ length: Math.round(ancho / 9) - 1 }, (_, i) => (
              <line key={i} x1={x + 11 + i * 9} x2={x + 11 + i * 9} y1={arriba + 13} y2={FONDO_CAJA - 11} className="stroke-line-strong" strokeWidth="1" />
            ))}
          </g>
        ) : (
          <line x1={x + 2} x2={x + 2} y1={arriba + 22} y2={FONDO_CAJA - 6} className="stroke-ink" strokeWidth="3" />
        )}
      </>
    );
  }
  if (carroceria === 'tanque') {
    return (
      <>
        <rect x={x} y={FONDO_CAJA - 5} width={ancho} height="5" className="fill-ink" />
        <rect x={x + 1} y={arriba + 12} width={ancho - 2} height={FONDO_CAJA - arriba - 17} rx="18" className="fill-surface-2 stroke-ink" strokeWidth="1.5" />
        <rect x={x + ancho / 2 - 9} y={arriba + 7} width="18" height="5" className="fill-ink" />
      </>
    );
  }
  if (carroceria === 'tolva') {
    return <path d={`M${x} ${arriba + 10}h${ancho}l-${ancho * 0.12} ${FONDO_CAJA - arriba - 10}H${x + ancho * 0.12}Z`} className="fill-surface-2 stroke-ink" strokeWidth="1.5" />;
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
