import React, { useState, useRef, useCallback, useEffect } from "react";
import { Crop, X } from "lucide-react";
import { __ } from "../../i18n";

interface Props {
  imageUrl: string;
  onCrop: (croppedDataUrl: string) => void;
  onClose: () => void;
}

export default function ImageCropper({ imageUrl, onCrop, onClose }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ startX: number; startY: number; currentX: number; currentY: number } | null>(null);
  const [crop, setCrop] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const getPos = useCallback((e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const pos = getPos(e);
    setDrag({ startX: pos.x, startY: pos.y, currentX: pos.x, currentY: pos.y });
    setCrop(null);
  }, [getPos]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!drag) return;
    const pos = getPos(e);
    setDrag({ ...drag, currentX: pos.x, currentY: pos.y });
  }, [drag, getPos]);

  const handleMouseUp = useCallback(() => {
    if (!drag) return;
    const x = Math.min(drag.startX, drag.currentX);
    const y = Math.min(drag.startY, drag.currentY);
    const w = Math.abs(drag.currentX - drag.startX);
    const h = Math.abs(drag.currentY - drag.startY);
    if (w > 5 && h > 5) {
      setCrop({ x, y, w, h });
    }
    setDrag(null);
  }, [drag]);

  const handleCropConfirm = useCallback(() => {
    if (!crop || !imgRef.current) return;
    const img = imgRef.current;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    const dispW = img.clientWidth;
    const dispH = img.clientHeight;
    const scaleX = nw / dispW;
    const scaleY = nh / dispH;

    const sx = Math.round(crop.x * scaleX);
    const sy = Math.round(crop.y * scaleY);
    const sw = Math.round(crop.w * scaleX);
    const sh = Math.round(crop.h * scaleY);

    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    onCrop(canvas.toDataURL("image/png"));
  }, [crop, onCrop]);

  const selection = drag || crop;
  const selX = selection ? Math.min(selection.startX, selection.currentX) : 0;
  const selY = selection ? Math.min(selection.startY, selection.currentY) : 0;
  const selW = selection ? Math.abs(selection.currentX - selection.startX) : 0;
  const selH = selection ? Math.abs(selection.currentY - selection.startY) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-xl shadow-2xl p-4 max-w-2xl w-full mx-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold text-slate-700">{__("Recortar imagen")}</span>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer" aria-label={__("Cerrar recorte")} title={__("Cerrar recorte")}><X aria-hidden="true" className="w-4 h-4" /></button>
        </div>
        <div
          ref={containerRef}
          className="relative overflow-hidden rounded-lg bg-slate-100 select-none"
          style={{ maxHeight: "60vh" }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          <img ref={imgRef} src={imageUrl} alt={__("Recortar")} className="w-full h-auto block" draggable={false} />
          {(drag || crop) && (
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-0 bg-black/30" style={{ clipPath: `polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% ${selY}px, ${selX}px ${selY}px, ${selX}px ${selY + selH}px, ${selX + selW}px ${selY + selH}px, ${selX + selW}px ${selY}px, 0% ${selY}px)` }} />
              <div className="absolute border-2 border-white" style={{ left: selX, top: selY, width: selW, height: selH }} />
            </div>
          )}
          {!drag && !crop && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="text-xs text-white/70 bg-black/40 px-3 py-1 rounded-full">{__("Arrastra para seleccionar el area de recorte")}</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-end space-x-2 mt-3">
          <button onClick={onClose} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded cursor-pointer">{__("Cancelar")}</button>
          <button onClick={handleCropConfirm} disabled={!crop} className="px-3 py-1.5 text-xs text-white bg-indigo-600 hover:bg-indigo-700 rounded disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1 cursor-pointer">
            <Crop className="w-3 h-3" /><span>{__("Aplicar recorte")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}