/** Regla única de presentación: «Confirmada por ti» solo para la misma descripción. Datos inventados. */
import { Clasificador, empatadas, IndiceConfirmaciones, type EntradaDiccionario, type FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ToastProvider } from '../../ui/index.ts';
import { ResultadoPrincipal } from '../clasificar/ResultadoPrincipal.tsx';
import { esIdentica, lineaConfirmacion, presentar } from './presentacion.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const motor = new Clasificador(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));

const CONFIRMADA = 'AMORTIGUADOR DELANTERO PARA CAMION';
const indice = () => {
  const ix = new IndiceConfirmaciones(motor);
  ix.fijar(CONFIRMADA, '25172011', 1);
  return ix;
};

describe('presentar una confirmación', () => {
  it('misma descripción (solo cambian mayúsculas, acentos o espacios) → idéntica', () => {
    const r = motor.classify('amortiguador  delantero para camión', 8, undefined, indice());
    expect(esIdentica(r.confirmada)).toBe(true);
    expect(presentar(r.list[0]?.confirmacion)).toEqual({ clase: 'identica', descripcion: CONFIRMADA });
  });

  it('otra descripción que se lee como la misma pieza (TRASERO por DELANTERO) → la clave aplica, pero no es «Confirmada por ti»', () => {
    const r = motor.classify('AMORTIGUADOR TRASERO PARA CAMION', 8, undefined, indice());
    expect(r.list[0]?.code).toBe('25172011');
    expect(esIdentica(r.confirmada)).toBe(false);
    const p = presentar(r.list[0]?.confirmacion);
    expect(p).toEqual({ clase: 'misma-pieza', descripcion: CONFIRMADA });
    const linea = lineaConfirmacion(p!);
    expect(linea).toContain(`Parecida a una que confirmaste: «${CONFIRMADA}»`);
    expect(linea).toContain('se lee como la misma pieza');
    expect(linea).not.toMatch(/números|marcas|medidas/);
  });

  it('un número de parte de más tampoco es la misma descripción', () => {
    const r = motor.classify(`${CONFIRMADA} 4421`, 8, undefined, indice());
    expect(presentar(r.list[0]?.confirmacion)?.clase).toBe('misma-pieza');
  });

  it('parecida por palabras en común: con su porcentaje', () => {
    const ix = new IndiceConfirmaciones(motor);
    ix.fijar('GUANTE DE NITRILO REFORZADO', '46181504', 1);
    const r = motor.classify('GUANTE DE NITRILO', 8, undefined, ix);
    const p = presentar(r.list[0]?.confirmacion);
    expect(p?.clase).toBe('parecida');
    expect(lineaConfirmacion(p!)).toBe('Parecida a una que confirmaste: «GUANTE DE NITRILO REFORZADO» (67 % de palabras en común), por eso sube.');
    expect(presentar(undefined)).toBeNull();
  });
});

describe('ResultadoPrincipal con confirmaciones', () => {
  const pintar = (descripcion: string) => {
    const r = motor.classify(descripcion, 8, undefined, indice());
    const c = r.list[0];
    if (!c) throw new Error('sin candidata');
    return renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(ResultadoPrincipal, {
          texto: descripcion,
          candidato: c,
          sugerida: c,
          empatadas: empatadas(r.list),
          pieza: 'amortiguador',
          diccionario: r.dict,
          correcciones: [],
          confirmadaIgnorada: r.confirmadaIgnorada,
          guardando: false,
          onVolverSugerida: () => {},
          onElegir: () => {},
          onCopiar: () => {},
          onConfirmar: () => {},
          onQuitarConfirmacion: () => {},
        }),
      ),
    );
  };

  it('misma descripción: «Clave que confirmaste», «Confirmada por ti» y «Quitar confirmación»', () => {
    const html = pintar('Amortiguador delantero para camión');
    expect(html).toContain('Clave que confirmaste');
    expect(html).toContain('Confirmada por ti');
    expect(html).toContain('Quitar confirmación');
    expect(html).not.toContain('Parecida a una que confirmaste');
  });

  it('otra descripción que se lee igual: clave sugerida, parecida y «Confirmar esta clave»', () => {
    const html = pintar('AMORTIGUADOR TRASERO PARA CAMION');
    expect(html).toContain('25172011');
    expect(html).toContain('Clave sugerida');
    expect(html).not.toContain('Clave que confirmaste');
    expect(html).not.toContain('Confirmada por ti');
    expect(html).not.toContain('Quitar confirmación');
    expect(html).toContain('Confirmar esta clave');
    expect(html).toContain('Parecida a una que confirmaste');
    expect(html).toContain('se lee como la misma pieza');
    expect(html).not.toMatch(/otros números, marcas o medidas/);
  });
});
