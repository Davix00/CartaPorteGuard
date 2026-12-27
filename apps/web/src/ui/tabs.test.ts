/** Teclado y marcado accesible de los dos niveles de pestañas. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MODOS_ARTICULOS, SECCIONES } from '../app/pestanas.ts';
import { TabPanel, Tabs, type TabItem } from './Tabs.tsx';
import { pestanaConTecla } from './teclado.ts';

describe('teclado', () => {
  it.each([
    ['cuatro secciones', 4],
    ['dos modos', 2],
  ])('%s: flechas dan la vuelta; Inicio y Fin van a los extremos', (_, n) => {
    expect(pestanaConTecla('ArrowRight', 0, n)).toBe(1);
    expect(pestanaConTecla('ArrowRight', n - 1, n)).toBe(0);
    expect(pestanaConTecla('ArrowLeft', 0, n)).toBe(n - 1);
    expect(pestanaConTecla('Home', n - 1, n)).toBe(0);
    expect(pestanaConTecla('End', 0, n)).toBe(n - 1);
  });

  it('las demás teclas siguen su curso (Tab sale del menú, Enter y espacio pulsan el botón)', () => {
    for (const t of ['Tab', 'Enter', ' ', 'ArrowDown', 'ArrowUp', 'a']) expect(pestanaConTecla(t, 0, 3), t).toBeNull();
  });
});

describe('marcado', () => {
  const pintar = <K extends string>(items: readonly TabItem<K>[], value: K, variant?: 'secundaria') =>
    renderToStaticMarkup(createElement(Tabs<K>, { items, value, onChange: vi.fn(), label: 'Prueba', idPrefix: 'p', variant }));

  it.each([
    ['principal', pintar(SECCIONES, 'vehiculos'), 'vehiculos', 4],
    ['secundaria', pintar(MODOS_ARTICULOS, 'lista', 'secundaria'), 'lista', 2],
  ] as const)('%s: solo la activa está seleccionada y en el orden de tabulación', (_, html, activa, total) => {
    const botones = html.match(/<button[^>]*>/g)!;
    expect(html).toContain('role="tablist"');
    expect(botones).toHaveLength(total);
    for (const b of botones) {
      const es = b.includes(`id="p-tab-${activa}"`);
      expect(b).toContain('role="tab"');
      expect(b).toContain(`aria-selected="${es}"`);
      expect(b).toContain(`tabindex="${es ? 0 : -1}"`);
    }
    expect(html).toContain(`aria-controls="p-panel-${activa}"`);
  });

  it('el panel lleva el nombre de su pestaña; si contiene otro nivel, no es una parada de más', () => {
    const panel = (enfocable?: boolean) => renderToStaticMarkup(createElement(TabPanel, { id: 'x', idPrefix: 'p', enfocable, children: 'hola' }));
    expect(panel()).toContain('aria-labelledby="p-tab-x" tabindex="0"');
    expect(panel(false)).not.toContain('tabindex');
  });
});
