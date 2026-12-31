/**
 * Reglas de «Lista completa» (port de `check()` del original) con un semáforo
 * por fila y observaciones en lenguaje simple.
 *
 * La clave actual se juzga con `juzgarClave` del motor, la misma regla de «Validar
 * XML»: las dos pantallas dicen lo mismo de la misma clave. «Clave incorrecta» es
 * «Posible clave equivocada» del XML; una general de la que hay otra más
 * específica es correcta y se avisa; una que vale lo mismo que la sugerida,
 * también. Lo que aquí se agrega es qué tan seguro está el motor: «Clave dudosa»
 * si la sugerida tiene < 60 %, o si no alcanza el 75 % para corregir y la actual
 * tiene < 65 puntos.
 *
 * Empates: si varias claves quedan a menos de `PUNTOS_EMPATE` puntos, cada una
 * tiene un porcentaje bajo aunque entre todas sean confiables. Una clave actual
 * que está en ese grupo no se marca como dudosa; se pide comparar.
 *
 * Confirmaciones: si confirmaste una clave para la misma descripción (idéntica
 * sin contar mayúsculas, acentos ni espacios), esa es la sugerida sin importar
 * su %: si la fila ya la trae queda «Confirmada por ti»; si trae otra, «Clave
 * incorrecta». Si la confirmaste para otra descripción que se lee como la misma
 * pieza, o para una parecida, la fila sigue las reglas normales y solo se
 * explica por qué subió la sugerida. Una confirmación con una clave que ya no
 * está en el catálogo se ignora y se avisa.
 *
 * Si la descripción no alcanza para saber qué es, la fila queda «Descripción muy
 * general» con cómo escribirla, y no se juzga la clave. Si el SAT no tiene clave
 * propia para el producto, tampoco se propone cambiarla: se dice qué es y se
 * pide confirmar una de las aproximadas.
 */
import { CANDIDATAS_COMPARADAS, consejoGeneral, empatadas, fold, fraseGeneral, juzgarClave, type Candidato, type Clave, type DatosPeligrosos } from '@ccp/engine';
import type { ResultadoLote } from '../../worker/protocol.ts';
import { esIdentica, presentar } from '../confirmaciones/presentacion.ts';
import type { Articulo } from './columnas.ts';
import { ESTADOS, type Estado } from './estados.ts';

export const UMBRAL_COMPATIBLE = 65;
/** Desde este porcentaje se ofrece usar la sugerida en bloque. */
export const UMBRAL_USAR = 70;
export const UMBRAL_CONFIANZA = 60;

/** Descripciones que son servicios (no se transportan). */
const SERVICIO = /^(servicio|flete|maniobra|mano de obra|renta|arrendamiento|comision|honorario|cargo|envio|instalacion|reparacion de|mantenimiento)/;
/** Artículos que sí pueden ser explosivos (clase 1). */
const EXPLOSIVO = /(explosiv|cartucho|detonador|mecha|polvora|bengala|pirotec|municion)/;

export type TonoObservacion = 'ok' | 'advertencia' | 'error' | 'info';

export interface Observacion {
  tono: TonoObservacion;
  texto: string;
}

export interface Revision {
  estado: Estado;
  /** Etiqueta de la fila (en material peligroso distingue "falta" de "con error"). */
  etiqueta: string;
  /** Clave evaluada ('' si no hay). */
  clave: string;
  /** Fila del catálogo de la clave evaluada. */
  enCatalogo: Clave | null;
  /** Compatibilidad de la clave evaluada (0 si no quedó entre las 80 candidatas); `null` sin clave, con una descripción demasiado general o si la clave vale por otra razón que su parecido con el texto. */
  compat: number | null;
  observaciones: Observacion[];
}

/** c_MaterialPeligroso y c_TipoEmbalaje indexados. */
export interface CatalogoPeligrosos {
  mp: Map<string, { descripcion: string; clase: string }>;
  emb: Set<string>;
}

export function indexarPeligrosos(d: DatosPeligrosos): CatalogoPeligrosos {
  return {
    mp: new Map(d.mp.map(([clave, descripcion, clase]) => [clave, { descripcion, clase }])),
    emb: new Set(d.emb.map(([clave]) => clave.toUpperCase())),
  };
}

