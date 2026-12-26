/**
 * Textos del reporte de la sección «XML»: encabezado legible, ubicación de cada
 * hallazgo, reporte en texto (para copiar) y filas para Excel. Sin React ni DOM.
 */
import type { DocumentoCartaPorte, Hallazgo, Severidad, UbicacionCartaPorte, ValidacionXml } from '@ccp/engine';

/** Documento ya validado, con el nombre del archivo (o "XML pegado"). */
export interface ReporteArchivo {
  nombre: string;
  validacion: ValidacionXml;
  /** Descripciones de catálogo para el resumen del vehículo (opcionales). */
  descripciones?: { config?: Record<string, string>; subTipoRem?: Record<string, string> };
}

export const ETIQUETA_SEVERIDAD: Record<Severidad, string> = { error: 'Error', advertencia: 'Advertencia', info: 'Nota' };

const TIPOS: Record<string, string> = { T: 'Traslado', I: 'Ingreso', E: 'Egreso', P: 'Pago', N: 'Nómina' };

/** "2026-11-20T09:30:00" → "20/11/2026 09:30" (sin zonas horarias). */
export function fechaLegible(fecha: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(fecha ?? '');
  if (!m) return fecha ?? '';
  return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}`;
}

/** "CP-1001 · Traslado · 20/11/2026 09:30" */
export function lineaComprobante(doc: DocumentoCartaPorte): string {
  const c = doc.comprobante;
  const folio = [c.serie, c.folio].filter(Boolean).join('-');
  return [folio && `Folio ${folio}`, c.tipo ? (TIPOS[c.tipo] ?? `Tipo ${c.tipo}`) : '', fechaLegible(c.fecha)].filter(Boolean).join(' · ');
}

/** "NOMBRE (RFC)", o lo que haya. */
export function persona(p: { nombre: string | null; rfc: string | null }): string {
  if (p.nombre && p.rfc) return `${p.nombre} (${p.rfc})`;
  return p.nombre ?? p.rfc ?? '—';
}

/** "ALMACÉN NORTE (CP 64000, NLE)" */
export function lugar(u: UbicacionCartaPorte): string {
  const dom = [u.codigoPostal && `CP ${u.codigoPostal}`, u.estado].filter(Boolean).join(', ');
  const nombre = u.nombre ?? u.id ?? '';
  if (nombre && dom) return `${nombre} (${dom})`;
  return nombre || dom || 'sin domicilio';
}

/** Origen → destino (primer origen y último destino), o `null` si no vienen. */
export function ruta(doc: DocumentoCartaPorte): { origen: string; destino: string; paradas: number; km: string | null } | null {
  const origenes = doc.ubicaciones.filter((u) => u.tipo === 'Origen');
  const destinos = doc.ubicaciones.filter((u) => u.tipo === 'Destino');
  const o = origenes[0];
  const d = destinos[destinos.length - 1];
  if (!o && !d) return null;
  return {
    origen: o ? lugar(o) : '—',
    destino: d ? lugar(d) : '—',
    paradas: Math.max(0, destinos.length - 1),
    km: doc.cartaPorte.totalDistRec,
  };
}

/** "T3S2 · placa 71AB2C · modelo 2021 · 41.5 t · 1 remolque" */
export function lineaVehiculo(doc: DocumentoCartaPorte, desc?: ReporteArchivo['descripciones']): string | null {
  const at = doc.autotransporte;
  if (!at) return null;
  const iv = at.identificacion;
  const partes: string[] = [];
  if (iv?.configVehicular) {
    const d = desc?.config?.[iv.configVehicular];
    partes.push(d ? `${iv.configVehicular} (${resumirConfig(d)})` : iv.configVehicular);
  }
  if (iv?.placaVM) partes.push(`placa ${iv.placaVM}`);
  if (iv?.anioModeloVM) partes.push(`modelo ${iv.anioModeloVM}`);
  if (iv?.pesoBrutoVehicular) partes.push(`${iv.pesoBrutoVehicular} t`);
  const rem = at.remolques ?? [];
  if (rem.length) {
    const tipos = rem.map((r) => (r.subTipoRem ? (desc?.subTipoRem?.[r.subTipoRem] ?? r.subTipoRem) : '?')).join(' + ');
    partes.push(`${rem.length} ${rem.length === 1 ? 'remolque' : 'remolques'} (${tipos})`);
  } else {
    partes.push('sin remolque');
  }
  return partes.join(' · ');
}

/** "Tractocamión Articulado (10 llantas…)" → "Tractocamión Articulado". */
export const resumirConfig = (d: string) => d.replace(/\s*\(.*$/, '');

/** Dónde está el hallazgo, en palabras: "Mercancía 2 › MaterialPeligroso", "Remolque 1 › Placa", "Seguros › AseguraMedAmbiente". */
export function ubicacionLegible(h: Hallazgo): string {
  const nodo = h.donde.nodo;
  let base: string;
  if (h.donde.renglon && nodo.endsWith('Mercancia')) base = `Mercancía ${h.donde.renglon}`;
  else if (h.donde.renglon && nodo.endsWith('Remolque')) base = `Remolque ${h.donde.renglon}`;
  else base = nodo.split('/').pop() ?? nodo;
  return h.donde.atributo ? `${base} › ${h.donde.atributo}` : base;
}

/** Ruta técnica para Excel: "Mercancias/Mercancia[2]/@MaterialPeligroso". */
export function rutaXml(h: Hallazgo): string {
  return `${h.donde.nodo}${h.donde.renglon ? `[${h.donde.renglon}]` : ''}${h.donde.atributo ? `/@${h.donde.atributo}` : ''}`;
}

const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-MX')} ${n === 1 ? uno : varios}`;

