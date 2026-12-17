import { describe, expect, it } from 'vitest';
import {
  CLAVE_HISTORIAL,
  MAX_HISTORIAL,
  agregarAlHistorial,
  guardarHistorial,
  leerHistorial,
  mismaBusqueda,
  type Almacen,
  type EntradaHistorial,
} from './historial.ts';

function memoria(inicial: Record<string, string> = {}): Almacen & { datos: Record<string, string> } {
  const datos = { ...inicial };
  return {
    datos,
    getItem: (k) => datos[k] ?? null,
    setItem: (k, v) => {
      datos[k] = v;
    },
    removeItem: (k) => {
      delete datos[k];
    },
  };
}

const roto: Almacen = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
  removeItem: () => {
    throw new Error('SecurityError');
  },
};

const entrada = (texto: string, clave = '25172003', fecha = 1): EntradaHistorial => ({ texto, clave, descripcion: 'Amortiguadores para camiones', compat: 99, fecha });

describe('historial', () => {
  it('agrega al inicio y mueve arriba una búsqueda repetida (sin importar mayúsculas, acentos ni espacios)', () => {
    let h = agregarAlHistorial([], entrada('AMORTIGUADOR DELANTERO'));
    h = agregarAlHistorial(h, entrada('FILTRO DE AIRE', '40161505', 2));
    h = agregarAlHistorial(h, entrada('  amortiguador   delantero ', '25172011', 3));
    expect(h.map((e) => [e.texto, e.clave])).toEqual([
      ['amortiguador delantero', '25172011'],
      ['FILTRO DE AIRE', '40161505'],
    ]);
  });

  it(`guarda a lo más ${MAX_HISTORIAL} búsquedas`, () => {
    let h: EntradaHistorial[] = [];
    for (let i = 0; i < 12; i++) h = agregarAlHistorial(h, entrada(`ARTICULO ${i}`, '1', i));
    expect(h).toHaveLength(MAX_HISTORIAL);
    expect(h[0]?.texto).toBe('ARTICULO 11');
  });

  it('ignora textos vacíos', () => {
    expect(agregarAlHistorial([entrada('A B')], entrada('   '))).toHaveLength(1);
  });

  it('mismaBusqueda compara sin acentos ni mayúsculas', () => {
    expect(mismaBusqueda('Suspensión', 'SUSPENSION')).toBe(true);
    expect(mismaBusqueda('balata', 'balero')).toBe(false);
  });

  it('lee y guarda en el almacenamiento', () => {
    const a = memoria();
    expect(guardarHistorial(a, [entrada('BALATA')])).toBe(true);
    expect(leerHistorial(a).map((e) => e.texto)).toEqual(['BALATA']);
    expect(guardarHistorial(a, [])).toBe(true);
    expect(a.datos[CLAVE_HISTORIAL]).toBeUndefined();
  });

  it('descarta datos dañados o con forma incorrecta', () => {
    expect(leerHistorial(memoria({ [CLAVE_HISTORIAL]: '{no es json' }))).toEqual([]);
    expect(leerHistorial(memoria({ [CLAVE_HISTORIAL]: '{"a":1}' }))).toEqual([]);
    const mezcla = JSON.stringify([entrada('BALATA'), { texto: 'X' }, null, 5, entrada('')]);
    expect(leerHistorial(memoria({ [CLAVE_HISTORIAL]: mezcla })).map((e) => e.texto)).toEqual(['BALATA']);
  });

  it('sin almacenamiento o si el navegador lo bloquea, no truena', () => {
    expect(leerHistorial(null)).toEqual([]);
    expect(guardarHistorial(null, [entrada('A')])).toBe(false);
    expect(leerHistorial(roto)).toEqual([]);
    expect(guardarHistorial(roto, [entrada('A')])).toBe(false);
    expect(guardarHistorial(roto, [])).toBe(false);
  });
});