const pct = (n: number) => `${n} %`;
const recortar = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** «Empatan 11101704 · Acero y 11101705 · Aluminio». */
const textoEmpate = (cs: readonly Candidato[]) => `Empatan ${cs.map((c) => `${c.code} · ${recortar(c.desc, 50)}`).join(', ').replace(/, (?=\d{8} · [^,]*$)/, ' y ')}`;

/** Datos de la clave evaluada: la actual del lote o una de las sugeridas (al aplicar una sugerencia). */
function datosClave(r: ResultadoLote, clave: string): { enCatalogo: Clave | null; candidato: Candidato | null } {
  if (r.actual && r.actual.clave === clave) return { enCatalogo: r.actual.enCatalogo, candidato: r.actual.candidato };
  const c = r.top.find((x) => x.code === clave) ?? null;
  return { enCatalogo: c ? { code: c.code, desc: c.desc, sim: c.sim, mp: c.mp } : null, candidato: c };
}

/**
 * Revisa un artículo. `clave` permite evaluar otra clave (una sugerida que el
 * usuario eligió); por omisión, la clave actual del artículo.
 */
export function revisar(a: Articulo, r: ResultadoLote, peligrosos: CatalogoPeligrosos | null, clave = a.clave, confirmadaAqui: string | null = null): Revision {
  const top = r.top[0] ?? null;
  const texto = fold(a.descripcion);
  // Clave confirmada para esta descripción: la que se acaba de confirmar en la lista o la que ya estaba confirmada al validar.
  const confirmada = confirmadaAqui ?? (esIdentica(r.confirmada) && top?.code === r.confirmada.clave ? r.confirmada.clave : null);
  const { enCatalogo: cur, candidato } = clave ? datosClave(r, clave) : { enCatalogo: null, candidato: null };
  // Si no se sabe qué es el artículo, tampoco qué tanto le queda la clave.
  let compat = clave && !(r.general && !confirmada) ? (candidato?.score ?? 0) : null;
  const obs: Observacion[] = [];
  const salida = (estado: Estado, etiqueta = ESTADOS[estado].etiqueta): Revision => ({ estado, etiqueta, clave, enCatalogo: cur, compat, observaciones: obs });

  if (SERVICIO.test(texto) && !confirmada) {
    obs.push({ tono: 'info', texto: 'Parece un servicio: no se transporta, así que no lleva clave de Carta Porte.' });
    return salida('servicio');
  }

  // Material peligroso: clave ONU y embalaje.
  const onu = a.onu;
  const hz = onu && peligrosos ? (peligrosos.mp.get(onu) ?? null) : null;
  const onuExplosivo = !!(hz && /^1(\.|$)/.test(hz.clase) && !EXPLOSIVO.test(texto));
  const onuValida = !!(onu && (!peligrosos || (hz && !onuExplosivo)));
  const mp: Observacion[] = [];
  let faltaMp = false;
  let errorMp = false;

  const inexistente = !!clave && !cur;
  if (inexistente) obs.push({ tono: 'error', texto: `La clave ${a.claveTexto || clave} no existe en el catálogo del SAT para Carta Porte.` });
  if (cur) {
    if (cur.mp === '0' && onu) {
      mp.push({ tono: 'error', texto: `Trae la clave de material peligroso ${onu}, pero la clave ${clave} no es material peligroso: quita la clave ONU y el embalaje.` });
      errorMp = true;
    }
    if (cur.mp === '1' && !onu) {
      mp.push({ tono: 'error', texto: `La clave ${clave} es material peligroso: la Carta Porte debe llevar la clave ONU y el embalaje.` });
      faltaMp = true;
    }
    if (cur.mp === '0,1')
      mp.push({
        tono: 'advertencia',
        texto: onuValida
          ? `Con la clave ${clave} declara MaterialPeligroso="Sí" con la clave ONU ${onu} y su embalaje.`
          : `Con la clave ${clave} debes declarar MaterialPeligroso="No" (o "Sí" con clave ONU y embalaje).`,
      });
  }
  if (onu && peligrosos) {
    if (!hz) {
      mp.push({ tono: 'error', texto: `La clave ONU ${onu} no existe en el catálogo de materiales peligrosos.` });
      errorMp = true;
    } else if (onuExplosivo) {
      mp.push({
        tono: 'error',
        texto: `La clave ONU ${onu} es de un explosivo (${recortar(hz.descripcion, 60)}, clase ${hz.clase}); no corresponde a este artículo: quítala junto con el embalaje.`,
      });
      errorMp = true;
    } else {
      mp.push({ tono: 'info', texto: `ONU ${onu}: ${recortar(hz.descripcion)} (clase ${hz.clase}). Confirma que corresponde al artículo.` });
      if (top && top.mp === '0' && top.score >= 80)
        mp.push({ tono: 'advertencia', texto: `La clave sugerida (${top.code}) no es material peligroso: probablemente la clave ONU ${onu} sobra.` });
    }
  }
  if (onu && !a.embalaje) {
    mp.push({ tono: 'error', texto: 'Trae clave ONU pero falta el embalaje.' });
    faltaMp = true;
  }
  if (a.embalaje && peligrosos && !peligrosos.emb.has(a.embalaje)) {
    mp.push({ tono: 'error', texto: `El embalaje ${a.embalaje} no existe en el catálogo de tipos de embalaje.` });
    errorMp = true;
  }

  // Clave actual contra la sugerida (o contra la que confirmaste).
  const pos = clave ? r.top.findIndex((x) => x.code === clave) : -1;
  const esConfirmada = !!confirmada && clave === confirmada;
  const actual = candidato && !r.top.some((c) => c.code === candidato.code) ? [candidato] : [];
  const general = confirmada ? undefined : r.general;
  const aproximada = !confirmada && !!r.aproximada;
  const sinJuicio = !!general || aproximada;
  const empate = confirmada || sinJuicio ? [] : empatadas([...r.top, ...actual]);
  const enEmpate = empate.length > 0 && (pos === 0 || empate.some((c) => c.code === clave));
  const lugar = pos >= 0 ? pos : r.actual?.clave === clave ? r.actual.posicion : -1;
  const { veredicto, confianza } = cur
    ? juzgarClave({
        descripcion: a.descripcion,
        pieza: r.cabeza ?? '',
        actual: cur,
        puntosActual: candidato && lugar >= 0 && lugar < CANDIDATAS_COMPARADAS ? candidato.puntos : null,
        top: r.top,
        confirmada,
        sinJuicio,
      })
    : { veredicto: null, confianza: 0 };
  // Vale por ser la general, la del sistema o un sinónimo: su parecido con el texto no dice nada.
  const porEquivalencia = !confirmada && pos !== 0 && (veredicto === 'valida' || veredicto === 'mas-especifica');
  if (porEquivalencia) compat = null;
  const baja = veredicto === 'sin-certeza' && !sinJuicio && !enEmpate && (candidato?.puntos ?? 0) < UMBRAL_COMPATIBLE;
  // Una clave que no existe se cambia siempre; la sugerida solo se nombra si es confiable.
  const cambiar = cur ? veredicto === 'equivocada' : !!clave && (!!confirmada || (!sinJuicio && !!top && top.score >= UMBRAL_USAR));
  const confianzaBaja = !confirmada && !sinJuicio && (!top || Math.max(confianza, [top, ...empate].reduce((s, c) => s + c.score, 0)) < UMBRAL_CONFIANZA);

  if (r.confirmadaIgnorada && !confirmadaAqui)
    obs.push({
      tono: 'advertencia',
      texto: esIdentica(r.confirmadaIgnorada)
        ? `Confirmaste la clave ${r.confirmadaIgnorada.clave} para esta descripción, pero ya no está en el catálogo del SAT: se ignoró.`
        : `Confirmaste la clave ${r.confirmadaIgnorada.clave} para «${recortar(r.confirmadaIgnorada.descripcion, 60)}», que se lee como la misma pieza, pero ya no está en el catálogo del SAT: se ignoró.`,
    });
  if (confirmada) {
    const desc = r.top.find((x) => x.code === confirmada)?.desc ?? cur?.desc ?? '';
    const k = `${confirmada}${desc ? ` · ${desc}` : ''}`;
    if (esConfirmada) obs.push({ tono: 'ok', texto: confirmadaAqui ? `Quedó confirmada para esta descripción: la próxima vez irá primero.` : 'Es la clave que confirmaste para esta descripción.' });
    else if (clave) obs.push({ tono: 'error', texto: `Confirmaste ${k} para esta descripción: cámbiala.` });
    else obs.push({ tono: 'info', texto: `Confirmaste ${k} para esta descripción: úsala.` });
  } else {
    const p = presentar(top?.confirmacion);
    if (top && p?.clase === 'misma-pieza')
      obs.push({ tono: 'info', texto: `La sugerida ${top.code} va primero porque confirmaste «${recortar(p.descripcion, 60)}», que se lee como la misma pieza.` });
    else if (top && p?.clase === 'parecida')
      obs.push({ tono: 'info', texto: `La sugerida ${top.code} sube porque se parece a una que confirmaste: «${recortar(p.descripcion, 60)}».` });
  }

  if (general) {
    obs.push({ tono: 'advertencia', texto: `${r.producto ? `${r.producto.que} ` : ''}${fraseGeneral(general)}` });
    obs.push({ tono: 'info', texto: consejoGeneral(general) });
    if (general.usos.length) obs.push({ tono: 'info', texto: `Puede ser: ${general.usos.map((u) => u.nombre).join(', ')}. En «Uno por uno» eliges cuál.` });
  } else if (aproximada) {
    const claves = r.producto?.claves ?? [];
    const suya = claves.some((c) => c.clave === clave);
    if (r.producto) obs.push({ tono: 'info', texto: r.producto.que });
    obs.push({
      tono: 'advertencia',
      texto: `El SAT no tiene una clave propia para este producto. ${suya ? `La clave ${clave} es una de las aproximadas: confirma que le queda.` : 'Las sugeridas son aproximadas: confirma la que le quede.'}`,
    });
  } else if (r.producto && !confirmada) obs.push({ tono: 'info', texto: r.producto.que });

  if (baja)
    obs.push({
      tono: 'advertencia',
      texto: compat ? `La clave actual solo tiene ${pct(compat)} de compatibilidad con la descripción.` : 'La clave actual no tiene relación con la descripción (0 %).',
    });
  if (cambiar && top && !confirmada) obs.push({ tono: 'error', texto: `Conviene cambiarla por ${top.code} · ${top.desc} (${pct(top.score)}).` });
  if (confianzaBaja)
    obs.push({
      tono: 'advertencia',
      texto: top
        ? `Confianza baja: la mejor sugerencia solo tiene ${pct(top.score)}. Revisa la descripción o búscalo en «Uno por uno».`
        : 'No encontramos claves parecidas: revisa la descripción o búscalo en «Uno por uno».',
    });
  if (!clave && empate.length && !confianzaBaja) obs.push({ tono: 'advertencia', texto: `${textoEmpate([top as Candidato, ...empate])}: elige tú la que mejor describa el artículo.` });
  if (!clave && top && !confianzaBaja && !general) {
    if (!confirmada && !aproximada && !empate.length) obs.push({ tono: 'info', texto: 'No trae clave: usa la sugerida o elige otra de la lista.' });
    if (top.mp === '1') obs.push({ tono: 'advertencia', texto: 'La clave sugerida es material peligroso: necesitarás la clave ONU y el embalaje.' });
    else if (top.mp === '0,1') obs.push({ tono: 'info', texto: 'Con la clave sugerida declara MaterialPeligroso="No" (o "Sí" con clave ONU y embalaje).' });
  }
  if (clave && cur && !sinJuicio && !cambiar && !baja && !confianzaBaja && !esConfirmada) {
    if (enEmpate) {
      obs.push({ tono: 'ok', texto: 'La clave actual es de las más probables.' });
      obs.push({ tono: 'info', texto: `${textoEmpate([top as Candidato, ...empate])}: comprueba que la tuya sea la que mejor describe el artículo.` });
    } else if (pos === 0) obs.push({ tono: 'ok', texto: `Es la clave sugerida (${pct(compat ?? 0)} de compatibilidad).` });
    else if (veredicto === 'mas-especifica' && top) {
      obs.push({ tono: 'ok', texto: 'La clave actual es válida; hay una más específica.' });
      obs.push({ tono: 'info', texto: `No tienes que cambiarla. Si quieres ser más preciso, usa ${top.code} · ${top.desc}.` });
    } else if (porEquivalencia) obs.push({ tono: 'ok', texto: 'La clave actual es válida para este artículo: no tienes que cambiarla.' });
    else {
      obs.push({ tono: 'ok', texto: `La clave actual también es compatible.` });
      if (top && top.code !== clave) obs.push({ tono: 'info', texto: `La sugerida ${top.code} · ${top.desc} (${pct(top.score)}) queda un poco arriba: compáralas.` });
    }
  }
  obs.push(...mp);

  if (inexistente) return salida('inexistente');
  if (cambiar) return salida('incorrecta');
  if (faltaMp || errorMp) return salida('peligroso', faltaMp ? 'Falta material peligroso' : 'Material peligroso con error');
  if (esConfirmada) return salida('confirmada');
  if (general) return salida('general');
  if (clave && (baja || confianzaBaja || aproximada)) return salida('dudosa');
  if (!clave) return salida('sin-clave');
  return salida('correcta');
}

