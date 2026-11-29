import { Image as ImageIcon, Upload } from "lucide-react";
import { useWpMedia } from "../../hooks/useWpMedia";
import { PageElement } from "../../types";
import { __ } from "../../i18n";
import { HotspotItemsPanel } from "./HotspotItemsPanel";

/** P1-19 cierre: imagen + lista de puntos del Hotspot. */
export function HotspotPanel({
  element,
  updateContent,
}: {
  element: PageElement;
  updateContent: (content: Partial<PageElement["content"]>) => void;
}) {
  const openMedia = useWpMedia((url) => updateContent({ imageUrl: url }));
  const imageUrl = element.content.imageUrl || "";
  const imageAlt = element.content.imageAlt || "";
  const previewUrl = /^(javascript|vbscript):/i.test(imageUrl.trim()) ? "" : imageUrl;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={`vb-hotspot-image-${element.id}`} className="vbe-label">
          {__("Imagen")}
        </label>
        <div className="flex gap-1">
          <input
            id={`vb-hotspot-image-${element.id}`}
            type="text"
            value={imageUrl}
            onChange={(event) => updateContent({ imageUrl: event.target.value })}
            placeholder={__("URL o subir archivo...")}
            className="vbe-field flex-1 font-mono"
          />
          <button type="button" onClick={openMedia} className="vbe-btn vbe-btn-primary shrink-0">
            <Upload aria-hidden="true" className="h-3 w-3" />
            {__("Subir")}
          </button>
        </div>
        {previewUrl ? (
          <div className="mt-2 overflow-hidden rounded-lg border border-slate-200">
            <img src={previewUrl} alt="" className="h-32 w-full object-cover" />
          </div>
        ) : (
          <div className="mt-2 flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-[10px] text-slate-500">
            <ImageIcon aria-hidden="true" className="me-1 h-4 w-4" />
            {__("Sin imagen seleccionada")}
          </div>
        )}
        {!previewUrl && (
          <p className="vbe-help mt-1">
            {__("El lienzo muestra una imagen de ejemplo hasta que añadas la tuya.")}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`vb-hotspot-alt-${element.id}`} className="vbe-label">
          {__("Texto alternativo")}
        </label>
        <input
          id={`vb-hotspot-alt-${element.id}`}
          type="text"
          value={imageAlt}
          onChange={(event) => updateContent({ imageAlt: event.target.value })}
          placeholder={__("Describe la imagen")}
          className="vbe-field"
        />
      </div>

      <HotspotItemsPanel
        items={element.content.items || []}
        onChange={(items) => updateContent({ items })}
      />
    </div>
  );
}
