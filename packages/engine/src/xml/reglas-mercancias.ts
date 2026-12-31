/**
 * Reglas de los nodos Mercancias / Mercancia.
 *
 * Mismas reglas que "Validar XML" del original (umbrales intactos) más las de la
 * Matriz de errores CCP 3.1 que tocan material peligroso (CP155, CP156, CP157),
 * NumTotalMercancias (CP154) y PesoBrutoTotal (CP149).
 */
import { consejoGeneral, fraseGeneral } from '../classify/general.ts';
import { fold } from '../classify/normalize.ts';
import { CANDIDATAS_COMPARADAS, esHija, juzgarClave, seContradicen, UMBRAL_SUGERIDA } from './comparar-claves.ts';
import type { CatalogosXml, ClasificacionXml, DocumentoCartaPorte, Hallazgo, MercanciaXml } from './tipos.ts';
import { decimales, numero, redondear3, vacio } from './util.ts';

/** Palabras que indican que un artículo sí es explosivo (regla BOOM del original). */
const EXPLOSIVO = /(explosiv|cartucho|detonador|mecha|polvora|bengala|pirotec|municion)/;

const MERC = 'Mercancias/Mercancia';

/** ¿Alguna de estas mercancías lleva una clave que se contradice con la de otra? Una clave que no existe siempre choca. */
function chocan(ms: readonly MercanciaXml[], cat: CatalogosXml): boolean {
  const vistas = new Map(ms.map((m) => [`${m.bienesTransp?.trim()} ${m.descripcion}`, { descripcion: m.descripcion ?? '', clave: cat.claves[m.bienesTransp?.trim() ?? ''], code: m.bienesTransp?.trim() }]));
  const xs = [...vistas.values()];
  return xs.some((a, i) => xs.slice(i + 1).some((b) => a.code !== b.code && (!a.clave || !b.clave || seContradicen({ descripcion: a.descripcion, clave: a.clave }, { descripcion: b.descripcion, clave: b.clave }))));
}