/** Fila con su revisión y la clave elegida por el usuario (si aplicó una sugerencia). */
export interface FilaRevisada {
  articulo: Articulo;
  resultado: ResultadoLote;
  /** Clave sugerida que el usuario eligió en lugar de la actual. */
  elegida: string | null;
  /** La clave elegida también quedó confirmada para esta descripción. */
  confirmadaAqui: boolean;
  revision: Revision;
  /** Compatibilidad de la clave que traía el archivo, aunque después se elija otra. */
  compatActual: number | null;
  /** Texto plegado para la búsqueda. */
  busqueda: string;
}

function textoBusqueda(a: Articulo, r: ResultadoLote, elegida: string | null): string {
  return fold([a.codigo, a.descripcion, a.clave, elegida ?? '', ...r.top.map((c) => c.code)].join(' '));
}

export function crearFila(a: Articulo, r: ResultadoLote, peligrosos: CatalogoPeligrosos | null): FilaRevisada {
  const revision = revisar(a, r, peligrosos);
  return { articulo: a, resultado: r, elegida: null, confirmadaAqui: false, revision, compatActual: revision.compat, busqueda: textoBusqueda(a, r, null) };
}

/**
 * Aplica (o quita, con `null`) una clave sugerida y vuelve a revisar la fila con
 * ella. `confirmada`: la clave también quedó confirmada para esta descripción.
 */
