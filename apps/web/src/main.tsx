import { MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';
import { ToastProvider } from './ui/index.ts';
import { CatalogoProvider } from './worker/index.ts';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Falta el elemento #root');

createRoot(raiz).render(
  <StrictMode>
    {/* reducedMotion="user": sin desplazamientos si el sistema pide reducir movimiento. */}
    <MotionConfig reducedMotion="user">
      <CatalogoProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </CatalogoProvider>
    </MotionConfig>
  </StrictMode>,
);
