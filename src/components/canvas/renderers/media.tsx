/**
 * Media — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext, safeWidgetUrl } from "./shared";
import { soundcloudEmbedUrl, normalizeSoundcloudHeight } from "../../../utils/soundcloud";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const mediaTypes: readonly ElementType[] = [
  ElementType.IMAGE,
  ElementType.VIDEO,
  ElementType.AUDIO,
  ElementType.GALLERY,
  ElementType.CAROUSEL,
  ElementType.IMAGE_SLIDER,
  ElementType.GOOGLE_MAPS,
  ElementType.HOTSPOT,
  ElementType.SOUNDCLOUD,
];

export function renderMediaWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { RenderElement, activeElement, calcInsertIndex, carouselIndex, depth, device, dragOverId, editingId, element, hasCopiedStyle, inlineStyle, innerInlineStyle, onAddElement, onContextMenu, onCopyStyle, onDeleteElement, onDrop, onDuplicateElement, onMoveElement, onMoveElementTo, onPasteStyle, onSelectElement, onUpdateElement, readOnly, s, selectedIds, setCarouselIndex, setDragOverId, setEditingId, setSliderIndex, sliderIndex, wpMetaSimulation } = ctx;

  switch (element.type) {
    case ElementType.IMAGE:
      return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}><img src={element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800"} alt={element.content.alt || "Velocity optimized image"} loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: s.objectFit || "cover", width: s.width || "100%", height: s.height || "auto", maxHeight: "400px", borderRadius: (innerInlineStyle as any).borderRadius || s.borderRadius || "12px" }} /></div>;
    case ElementType.VIDEO:
      return <div style={{ ...inlineStyle, textAlign: s.textAlign || "center" } as React.CSSProperties}>{element.content.url ? <div style={{ position: "relative", paddingBottom: "56.25%", height: 0, overflow: "hidden", borderRadius: s.borderRadius || "12px" }}><video src={element.content.url} controls style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", borderRadius: s.borderRadius || "12px" }} /></div> : <div style={{ background: "#f1f5f9", borderRadius: "12px", padding: "40px", textAlign: "center", color: "#94a3b8", fontSize: "12px" }}>{__("Video URL no proporcionada")}</div>}</div>;
    case ElementType.GOOGLE_MAPS:
      return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#f1f5f9" } as React.CSSProperties}><span style={{ color: "#94a3b8", fontSize: "14px" }}>{element.content.url ? "Mapa" : "Ingresa la URL del mapa"}</span></div>;
    case ElementType.AUDIO:
      return <div style={inlineStyle as React.CSSProperties}>{element.content.url ? <audio src={element.content.url} controls style={{ width: "100%", borderRadius: s.borderRadius || "8px" }} /> : <div style={{ backgroundColor: "#f1f5f9", borderRadius: "8px", padding: "24px", textAlign: "center", color: "#94a3b8", fontSize: "12px" }}>{__("URL de audio no proporcionada")}</div>}</div>;
    case ElementType.GALLERY:
      const images = (element.content.text || "https://images.unsplash.com/photo-1,https://images.unsplash.com/photo-2,https://images.unsplash.com/photo-3").split(",");
      return <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: s.gap || "12px" } as React.CSSProperties}>{images.map((url, i) => <div key={i} style={{ borderRadius: s.borderRadius || "8px", overflow: "hidden", aspectRatio: "4/3", backgroundColor: "#e2e8f0" }}><img src={url.trim() || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=400"} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} loading="lazy" /></div>)}</div>;
    case ElementType.CAROUSEL: {
      const slides = element.children || [];
      const currentIndex = Math.min(carouselIndex, Math.max(0, slides.length - 1));
      return (
        <div style={{ ...inlineStyle, position: "relative", overflow: "hidden", minHeight: "200px" } as React.CSSProperties}>
          {slides.length > 0 ? (
            <>
              <div style={{ display: "flex", transition: "transform 0.3s ease", transform: `translateX(-${currentIndex * 100}%)` }}>
                {slides.map((slide, i) => (
                  <div key={slide.id} style={{ minWidth: "100%", flexShrink: 0 }}>
                    <RenderElement element={slide} depth={depth + 1} activeElement={activeElement} selectedIds={selectedIds}
                      onSelectElement={onSelectElement} onUpdateElement={onUpdateElement} onDeleteElement={onDeleteElement}
                      onDuplicateElement={onDuplicateElement}
                      onMoveElement={onMoveElement} onMoveElementTo={onMoveElementTo} onContextMenu={onContextMenu} editingId={editingId} setEditingId={setEditingId}
                      wpMetaSimulation={wpMetaSimulation} dragOverId={dragOverId} setDragOverId={setDragOverId}
                      onDrop={onDrop} onAddElement={onAddElement} calcInsertIndex={calcInsertIndex}
                  onCopyStyle={onCopyStyle} onPasteStyle={onPasteStyle} hasCopiedStyle={hasCopiedStyle} device={device} readOnly={readOnly && !element.content.componentSlot} />
                  </div>
                ))}
              </div>
              {slides.length > 1 && (
                <>
                  <button onClick={(e) => { e.stopPropagation(); setCarouselIndex((i) => (i - 1 + slides.length) % slides.length); }}
                    style={{ position: "absolute", left: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "rgba(0,0,0,0.4)", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", zIndex: 10 }}>‹</button>
                  <button onClick={(e) => { e.stopPropagation(); setCarouselIndex((i) => (i + 1) % slides.length); }}
                    style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "rgba(0,0,0,0.4)", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", zIndex: 10 }}>›</button>
                  <div style={{ position: "absolute", bottom: "8px", left: "50%", transform: "translateX(-50%)", display: "flex", gap: "6px", zIndex: 10 }}>
                    {slides.map((_, i) => (
                      <button key={i} onClick={(e) => { e.stopPropagation(); setCarouselIndex(i); }}
                        style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: i === currentIndex ? "#6366f1" : "rgba(255,255,255,0.6)", border: "none", cursor: "pointer", padding: 0, transition: "background 0.2s" }} />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <div style={{ padding: "40px", textAlign: "center", border: "2px dashed #cbd5e1", borderRadius: "12px", minHeight: "150px", display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8", fontSize: "12px" }}>
              {__("Agrega elementos dentro del carrusel desde el panel de estructura. Arrastra widgets aqui.")}
            </div>
          )}
        </div>
      );
    }
    case ElementType.IMAGE_SLIDER: {
      const rawImages = (element.content.text || "").split(",").map((item) => item.trim()).filter(Boolean);
      const sliderImages = rawImages.length ? rawImages : [element.content.url || "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800", "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800"];
      const safeIndex = Math.min(sliderIndex, sliderImages.length - 1);
      return (
        <div className="vb-image-slider" style={{ ...inlineStyle, position: "relative", overflow: "hidden", borderRadius: s.borderRadius || "12px" } as React.CSSProperties}>
          <div style={{ display: "flex", transition: "transform .3s ease", transform: `translateX(-${safeIndex * 100}%)` }}>
            {sliderImages.map((image, index) => (
              <div key={index} style={{ minWidth: "100%", flexShrink: 0 }}>
                <img src={image} alt={element.content.alt || "Slider"} style={{ width: "100%", height: "auto", display: "block" }} />
              </div>
            ))}
          </div>
          {sliderImages.length > 1 && (
            <>
              <button type="button" onClick={(event) => { event.stopPropagation(); setSliderIndex((value) => (value - 1 + sliderImages.length) % sliderImages.length); }} style={{ position: "absolute", left: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", border: "none", background: "rgba(15,23,42,.45)", color: "#fff", cursor: "pointer", zIndex: 5 }}>‹</button>
              <button type="button" onClick={(event) => { event.stopPropagation(); setSliderIndex((value) => (value + 1) % sliderImages.length); }} style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", width: "32px", height: "32px", borderRadius: "50%", border: "none", background: "rgba(15,23,42,.45)", color: "#fff", cursor: "pointer", zIndex: 5 }}>›</button>
              <div style={{ position: "absolute", bottom: "10px", left: "50%", transform: "translateX(-50%)", display: "flex", gap: "6px", zIndex: 5 }}>
                {sliderImages.map((_, index) => (
                  <button key={index} type="button" onClick={(event) => { event.stopPropagation(); setSliderIndex(index); }} style={{ width: "8px", height: "8px", borderRadius: "50%", border: "none", padding: 0, cursor: "pointer", background: index === safeIndex ? "#fff" : "rgba(255,255,255,.45)" }} />
                ))}
              </div>
            </>
          )}
        </div>
      );
    }
    case ElementType.HOTSPOT: {
      const defaults = {
        imageUrl: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=1200&q=80",
        imageAlt: "Espacio de trabajo",
        items: [
          { x: 25, y: 30, label: "Wi-Fi", text: "Red de alta velocidad incluida." },
          { x: 60, y: 45, label: "Cafeteria", text: "Bebidas y snacks durante todo el dia." },
          { x: 75, y: 70, label: "Terraza", text: "Zona exterior para reuniones informales." },
        ],
      };
      const image = element.content.imageUrl === undefined
        ? defaults.imageUrl
        : safeWidgetUrl(element.content.imageUrl);
      const imageAlt = element.content.imageAlt !== undefined ? element.content.imageAlt : defaults.imageAlt;
      const items = element.content.items?.length ? element.content.items : defaults.items;
      const position = (value: unknown, fallback = 50) => {
        const number = Number(value);
        return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : fallback;
      };
      return (
        <figure className="vb-hotspot" style={{ ...inlineStyle, margin: 0 } as React.CSSProperties}>
          {image ? (
            <div style={{ position: "relative" }}>
              <img src={image} alt={imageAlt} style={{ display: "block", width: "100%", height: "auto", borderRadius: "12px" }} />
              {items.map((item, index) => {
                const x = position(item.x, 50);
                const y = position(item.y, 50);
                const label = item.label || `${__("Punto")} ${index + 1}`;
                return (
                  <span
                    key={item.id || index}
                    role="img"
                    aria-label={label}
                    title={label}
                    style={{
                      position: "absolute",
                      left: `${x}%`,
                      top: `${y}%`,
                      transform: "translate(-50%, -50%)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "28px",
                      height: "28px",
                      borderRadius: "50%",
                      background: "#4f46e5",
                      border: "2px solid #fff",
                      boxShadow: "0 2px 8px rgba(15,23,42,.28)",
                      color: "#fff",
                      fontSize: "11px",
                      fontWeight: 800,
                    }}
                  >
                    {index + 1}
                  </span>
                );
              })}
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "200px", padding: "16px", border: "1px dashed #cbd5e1", borderRadius: "12px", background: "#f8fafc", color: "#64748b", fontSize: "12px", textAlign: "center" }}>
              {__("Sin imagen seleccionada")}
            </div>
          )}
          {image && (
            <figcaption style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" }}>
              {items.map((item, index) => (
                <span key={item.id || index} style={{ borderRadius: "999px", background: "#eef2ff", color: "#4338ca", padding: "2px 8px", fontSize: "10px", fontWeight: 600 }}>
                  {index + 1}. {item.label || `${__("Punto")} ${index + 1}`}
                </span>
              ))}
            </figcaption>
          )}
        </figure>
      );
    }
    case ElementType.SOUNDCLOUD: {
      const url = (element.content.url || "").trim();
      const embed = soundcloudEmbedUrl(url, element.content.color || "");
      const height = normalizeSoundcloudHeight(element.content.height);
      return (
        <div
          className="vb-soundcloud"
          style={{
            ...inlineStyle,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            padding: "16px",
            border: "1px dashed #cbd5e1",
            borderRadius: "12px",
            background: "#f8fafc",
          } as React.CSSProperties}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
            <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", flexShrink: 0, borderRadius: "50%", background: "#ff5500", color: "#fff", fontSize: "13px" }}>
              ▶
            </span>
            <span style={{ minWidth: 0 }}>
              <strong style={{ display: "block", color: "#1e293b", fontSize: "12px" }}>SoundCloud</strong>
              <span style={{ display: "block", color: "#64748b", fontSize: "11px", wordBreak: "break-all" }}>
                {url || __("Añade una URL en el panel Contenido.")}
              </span>
            </span>
          </span>
          {url && !embed && (
            <span style={{ color: "#b45309", fontSize: "11px" }}>
              {__("URL no valida: solo https de soundcloud.com o on.soundcloud.com.")}
            </span>
          )}
          {embed && (
            <span style={{ color: "#94a3b8", fontSize: "10px" }}>
              {`${height} px · ${__("El iframe se inserta en el frontend.")}`}
            </span>
          )}
        </div>
      );
    }
  }

  return undefined;
}
