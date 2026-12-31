/** Lo que se ve con un producto sin clave propia y con una descripción demasiado general. */
import type { EntradaDiccionario, FilaCatalogo } from '@ccp/engine';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ToastProvider } from '../../ui/index.ts';
import { ServicioCatalogo } from '../../worker/servicio.ts';
import { AvisoProducto, DescripcionMuyGeneral } from './Conocido.tsx';
import { otrasClaves } from './textos.ts';

const leer = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../../public/data/${f}`, import.meta.url), 'utf8')) as T;
const servicio = new ServicioCatalogo(leer<FilaCatalogo[]>('catalogo.json'), leer<EntradaDiccionario[]>('diccionario.json'));
const nada = () => {};

function general(texto: string): string {
  const { general: g, producto } = servicio.classify(texto);
  if (!g) throw new Error(`«${texto}» no salió general`);
  return renderToStaticMarkup(createElement(ToastProvider, null, createElement(DescripcionMuyGeneral, { texto, general: g, producto, onUso: nada, onElegir: nada, onProbar: nada })));
}

describe('descripción demasiado general', () => {
  it('producto conocido: qué es, cómo escribirlo y claves con su porqué', () => {
    const html = general('GOMITAS PARA MANITA');
    expect(html).toContain('Descripción demasiado general');
    expect(html).toContain('empaque de hule para conexión de aire de freno');
    expect(html).toContain('Clasificar así');
    expect(html).toContain('31181700');
    expect(html).not.toContain('Ejemplo de otro producto');
  });

  it('algo coincide: ofrece los usos con nombres normales', () => {
    const html = general('GOMITAS');
    for (const uso of ['Pieza de vehículo', 'Empaque o sello', 'Dulces y chocolates']) expect(html).toContain(uso);
    expect(html).toContain('Ejemplo de otro producto');
  });

  it('nada coincide: guía fija, sin claves', () => {
    const html = general('ZORBITRAN 3000');
    expect(html).toContain('El catálogo del SAT no conoce «zorbitran».');
    expect(html).toContain('Ejemplo de otro producto');
    expect(html).toContain('reportarlo');
    expect(html).not.toMatch(/\d{8}/);
  });

  it('al elegir un uso, la lista trae solo claves de ese uso', () => {
    const uso = servicio.classify('GOMITAS').general?.usos.find((u) => u.nombre === 'Dulces y chocolates');
    const r = servicio.classify('GOMITAS', { uso: uso?.nombre ?? '', forzar: uso?.claves.map((c) => c.code) ?? [] });
    expect(r.general).toBeUndefined();
    expect(r.list.map((c) => c.code.slice(0, 4))).toEqual(r.list.map(() => '5016'));
    expect(r.list.length).toBeGreaterThan(0);
  });
});

describe('aviso de producto', () => {
  const aviso = (texto: string) => {
    const r = servicio.classify(texto);
    return renderToStaticMarkup(createElement(AvisoProducto, { producto: r.producto, aproximada: !!r.aproximada, enUso: r.list[0]?.code ?? '', onElegir: nada }));
  };
  it('AdBlue: aproximada, con las dos claves y por qué', () => {
    const html = aviso('ADBLUE');
    expect(html).toContain('Clave aproximada');
    expect(html).toContain('Solución de urea al 32.5 %');
    expect(html).toContain('Por lo que contiene');
    expect(html).toContain('Por su uso');
    expect(html).toContain('25173700');
  });
  it('las claves del recuadro no se repiten en «Otras claves posibles»', () => {
    const r = servicio.classify('ADBLUE PORRON 20 L');
    const recuadro = r.producto?.claves.map((c) => c.clave) ?? [];
    expect(recuadro.length).toBeGreaterThan(1);
    expect(r.list.filter((c) => recuadro.includes(c.code)).length).toBeGreaterThan(1);
    for (const principal of [recuadro[0], recuadro[1], r.list.at(-1)?.code]) expect(otrasClaves(r, principal ?? '').filter((c) => recuadro.includes(c.code) || c.code === principal)).toEqual([]);
    const balata = servicio.classify('BALATA');
    expect(otrasClaves(balata, balata.list[0]?.code ?? '')).toEqual(balata.list.slice(1));
  });
  it('un producto con clave propia solo dice qué es; uno común, nada', () => {
    expect(aviso('AFLOJATODO')).toContain('Qué es');
    expect(aviso('AFLOJATODO')).not.toContain('aproximada');
    expect(aviso('BALATA')).toBe('');
  });
});