export function reglasMercancias(doc: DocumentoCartaPorte, cat: CatalogosXml, clasif: readonly (ClasificacionXml | undefined)[] | undefined): Hallazgo[] {
  const out: Hallazgo[] = [];
  const h = (x: Omit<Hallazgo, 'seccion'>) => out.push({ seccion: 'mercancias', ...x });
  const onu = new Map(cat.peligrosos.mp.map(([c, d, cl]) => [c, { descripcion: d, clase: cl }]));
  const embalajes = new Set(cat.peligrosos.emb.map(([c]) => c));

  /* ---------- Totales del nodo Mercancias ---------- */
  const n = doc.mercancias.length;
  const t = doc.totales;
  if (t) {
    const declarado = t.numTotalMercancias?.trim() ?? '';
    if (!/^\d+$/.test(declarado)) {
      h({
        regla: 'num-total-falta',
        severidad: 'error',
        codigoSat: 'CP154',
        donde: { nodo: 'Mercancias', atributo: 'NumTotalMercancias' },
        titulo: declarado ? `NumTotalMercancias = "${declarado}" no es un número entero` : 'Falta NumTotalMercancias',
        correccion: `Pon NumTotalMercancias="${n}" (número de nodos Mercancia del XML).`,
      });
    } else if (Number(declarado) !== n) {
      h({
        regla: 'num-total',
        severidad: 'error',
        codigoSat: 'CP154',
        donde: { nodo: 'Mercancias', atributo: 'NumTotalMercancias' },
        titulo: `NumTotalMercancias dice ${declarado}, pero el XML trae ${n} ${n === 1 ? 'mercancía' : 'mercancías'}`,
        correccion: `Cambia NumTotalMercancias a ${n}.`,
      });
    }

    // CP149 aplica con autotransporte, aéreo o ferroviario (en marítimo se suma DetalleMercancia:PesoBruto).
    const soloMaritimo = !doc.autotransporte && doc.otrosTransportes.length > 0 && doc.otrosTransportes.every((x) => x === 'TransporteMaritimo');
    const pesos = doc.mercancias.map((m) => numero(m.pesoEnKg));
    if (!soloMaritimo && pesos.every((p) => !Number.isNaN(p))) {
      const suma = redondear3(pesos.reduce((a, p) => a + p, 0));
      const pb = numero(t.pesoBrutoTotal);
      if (Number.isNaN(pb)) {
        h({
          regla: 'peso-total-falta',
          severidad: 'error',
          codigoSat: 'CP149',
          donde: { nodo: 'Mercancias', atributo: 'PesoBrutoTotal' },
          titulo: vacio(t.pesoBrutoTotal) ? 'Falta PesoBrutoTotal' : `PesoBrutoTotal = "${t.pesoBrutoTotal}" no es un número`,
          correccion: `Pon PesoBrutoTotal="${suma}" (suma de PesoEnKg de todas las mercancías).`,
        });
      } else if (Math.abs(pb - suma) > 0.001) {
        h({
          regla: 'peso-total',
          severidad: 'error',
          codigoSat: 'CP149',
          donde: { nodo: 'Mercancias', atributo: 'PesoBrutoTotal' },
          titulo: `PesoBrutoTotal (${t.pesoBrutoTotal}) no coincide con la suma de los pesos (${suma})`,
          detalle: `Diferencia: ${redondear3(pb - suma)} kg.`,
          correccion: `Cambia PesoBrutoTotal a ${suma}, o corrige el PesoEnKg de la mercancía que está mal.`,
        });
      }
    }
  }

  /* ---------- Cada mercancía ---------- */
  for (const m of doc.mercancias) {
    const donde = (atributo?: string) => ({ nodo: MERC, renglon: m.renglon, ...(atributo ? { atributo } : {}) });
    const bt = m.bienesTransp?.trim() ?? '';
    const fila = bt ? cat.claves[bt] : null;
    const mpA = m.materialPeligroso;
    const cve = vacio(m.cveMaterialPeligroso) ? null : (m.cveMaterialPeligroso as string).trim();
    const emb = vacio(m.embalaje) ? null : (m.embalaje as string).trim();
    const clasificacion = clasif?.[m.renglon - 1];
    const sugerida = clasificacion?.top[0];
    const { general, producto, aproximada } = clasificacion ?? {};
    // Qué clave proponer si la que trae no sirve: ninguna si no se sabe qué es; con reservas si el SAT no tiene la suya.
    const propuesta = general
      ? `La descripción no alcanza para sugerir una. ${consejoGeneral(general)}`
      : !sugerida
        ? null
        : aproximada
          ? `El SAT no tiene una clave propia para este producto; la más cercana es ${sugerida.code} · ${sugerida.desc}. Confírmala.`
          : null;

    if (!bt) {
      h({
        regla: 'clave-falta',
        severidad: 'error',
        donde: donde('BienesTransp'),
        titulo: 'Falta la clave de producto (BienesTransp)',
        correccion: propuesta ? `Agrega BienesTransp. ${propuesta}` : sugerida ? `Agrega BienesTransp; la clave sugerida es ${sugerida.code} · ${sugerida.desc}.` : 'Agrega BienesTransp con la clave de c_ClaveProdServCP (búscala en Artículos, «Uno por uno»).',
      });
    } else if (!fila) {
      h({
        regla: 'clave-no-existe',
        severidad: 'error',
        donde: donde('BienesTransp'),
        titulo: `La clave ${bt} no existe o no está vigente en el catálogo de Carta Porte`,
        detalle: 'BienesTransp debe ser una clave vigente de c_ClaveProdServCP.',
        correccion: propuesta ? `Cámbiala. ${propuesta}` : sugerida ? `Cámbiala; la clave sugerida es ${sugerida.code} · ${sugerida.desc} (${sugerida.score} %).` : 'Busca la clave correcta en Artículos, «Uno por uno».',
      });
    }

    // Material peligroso según la columna del catálogo (CP155).
    let quitaTodo = false;
    if (fila) {
      if (fila.mp === '0' && mpA !== null) {
        quitaTodo = true;
        h({
          regla: 'mp-sobra',
          severidad: 'error',
          codigoSat: 'CP155',
          donde: donde('MaterialPeligroso'),
          titulo: 'Sobra el atributo MaterialPeligroso',
          detalle: `La clave ${bt} (${fila.desc}) no es material peligroso, así que el atributo no debe ir.`,
          correccion: `Quita MaterialPeligroso${cve ? ', CveMaterialPeligroso' : ''}${emb ? ' y Embalaje' : ''} de esta mercancía.`,
        });
      } else if (fila.mp === '0,1' && mpA === null) {
        h({
          regla: 'mp-falta',
          severidad: 'error',
          codigoSat: 'CP155',
          donde: donde('MaterialPeligroso'),
          titulo: 'Falta el atributo MaterialPeligroso',
          detalle: `La clave ${bt} (${fila.desc}) puede ser material peligroso («0,1»): el SAT exige declarar si lo es o no.`,
          correccion: 'Agrega MaterialPeligroso="No" (o "Sí" con CveMaterialPeligroso y Embalaje si de verdad es peligroso).',
        });
      } else if (fila.mp === '1' && mpA !== 'Sí') {
        h({
          regla: 'mp-obligatorio',
          severidad: 'error',
          ...(mpA === null ? { codigoSat: 'CP155' } : {}),
          donde: donde('MaterialPeligroso'),
          titulo: mpA === null ? 'Falta MaterialPeligroso="Sí"' : `MaterialPeligroso debe ser "Sí" (dice "${mpA}")`,
          detalle: `La clave ${bt} (${fila.desc}) siempre es material peligroso.`,
          correccion: 'Pon MaterialPeligroso="Sí" con CveMaterialPeligroso (clave ONU) y Embalaje.',
        });
      }
    }
    if (mpA !== null && mpA !== 'Sí' && mpA !== 'No' && !quitaTodo) {
      h({
        regla: 'mp-valor',
        severidad: 'error',
        codigoSat: 'CP155',
        donde: donde('MaterialPeligroso'),
        titulo: `MaterialPeligroso="${mpA}" no es un valor válido`,
        correccion: /^s[ií]$/i.test(mpA.trim()) ? 'Escribe exactamente "Sí", con acento y la S mayúscula.' : 'Usa exactamente "Sí" (con acento) o "No".',
      });
    }

    // Clave ONU (CP156) y embalaje (CP157).
    if (!quitaTodo) {
      if (mpA === 'Sí' && !cve) {
        h({
          regla: 'cve-falta',
          severidad: 'error',
          codigoSat: 'CP156',
          donde: donde('CveMaterialPeligroso'),
          titulo: 'Falta la clave ONU del material peligroso',
          detalle: 'Con MaterialPeligroso="Sí" son obligatorios CveMaterialPeligroso y Embalaje.',
          correccion: 'Agrega CveMaterialPeligroso con la clave ONU de la hoja de seguridad del producto (4 cifras, p. ej. 1950 para aerosoles).',
        });
      }
      const cveSobra = mpA !== 'Sí' && cve !== null;
      if (cveSobra) {
        h({
          regla: 'cve-sobra',
          severidad: 'error',
          codigoSat: 'CP156',
          donde: donde('CveMaterialPeligroso'),
          titulo: 'Sobra la clave ONU: la mercancía no está declarada como peligrosa',
          detalle: `Tiene CveMaterialPeligroso="${cve}" pero MaterialPeligroso ${mpA === null ? 'no existe' : `es "${mpA}"`}.`,
          correccion: `Si el producto es peligroso, pon MaterialPeligroso="Sí"${emb ? '' : ' y agrega Embalaje'}; si no, quita CveMaterialPeligroso${emb ? ' y Embalaje' : ''}.`,
        });
      }
      if (cve && !onu.has(cve)) {
        h({
          regla: 'cve-no-existe',
          severidad: 'error',
          codigoSat: 'CP156',
          donde: donde('CveMaterialPeligroso'),
          titulo: `La clave ONU ${cve} no existe en el catálogo del SAT`,
          detalle: 'CveMaterialPeligroso debe ser una clave de c_MaterialPeligroso.',
          correccion: 'Revisa el número ONU en la hoja de seguridad del producto (sección 14) y búscalo en Artículos, «Uno por uno».',
        });
      }
      const datosOnu = cve ? onu.get(cve) : undefined;
      if (cve && datosOnu) {
        const esExplosivo = /^1(\.|$)/.test(datosOnu.clase);
        if (esExplosivo && !EXPLOSIVO.test(fold(m.descripcion))) {
          h({
            regla: 'onu-explosivo',
            severidad: 'error',
            donde: donde('CveMaterialPeligroso'),
            titulo: `La clave ONU ${cve} es de un explosivo y el artículo no lo parece`,
            detalle: `ONU ${cve}: ${datosOnu.descripcion} (clase ${datosOnu.clase}).`,
            correccion: 'Revisa la clave ONU en la hoja de seguridad; si el artículo no es explosivo, cámbiala junto con el embalaje.',
          });
        } else {
          h({
            regla: 'onu-info',
            severidad: 'info',
            donde: donde('CveMaterialPeligroso'),
            titulo: `ONU ${cve}: ${datosOnu.descripcion} (clase ${datosOnu.clase})`,
            correccion: 'Confirma con la hoja de seguridad que corresponde al producto.',
          });
          if (!cveSobra && sugerida && sugerida.mp === '0' && sugerida.score >= 80) {
            h({
              regla: 'onu-sobra-probable',
              severidad: 'advertencia',
              donde: donde('CveMaterialPeligroso'),
              titulo: `Probablemente la clave ONU ${cve} sobra`,
              detalle: `La clave sugerida para «${m.descripcion ?? ''}» (${sugerida.code} · ${sugerida.desc}, ${sugerida.score} %) no es material peligroso.`,
              correccion: 'Confirma con la hoja de seguridad si el producto es peligroso.',
            });
          }
        }
      }
      if (cve && !emb && !cveSobra) {
        h({
          regla: 'embalaje-falta',
          severidad: 'error',
          codigoSat: 'CP157',
          donde: donde('Embalaje'),
          titulo: 'Falta el embalaje del material peligroso',
          detalle: 'Con clave ONU es obligatorio el Embalaje.',
          correccion: 'Agrega Embalaje con la clave de c_TipoEmbalaje (p. ej. 4G = cajas de cartón, 1A1 = tambor de acero).',
        });
      } else if (emb && !cve) {
        h({
          regla: 'embalaje-sobra',
          severidad: 'error',
          codigoSat: 'CP157',
          donde: donde('Embalaje'),
          titulo: 'Sobra el embalaje: no hay clave ONU',
          detalle: 'Embalaje solo va cuando la mercancía lleva CveMaterialPeligroso.',
          correccion: 'Quita Embalaje, o agrega la clave ONU si el producto sí es peligroso.',
        });
      }
      if (emb && !embalajes.has(emb)) {
        h({
          regla: 'embalaje-no-existe',
          severidad: 'error',
          codigoSat: 'CP157',
          donde: donde('Embalaje'),
          titulo: `El embalaje ${emb} no existe en el catálogo del SAT`,
          detalle: 'Embalaje debe ser una clave de c_TipoEmbalaje.',
          correccion: 'Usa una clave de c_TipoEmbalaje, p. ej. 4G (cajas de cartón), 1A1 (tambor de acero) o 3H1 (porrón de plástico).',
        });
      }
    }

    // Peso
    const pk = numero(m.pesoEnKg);
    if (Number.isNaN(pk)) {
      h({
        regla: 'peso-falta',
        severidad: 'error',
        donde: donde('PesoEnKg'),
        titulo: vacio(m.pesoEnKg) ? 'Falta el peso (PesoEnKg)' : `PesoEnKg = "${m.pesoEnKg}" no es un número`,
        correccion: 'Pon el peso total de la mercancía en kilogramos, p. ej. 12.5.',
      });
    } else if (pk <= 0) {
      h({
        regla: 'peso-cero',
        severidad: 'error',
        donde: donde('PesoEnKg'),
        titulo: `PesoEnKg = ${m.pesoEnKg}: el peso debe ser mayor que cero`,
        detalle: 'El SAT exige como mínimo 0.001 kg.',
        correccion: 'Pon el peso real de la mercancía en kilogramos.',
      });
    } else {
      if (pk === 1) {
        h({
          regla: 'peso-relleno',
          severidad: 'advertencia',
          donde: donde('PesoEnKg'),
          titulo: 'PesoEnKg = 1: parece un peso de relleno',
          correccion: 'Confirma el peso real en kilogramos (el total de las piezas, no el de una).',
        });
      }
      if (decimales(m.pesoEnKg as string) > 3) {
        h({
          regla: 'peso-decimales',
          severidad: 'error',
          donde: donde('PesoEnKg'),
          titulo: `PesoEnKg = ${m.pesoEnKg} tiene más de 3 decimales`,
          correccion: `Redondea a 3 decimales: ${pk.toFixed(3)}.`,
        });
      }
    }

    if (general) {
      const usos = general.usos.map((u) => `${u.nombre} (${u.claves[0]?.code})`).join(', ');
      h({
        regla: 'descripcion-general',
        severidad: 'info',
        donde: donde('Descripcion'),
        titulo: 'Descripción demasiado general: no se puede revisar la clave',
        detalle: `«${m.descripcion ?? ''}». ${producto ? `${producto.que} ` : ''}${fraseGeneral(general)}${usos ? ` Opciones: ${usos}.` : ''}`,
        correccion: consejoGeneral(general),
      });
    } else if (producto?.tipo === 'aproximada') {
      const suya = producto.claves.find((c) => c.clave === bt);
      h({
        regla: 'producto-sin-clave',
        severidad: 'info',
        donde: donde('BienesTransp'),
        titulo: 'El SAT no tiene una clave propia para este producto',
        detalle: `«${m.descripcion ?? ''}»: ${producto.que} Claves aproximadas: ${producto.claves.map((c) => `${c.clave} · ${c.desc}${c.porque ? ` (${c.porque.charAt(0).toLowerCase()}${c.porque.slice(1).replace(/\.$/, '')})` : ''}`).join('; ')}.`,
        correccion: suya ? `La clave ${bt} es una de las aproximadas. Confirma que le queda.` : `${bt ? `La clave ${bt} no es una de ellas. ` : ''}Confirma cuál le queda a tu producto.`,
      });
    }

    // La clave actual frente a la sugerida. Si la clave no existe, la sugerida ya va en «clave-no-existe».
    if (fila && clasificacion && sugerida && sugerida.code !== bt) {
      const actual = clasificacion.actual?.candidato ?? null;
      const confirmada = clasificacion.confirmada?.por === 'texto' && clasificacion.confirmada.clave === sugerida.code;
      const { veredicto, confianza } = juzgarClave({
        descripcion: m.descripcion ?? '',
        pieza: clasificacion.cabeza ?? '',
        actual: fila,
        puntosActual: actual?.puntos ?? null,
        top: clasificacion.top,
        confirmada: confirmada ? sugerida.code : null,
        sinJuicio: !!general || !!aproximada,
      });
      const peligrosa = sugerida.mp !== '0' ? ` (esa clave pide declarar material peligroso: ${sugerida.mp === '1' ? 'siempre "Sí"' : '"Sí" o "No"'})` : '';
      if (veredicto === 'mas-especifica') {
        h({
          regla: 'clave-mas-especifica',
          severidad: 'info',
          donde: donde('BienesTransp'),
          titulo: `La clave ${bt} es válida; hay una más específica`,
          detalle: `${bt} · ${fila.desc} es la general de su clase. Para «${m.descripcion ?? ''}» también existe ${sugerida.code} · ${sugerida.desc}.`,
          correccion: `No tienes que cambiarla. Si quieres ser más preciso, usa ${sugerida.code}${peligrosa}.`,
        });
      } else if (veredicto === 'equivocada' && confirmada) {
        h({
          regla: 'mala-clasificacion',
          severidad: 'advertencia',
          donde: donde('BienesTransp'),
          titulo: `Posible clave equivocada: ${bt}`,
          detalle: `Para «${m.descripcion ?? ''}» confirmaste la clave ${sugerida.code} · ${sugerida.desc}.`,
          correccion: `Cambia la clave a ${sugerida.code}${peligrosa}, o quita la confirmación si ya no es correcta.`,
        });
      } else if (veredicto === 'equivocada') {
        const segunda = clasificacion.top[1];
        h({
          regla: 'mala-clasificacion',
          severidad: 'advertencia',
          donde: donde('BienesTransp'),
          titulo: `Posible clave equivocada: ${bt}`,
          detalle:
            `${producto ? `${producto.que} ` : ''}Para «${m.descripcion ?? ''}» la clave sugerida es ${sugerida.code} · ${sugerida.desc} (${sugerida.score} % de compatibilidad${sugerida.score < UMBRAL_SUGERIDA && segunda ? `; con ${segunda.code} · ${segunda.desc}, ${confianza} %` : ''})` +
            (actual ? `; la actual da ${actual.score} %.` : `; la actual ni siquiera aparece entre las ${CANDIDATAS_COMPARADAS} mejores candidatas.`),
          correccion: `Si «${sugerida.desc}» describe mejor la mercancía, cambia la clave a ${sugerida.code}${peligrosa}.`,
        });
      }
    }
  }

  // La misma pieza con claves distintas: se agrupa por pieza leída + clave sugerida, como el original.
  if (clasif) {
    const grupos = new Map<string, MercanciaXml[]>();
    for (const m of doc.mercancias) {
      const c = clasif[m.renglon - 1];
      const top = c?.top[0];
      if (!c?.cabeza || !top || c.general || vacio(m.bienesTransp)) continue;
      const k = `${c.cabeza} → ${top.code}`;
      grupos.set(k, [...(grupos.get(k) ?? []), m]);
    }
    for (const [k, ms] of grupos) {
      const claves = [...new Set(ms.map((m) => (m.bienesTransp as string).trim()))];
      if (claves.length < 2 || !chocan(ms, cat)) continue;
      const [pieza, sugerida] = k.split(' → ');
      for (const m of ms) {
        h({
          regla: 'misma-pieza',
          severidad: 'advertencia',
          donde: { nodo: MERC, renglon: m.renglon, atributo: 'BienesTransp' },
          titulo: `La misma pieza («${pieza}») va con claves distintas`,
          detalle: `En este XML aparece con las claves ${claves.join(', ')} (mercancías ${ms.map((x) => x.renglon).join(', ')}).`,
          correccion: clasif[m.renglon - 1]?.aproximada || claves.some((c) => esHija(c, sugerida as string)) ? 'Usa la misma clave en todas.' : `Usa la misma clave en todas; la sugerida es ${sugerida}.`,
        });
      }
    }
  }

  return out;
}