/** "2 errores · 1 advertencia · 3 de 4 mercancías sin observaciones" */
export function lineaResumen(v: ValidacionXml): string {
  const r = v.resumen;
  return [
    plural(r.errores, 'error', 'errores'),
    plural(r.advertencias, 'advertencia', 'advertencias'),
    `${r.mercanciasSinObservaciones.toLocaleString('es-MX')} de ${plural(r.mercancias, 'mercancía', 'mercancías')} sin observaciones`,
  ].join(' · ');
}

/** Frase del estado general. */
export function estadoLegible(v: ValidacionXml): string {
  if (v.resumen.estado === 'error') return 'Tiene errores: corrígelos antes de timbrar';
  if (v.resumen.estado === 'advertencia') return 'Sin errores, pero revisa las advertencias';
  return 'Sin problemas en mercancías ni autotransporte';
}

/** Mercancía (clave y descripción) a la que se refiere un hallazgo, para el reporte en texto. */
function contextoMercancia(h: Hallazgo, doc: DocumentoCartaPorte): string {
  if (h.seccion !== 'mercancias' || !h.donde.renglon) return '';
  const m = doc.mercancias[h.donde.renglon - 1];
  if (!m) return '';
  const desc = [m.bienesTransp, m.descripcion].filter(Boolean).join(' ');
  return desc ? ` (${desc})` : '';
}

function bloqueHallazgos(titulo: string, hs: readonly Hallazgo[], doc: DocumentoCartaPorte): string[] {
  const lineas = ['', titulo];
  const visibles = hs.filter((h) => h.severidad !== 'info');
  const notas = hs.filter((h) => h.severidad === 'info');
  if (!visibles.length) lineas.push('Sin observaciones.');
  visibles.forEach((h, i) => {
    const etiqueta = ETIQUETA_SEVERIDAD[h.severidad].toUpperCase() + (h.codigoSat ? ` · ${h.codigoSat}` : '');
    lineas.push(`${i + 1}. [${etiqueta}] ${h.titulo}`);
    const ubic = ubicacionLegible(h);
    const ctx = contextoMercancia(h, doc);
    lineas.push(`   Dónde: ${ctx && ubic.startsWith('Mercancía') ? ubic.replace(/^(Mercancía \d+)/, `$1${ctx}`) : ubic}`);
    if (h.detalle) lineas.push(`   Detalle: ${h.detalle}`);
    lineas.push(`   Cómo corregirlo: ${h.correccion}`);
  });
  for (const n of notas) lineas.push(`   Nota (${ubicacionLegible(n)}): ${n.titulo}. ${n.correccion}`);
  return lineas;
}