export function elegirClave(f: FilaRevisada, clave: string | null, peligrosos: CatalogoPeligrosos | null, confirmada = false): FilaRevisada {
  const elegida = clave && clave !== f.articulo.clave ? clave : null;
  const confirmadaAqui = !!elegida && confirmada;
  if (elegida === f.elegida && confirmadaAqui === f.confirmadaAqui) return f;
  const revision = revisar(f.articulo, f.resultado, peligrosos, elegida ?? f.articulo.clave, confirmadaAqui ? elegida : null);
  if (elegida)
    revision.observaciones.unshift({
      tono: 'info',
      texto: f.articulo.clave ? `Cambiaste la clave ${f.articulo.clave} por ${elegida}.` : `Agregaste la clave ${elegida}.`,
    });
  return { ...f, elegida, confirmadaAqui, revision, busqueda: textoBusqueda(f.articulo, f.resultado, elegida) };
}

/** Clave que debe quedar en el archivo: la elegida o la actual. */
export const claveFinal = (f: FilaRevisada): string => f.elegida ?? f.articulo.clave;

/** ¿Tiene sentido ofrecer "Usar sugerida" en bloque? (sugerida con ≥ 70 % o confirmada por ti para esta misma descripción, y la fila pide clave). */
export function sugerenciaSegura(f: FilaRevisada): boolean {
  const top = f.resultado.top[0];
  return (
    !f.elegida &&
    !!top &&
    (top.score >= UMBRAL_USAR || (esIdentica(f.resultado.confirmada) && f.resultado.confirmada.clave === top.code)) &&
    top.code !== f.articulo.clave &&
    (f.revision.estado === 'incorrecta' || f.revision.estado === 'inexistente' || f.revision.estado === 'sin-clave')
  );
}
