import React from "react";
import { ELEMENTS_KEY_PREFIX, PAGES_STATE_KEY } from "../utils/autosave";

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
  componentStack: string;
}

function readLocalBackup(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = window.localStorage;
    const pagesState = storage.getItem(PAGES_STATE_KEY);
    const elements: Record<string, string> = {};
    const editorBackups: Record<string, string> = {};
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key) continue;
      if (key.startsWith(ELEMENTS_KEY_PREFIX)) {
        elements[key] = storage.getItem(key) || "";
      } else if (key.startsWith("velocita-backup:")) {
        editorBackups[key] = storage.getItem(key) || "";
      }
    }
    if (!pagesState && Object.keys(elements).length === 0 && Object.keys(editorBackups).length === 0) return null;
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        pagesState: pagesState ? JSON.parse(pagesState) : null,
        elements,
        editorBackups,
      },
      null,
      2,
    );
  } catch {
    return null;
  }
}

/**
 * Red de seguridad del editor: si un componente lanza durante el render se
 * muestra una pantalla de recuperación en lugar de dejar el admin en blanco.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null, componentStack: "" };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // El proyecto no instala @types/react: se accede a la API de clase de
    // forma laxa para no depender de la inferencia del paquete JS.
    (this as any).setState({ componentStack: info.componentStack || "" });
    console.error("[Velocity] Error de render en el editor:", error, info.componentStack);
  }

  private handleReload = () => {
    if (typeof window !== "undefined") window.location.reload();
  };

  private handleDownloadBackup = () => {
    try {
      const raw = readLocalBackup();
      if (!raw) return;
      const blob = new Blob([raw], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "velocita-backup.json";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.warn("[Velocity] No se pudo exportar el backup local:", error);
    }
  };

  render() {
    const { error, componentStack } = this.state;
    if (!error) return (this as any).props.children;

    const backupAvailable = !!readLocalBackup();
    const technical = [
      error.name ? `${error.name}: ${error.message}` : error.message,
      error.stack || "",
      componentStack || "",
    ]
      .filter(Boolean)
      .join("\n\n");

    return (
      <div className="vbe-errorboundary" role="alert" aria-live="assertive">
        <div className="vbe-errorboundary__card">
          <span className="vbe-errorboundary__badge">Velocity Builder</span>
          <h1>El editor se ha detenido</h1>
          <p>
            Se produjo un error inesperado al dibujar la interfaz. Tus cambios
            guardados no se han modificado; recarga para volver a abrir el
            editor.
          </p>
          <div className="vbe-errorboundary__actions">
            <button type="button" className="vbe-errorboundary__primary" onClick={this.handleReload}>
              Recargar
            </button>
            {backupAvailable && (
              <button type="button" className="vbe-errorboundary__secondary" onClick={this.handleDownloadBackup}>
                Descargar backup local
              </button>
            )}
          </div>
          {backupAvailable && (
            <p className="vbe-errorboundary__hint">
              Hay un backup local disponible. Descargalo antes de recargar si
              necesitas conservar una copia.
            </p>
          )}
          <details className="vbe-errorboundary__details">
            <summary>Detalles tecnicos</summary>
            <pre>{technical}</pre>
          </details>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
