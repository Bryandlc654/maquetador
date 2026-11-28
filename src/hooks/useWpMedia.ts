export interface WpMediaOptions {
  type?: string;
  title?: string;
  button?: string;
  accept?: string;
}

export function useWpMedia(
  onSelect: (url: string, alt?: string, id?: number) => void,
  options: WpMediaOptions = {},
) {
  const openMedia = () => {
    if (typeof window === "undefined" || !(window as any).wp?.media) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = options.accept || (options.type === "video" ? "video/*" : "image/*");
      input.onchange = (e: any) => {
        const file = e.target.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => onSelect(ev.target?.result as string, file.name);
          reader.readAsDataURL(file);
        }
      };
      input.click();
      return;
    }
    const wp = (window as any).wp;
    const frame = wp.media({
      title: options.title || "Seleccionar imagen",
      button: { text: options.button || "Usar imagen" },
      library: options.type ? { type: options.type } : undefined,
      multiple: false,
    });
    frame.on("select", () => {
      const attachment = frame.state().get("selection").first().toJSON();
      onSelect(attachment.url, attachment.alt || attachment.title || "", attachment.id);
    });
    frame.open();
  };
  return openMedia;
}
