import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotifyHost } from './utils/notify';
import { DialogHost } from './components/ui/DialogHost';
import './index.css';
import './editor-theme.css';
import { initEditorTheme } from './hooks/useEditorTheme';

// El registro de componentes queda reservado a plugins de terceros. Los
// widgets nativos se renderizan en Canvas (un unico sistema).

// API de plugins para terceros. El plugin demo no se carga en produccion.
import './core/plugins/PluginManager';
import { hydrateThemeFromConfig } from './store/themeStore';
import { hydrateClassesFromConfig } from './store/classesStore';
import { hydrateVariablesFromConfig } from './store/variablesStore';
import { hydrateComponentsFromConfig } from './store/componentsStore';
import { hydrateGlobalsFromConfig } from './store/globalsStore';
import { hydrateTemplatesFromConfig } from './store/templatesStore';
import { hydrateLoopItemsFromConfig } from './store/loopItemsStore';
import { hydrateWidgetVisibilityFromConfig } from './store/widgetVisibilityStore';

hydrateThemeFromConfig();
hydrateClassesFromConfig();
hydrateVariablesFromConfig();
hydrateComponentsFromConfig();
hydrateGlobalsFromConfig();
hydrateTemplatesFromConfig();
hydrateLoopItemsFromConfig();
hydrateWidgetVisibilityFromConfig();

// Aplica el tema del editor antes del primer paint (sin FOUC).
initEditorTheme();

const container = document.getElementById('root') || document.getElementById('velocity-builder-root');
if (!container) {
  throw new Error("No se encontró el contenedor con ID 'root' o 'velocity-builder-root' para montar la aplicación React.");
}

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <NotifyHost />
    <DialogHost />
  </StrictMode>,
);
