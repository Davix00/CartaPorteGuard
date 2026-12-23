import type { DatosAutotransporte } from '@ccp/engine';
import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { aplicarTema, leerPreferencia, resolverTema } from '../../app/tema.ts';
import '../../index.css';
import { ToastProvider } from '../../ui/index.ts';
import { PaginaMaqueta } from './PaginaMaqueta.tsx';

// Entrada de /maqueta-vehiculo.html. `npm run build` no la incluye: el sitio publicado solo parte de index.html.
aplicarTema(resolverTema(leerPreferencia()));
const respuesta = await fetch('./data/autotransporte.json');
const catalogo = (await respuesta.json()) as DatosAutotransporte;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <PaginaMaqueta catalogo={catalogo} inicial={new URLSearchParams(window.location.search).get('ejemplo')} />
      </ToastProvider>
    </MotionConfig>
  </StrictMode>,
);
