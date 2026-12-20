import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { crearCargador, ErrorCargaExcel, MENSAJE_CARGA_EXCEL, mensajeExcel } from './sheetjs.ts';

describe('carga de SheetJS bajo demanda', () => {
  it('descarga una sola vez, aunque se pida varias veces a la vez', async () => {
    let llamadas = 0;
    const cargar = crearCargador(async () => ({ n: ++llamadas }));
    const [a, b] = await Promise.all([cargar(), cargar()]);
    expect(a).toBe(b);
    await expect(cargar()).resolves.toBe(a);
    expect(llamadas).toBe(1);
  });

  it('sin red lanza un error claro y el siguiente intento vuelve a descargar', async () => {
    let llamadas = 0;
    const sinRed = new TypeError('Failed to fetch dynamically imported module');
    const cargar = crearCargador(async () => {
      if (++llamadas === 1) throw sinRed;
      return 'sheetjs';
    });
    const error = await cargar().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorCargaExcel);
    expect(error).toMatchObject({ message: MENSAJE_CARGA_EXCEL, cause: sinRed });
    await expect(cargar()).resolves.toBe('sheetjs');
    expect(llamadas).toBe(2);
  });

  it('el mensaje distingue la descarga fallida de un archivo que no se pudo leer', () => {
    expect(mensajeExcel(new ErrorCargaExcel(new Error('offline')), 'No pudimos leer el archivo.')).toBe(MENSAJE_CARGA_EXCEL);
    expect(mensajeExcel(new Error('archivo dañado'), 'No pudimos leer el archivo.')).toBe('No pudimos leer el archivo.');
  });

  it('solo app/sheetjs.ts importa xlsx en tiempo de ejecución (el JS inicial y el worker no la incluyen)', () => {
    const src = fileURLToPath(new URL('..', import.meta.url));
    const archivos = (readdirSync(src, { recursive: true }) as string[])
      .map((f) => f.replace(/\\/g, '/'))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const conXlsx = archivos.filter((f) => {
      const codigo = readFileSync(join(src, f), 'utf8');
      // `import … from 'xlsx'` sin `type`, o `import('xlsx')`.
      return /^\s*import\s+(?!type\s)[^;]*?\sfrom\s+['"]xlsx['"]/m.test(codigo) || /import\(\s*['"]xlsx['"]\s*\)/.test(codigo);
    });
    expect(archivos.length).toBeGreaterThan(50);
    expect(conXlsx).toEqual(['app/sheetjs.ts']);
  });
});
