import { notify, notifyWarning } from "../utils/notify";

export interface WpMediaOptions {
  type?: string;
  title?: string;
  button?: string;
  accept?: string;
}

/**
 * Abre el selector de medios de WordPress y entrega URL + id del adjunto.
 *
 * Contrato importante: nunca se guardan imagenes en base64. El editor solo
 * persiste la URL publica y el id del adjunto; si `wp.media` no esta
 * disponible (o el usuario no puede subir archivos) se avisa y no se inserta
 * nada, en lugar de generar un `data:` URI que infle el payload.
 */
export function useWpMedia(
  onSelect: (url: string, alt?: string, id?: number) => void,
  options: WpMediaOptions = {},
) {
  const openMedia = () => {
    if (typeof window === "undefined") return;

    const wpConfig = (window as any).velocita_wp_config;
    if (wpConfig && wpConfig.media_can_upload === false) {
      notifyWarning(
        "No tienes permiso para subir archivos a la biblioteca de medios. Pide acceso de subida o usa una imagen ya publicada.",
      );
      return;
    }

    const wp = (window as any).wp;
    if (!wp?.media || typeof wp.media !== "function") {
      notifyWarning(
        "El selector de medios de WordPress no está disponible. Recarga la página del editor o pega la URL de la imagen manualmente.",
      );
      return;
    }

    const frame = wp.media({
      title: options.title || "Seleccionar imagen",
      button: { text: options.button || "Usar imagen" },
      library: options.type ? { type: options.type } : undefined,
      multiple: false,
    });
    frame.on("select", () => {
      const selection = frame.state().get("selection");
      const attachment = selection?.first?.()?.toJSON?.();
      if (!attachment?.url) {
        notify("El archivo seleccionado no tiene una URL válida.", "error");
        return;
      }
      onSelect(attachment.url, attachment.alt || attachment.title || "", attachment.id);
    });
    frame.open();
  };
  return openMedia;
}