/** Reporte de un archivo en texto plano (para pegar en un correo o chat). */
export function textoReporteArchivo(a: ReporteArchivo): string {
  const v = a.validacion;
  const doc = v.documento;
  const r = ruta(doc);
  const veh = lineaVehiculo(doc, a.descripciones);
  const lineas = [
    'VALIDACIÓN DE CARTA PORTE 3.1',
    `Archivo: ${a.nombre}`,
    `Comprobante: ${lineaComprobante(doc) || '—'}`,
    `Emisor: ${persona(doc.comprobante.emisor)}`,
    `Receptor: ${persona(doc.comprobante.receptor)}`,
  ];
  if (r) lineas.push(`Ruta: ${r.origen} → ${r.destino}${r.paradas ? ` (+${r.paradas} ${r.paradas === 1 ? 'parada' : 'paradas'})` : ''}${r.km ? ` · ${r.km} km` : ''}`);
  if (veh) lineas.push(`Vehículo: ${veh}`);
  lineas.push(`Resultado: ${estadoLegible(v)}. ${lineaResumen(v)}.`);
  const docGeneral = v.hallazgos.filter((h) => h.seccion === 'documento');
  if (docGeneral.length) lineas.push(...bloqueHallazgos('DOCUMENTO', docGeneral, doc));
  lineas.push(...bloqueHallazgos('MERCANCÍAS', v.hallazgos.filter((h) => h.seccion === 'mercancias'), doc));
  lineas.push(...bloqueHallazgos('VEHÍCULO Y REMOLQUES', v.hallazgos.filter((h) => h.seccion === 'vehiculo'), doc));
  return lineas.join('\n');
}

/** Reporte de varios archivos, separados por una línea. */
export function textoReporte(archivos: readonly ReporteArchivo[]): string {
  return archivos.map(textoReporteArchivo).join(`\n\n${'─'.repeat(40)}\n\n`);
}

/** Encabezados de la hoja "Hallazgos". */
export const COLUMNAS_HALLAZGOS = [
  'Archivo',
  'Sección',
  'Gravedad',
  'Código SAT',
  'Mercancía / remolque',
  'Clave',
  'Descripción',
  'Dónde',
  'Nodo y atributo (XML)',
  'Qué está mal',
  'Detalle',
  'Cómo corregirlo',
] as const;

/** Encabezados de la hoja "Archivos". */
export const COLUMNAS_ARCHIVOS = [
  'Archivo',
  'Resultado',
  'Errores',
  'Advertencias',
  'Mercancías',
  'Mercancías sin observaciones',
  'Peso de mercancías (kg)',
  'Comprobante',
  'Emisor',
  'Receptor',
  'Origen',
  'Destino',
  'Vehículo',
] as const;

const SECCIONES: Record<Hallazgo['seccion'], string> = { documento: 'Documento', mercancias: 'Mercancías', vehiculo: 'Vehículo y remolques' };

/** Filas (sin encabezado) de la hoja "Hallazgos": una por hallazgo, incluidas las notas. */
export function filasHallazgos(archivos: readonly ReporteArchivo[]): (string | number)[][] {
  return archivos.flatMap((a) =>
    a.validacion.hallazgos.map((h) => {
      const m = h.seccion === 'mercancias' && h.donde.renglon ? a.validacion.documento.mercancias[h.donde.renglon - 1] : undefined;
      return [
        a.nombre,
        SECCIONES[h.seccion],
        ETIQUETA_SEVERIDAD[h.severidad],
        h.codigoSat ?? '',
        h.donde.renglon ?? '',
        m?.bienesTransp ?? '',
        m?.descripcion ?? '',
        ubicacionLegible(h),
        rutaXml(h),
        h.titulo,
        h.detalle ?? '',
        h.correccion,
      ];
    }),
  );
}

/** Filas (sin encabezado) de la hoja "Archivos": una por archivo. */
export function filasArchivos(archivos: readonly ReporteArchivo[]): (string | number)[][] {
  return archivos.map((a) => {
    const v = a.validacion;
    const doc = v.documento;
    const r = ruta(doc);
    return [
      a.nombre,
      estadoLegible(v),
      v.resumen.errores,
      v.resumen.advertencias,
      v.resumen.mercancias,
      v.resumen.mercanciasSinObservaciones,
      v.resumen.pesoMercanciasKg,
      lineaComprobante(doc),
      persona(doc.comprobante.emisor),
      persona(doc.comprobante.receptor),
      r?.origen ?? '',
      r?.destino ?? '',
      lineaVehiculo(doc, a.descripciones) ?? '',
    ];
  });
}
