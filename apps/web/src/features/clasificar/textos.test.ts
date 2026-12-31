import { describe, expect, it } from 'vitest';
import { etiquetaUsar, USAR_ESTA } from './textos.ts';

describe('botón «Usar esta»', () => {
  it('su nombre accesible empieza con el texto visible y dice qué clave usa', () => {
    const etiqueta = etiquetaUsar('25172003', 'Amortiguadores de camiones');
    expect(etiqueta.startsWith(USAR_ESTA)).toBe(true);
    expect(etiqueta).toContain('25172003, Amortiguadores de camiones');
  });
});
