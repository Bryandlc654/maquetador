import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const container = document.getElementById('root') || document.getElementById('velocita-builder-root');
if (!container) {
  throw new Error("No se encontró el contenedor con ID 'root' o 'velocita-builder-root' para montar la aplicación React.");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
