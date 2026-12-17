/** Consultas a c_MaterialPeligroso y c_TipoEmbalaje a través del worker. */
import { useEffect, useMemo, useState } from 'react';
import { useCatalogo, type CatalogoApi, type MaterialPeligroso } from '../../worker/index.ts';
import { filtrarEmbalajes, unirSinRepetir, type Embalaje } from './peligrosos.ts';

const MAX_RESULTADOS = 30;
const MAX_SUGERIDOS = 8;

interface Busqueda {
  /** Consulta a la que corresponde `lista` (para saber si sigue cargando). */
  consulta: string;
  lista: MaterialPeligroso[];
  error: boolean;
}

/**
 * Busca en c_MaterialPeligroso por nombre o número ONU (200 ms después de la
 * última tecla). Sin texto, sugiere materiales que coinciden con las palabras
 * del artículo (`terminos`), sin elegir ninguno.
 */
export function useBuscarMateriales(texto: string, terminos: readonly string[]) {
  const { api } = useCatalogo();
  const q = texto.trim();
  const claveTerminos = terminos.join('|');
  const consulta = q ? `q:${q}` : `t:${claveTerminos}`;
  const [busqueda, setBusqueda] = useState<Busqueda>({ consulta: '', lista: [], error: false });

  useEffect(() => {
    let vigente = true;
    const t = window.setTimeout(
      async () => {
        try {
          const lista = q
            ? await api.buscarPeligrosos(q, MAX_RESULTADOS)
            : unirSinRepetir(await Promise.all(claveTerminos.split('|').filter(Boolean).map((x) => api.buscarPeligrosos(x, MAX_SUGERIDOS))), MAX_SUGERIDOS);
          if (vigente) setBusqueda({ consulta, lista, error: false });
        } catch {
          if (vigente) setBusqueda({ consulta, lista: [], error: true });
        }
      },
      q ? 200 : 0,
    );
    return () => {
      vigente = false;
      window.clearTimeout(t);
    };
  }, [api, q, claveTerminos, consulta]);

  return { ...busqueda, cargando: busqueda.consulta !== consulta, sugeridos: !q };
}

let embalajes: Promise<[string, string][]> | null = null;

function cargarEmbalajes(api: CatalogoApi): Promise<[string, string][]> {
  if (!embalajes) {
    embalajes = api.peligrosos().then((d) => d.emb);
    embalajes.catch(() => {
      embalajes = null;
    });
  }
  return embalajes;
}

/** c_TipoEmbalaje completo (se pide una vez) filtrado por `texto`. */
export function useEmbalajes(texto: string) {
  const { api } = useCatalogo();
  const [estado, setEstado] = useState<{ lista: [string, string][] | null; error: boolean }>({ lista: null, error: false });

  useEffect(() => {
    let vigente = true;
    cargarEmbalajes(api).then(
      (lista) => vigente && setEstado({ lista, error: false }),
      () => vigente && setEstado({ lista: null, error: true }),
    );
    return () => {
      vigente = false;
    };
  }, [api]);

  const opciones: Embalaje[] = useMemo(() => (estado.lista ? filtrarEmbalajes(estado.lista, texto) : []), [estado.lista, texto]);
  return { opciones, cargando: !estado.lista && !estado.error, error: estado.error };
}
