import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { AlMontar } from './app/AlMontar.tsx';
import { memoria } from './features/clasificar/memoria.ts';
import { ID_CAMPO } from './features/clasificar/textos.ts';
import './index.css';
import { ToastProvider } from './ui/index.ts';
import { CatalogoProvider } from './worker/index.ts';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Falta el elemento #root');

// #root ya trae la portada pintada desde el build (scripts/paginas). React la sustituye en un solo
// paso, sin hidratar: así nunca hay diferencias por el tema, la pestaña o el historial guardados.
// Lo que se haya escrito antes de que cargara el JavaScript se conserva, junto con el foco.
const campo = document.getElementById(ID_CAMPO);
const teniaFoco = campo !== null && campo === document.activeElement;
if (campo instanceof HTMLInputElement && campo.value) memoria.texto = campo.value;

createRoot(raiz).render(
  <StrictMode>
    {/* reducedMotion="user": sin desplazamientos si el sistema pide reducir movimiento. */}
    <MotionConfig reducedMotion="user">
      <CatalogoProvider>
        <ToastProvider>
          <App />
          <AlMontar conFoco={teniaFoco} />
        </ToastProvider>
      </CatalogoProvider>
    </MotionConfig>
  </StrictMode>,
);
