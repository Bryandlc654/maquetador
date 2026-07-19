import React, { useState, useCallback, useRef, memo } from "react";
import {
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Settings,
  GripVertical,
} from "lucide-react";
import { ElementType, PageElement } from "../types";
import { buildInlineStyle } from "../utils/styleBuilder";
import { sanitizeHTML } from "../utils/sanitize";

interface CanvasProps {
  elements: PageElement[];
  activeElement: PageElement | null;
  onSelectElement: (el: PageElement | null) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onAddElement: (type: ElementType) => void;
  device: "desktop" | "tablet" | "mobile";
  onClearAll: () => void;
  wpMetaSimulation: {
    site_title: string;
    post_title: string;
    post_author: string;
    post_date: string;
    custom_meta: string;
  };
  onAddSectionWithLayout: (
    layout: "1-col" | "2-col" | "3-col" | "4-col" | "sidebar-left" | "sidebar-right"
  ) => void;
}

function Canvas({
  elements,
  activeElement,
  onSelectElement,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
  onAddElement,
  device,
  onClearAll,
  wpMetaSimulation,
  onAddSectionWithLayout,
}: CanvasProps) {
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    element: PageElement;
  } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget || (e.target as HTMLElement).id === "canvas-inner") {
        onSelectElement(null);
      }
      setContextMenu(null);
      setEditingId(null);
    },
    [onSelectElement]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, el: PageElement) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({ x: e.clientX, y: e.clientY, element: el });
    },
    []
  );

  const deviceWidth =
    device === "desktop"
      ? "100%"
      : device === "tablet"
        ? "768px"
        : "375px";

  const deviceFrameClass =
    device === "desktop"
      ? ""
      : device === "tablet"
        ? "mx-auto border-x border-slate-300"
        : "mx-auto border-x border-slate-300 rounded-[2rem]";

  return (
    <div
      className="flex-1 overflow-auto bg-slate-100 relative"
      onClick={handleCanvasClick}
    >
      <div
        ref={canvasRef}
        id="canvas-inner"
        className={`min-h-full bg-white mx-auto transition-all duration-300 ${deviceFrameClass}`}
        style={{
          maxWidth: deviceWidth,
          boxShadow:
            device !== "desktop"
              ? "0 0 40px rgba(0,0,0,0.1)"
              : undefined,
        }}
        onClick={handleCanvasClick}
      >
        {elements.length === 0 ? (
          <EmptyCanvas
            onAddElement={onAddElement}
            onAddSectionWithLayout={onAddSectionWithLayout}
          />
        ) : (
          <div id="velocita-canvas-content">
            {elements.map((el) => (
              <RenderElement
                key={el.id}
                element={el}
                depth={0}
                activeElement={activeElement}
                onSelectElement={onSelectElement}
                onUpdateElement={onUpdateElement}
                onDeleteElement={onDeleteElement}
                onMoveElement={onMoveElement}
                onContextMenu={handleContextMenu}
                editingId={editingId}
                setEditingId={setEditingId}
                wpMetaSimulation={wpMetaSimulation}
              />
            ))}
          </div>
        )}
      </div>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          element={contextMenu.element}
          onAction={(action) => {
            if (action === "delete") onDeleteElement(contextMenu.element.id);
            else if (action === "duplicate") {
              const clone = JSON.parse(JSON.stringify(contextMenu.element));
              clone.id = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`;
              onUpdateElement(contextMenu.element.id, {
                children: [...(contextMenu.element.children || []), clone],
              });
            } else if (action === "edit") {
              onSelectElement(contextMenu.element);
              setEditingId(contextMenu.element.id);
            }
            setContextMenu(null);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

interface RenderElementProps {
  key?: string;
  element: PageElement;
  depth: number;
  activeElement: PageElement | null;
  onSelectElement: (el: PageElement) => void;
  onUpdateElement: (id: string, updated: Partial<PageElement>) => void;
  onDeleteElement: (id: string) => void;
  onMoveElement: (id: string, direction: "up" | "down") => void;
  onContextMenu: (e: React.MouseEvent, el: PageElement) => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  wpMetaSimulation: {
    site_title: string;
    post_title: string;
    post_author: string;
    post_date: string;
    custom_meta: string;
  };
}

function RenderElement({
  element,
  depth,
  activeElement,
  onSelectElement,
  onUpdateElement,
  onDeleteElement,
  onMoveElement,
  onContextMenu,
  editingId,
  setEditingId,
  wpMetaSimulation,
}: RenderElementProps) {
  const isActive = activeElement?.id === element.id;
  const isEditing = editingId === element.id;
  const s = element.style;
  const inlineStyle = buildInlineStyle(s);
  const isTextElement =
    element.type === ElementType.HEADING ||
    element.type === ElementType.PARAGRAPH;

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onSelectElement(element);
    },
    [element, onSelectElement]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isTextElement) {
        setEditingId(element.id);
        onSelectElement(element);
      }
    },
    [element, isTextElement, onSelectElement, setEditingId]
  );

  const resolveText = (text?: string): string => {
    if (!text) return "";
    if (element.dynamicBinding?.enabled) {
      const field = element.dynamicBinding.fieldKey;
      const val =
        field === "site_title"
          ? wpMetaSimulation.site_title
          : field === "post_title"
            ? wpMetaSimulation.post_title
            : field === "post_author"
              ? wpMetaSimulation.post_author
              : field === "post_date"
                ? wpMetaSimulation.post_date
                : wpMetaSimulation.custom_meta;
      return val || element.dynamicBinding.fallbackValue || text;
    }
    return text;
  };

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      const newText = e.currentTarget.textContent || "";
      onUpdateElement(element.id, {
        content: { ...element.content, text: newText },
      });
      setEditingId(null);
    },
    [element, onUpdateElement, setEditingId]
  );

  const renderContent = () => {
    switch (element.type) {
      case ElementType.SECTION: {
        const isGrid =
          s.columnsLayout && s.columnsLayout !== "1-col";
        const gridStyle: React.CSSProperties = isGrid
          ? {
              display: "grid",
              gridTemplateColumns:
                s.columnsLayout === "2-col"
                  ? "1fr 1fr"
                  : s.columnsLayout === "3-col"
                    ? "1fr 1fr 1fr"
                    : s.columnsLayout === "4-col"
                      ? "repeat(4, 1fr)"
                      : s.columnsLayout === "sidebar-left"
                        ? "1fr 2.5fr"
                        : "2.5fr 1fr",
              gap: s.gap || "24px",
              alignItems: "stretch",
            }
          : { display: "flex", flexDirection: "column" as const };

        return (
          <div
            style={{
              maxWidth: s.maxWidth || "1200px",
              margin: "0 auto",
              padding: `0 ${s.paddingLeft || "0px"}`,
              ...gridStyle,
            }}
          >
            {element.children && element.children.length > 0 ? (
              element.children.map((child) => (
                <RenderElement
                  key={child.id}
                  element={child}
                  depth={depth + 1}
                  activeElement={activeElement}
                  onSelectElement={onSelectElement}
                  onUpdateElement={onUpdateElement}
                  onDeleteElement={onDeleteElement}
                  onMoveElement={onMoveElement}
                  onContextMenu={onContextMenu}
                  editingId={editingId}
                  setEditingId={setEditingId}
                  wpMetaSimulation={wpMetaSimulation}
                />
              ))
            ) : (
              <div
                style={{
                  border: "2px dashed #cbd5e1",
                  borderRadius: "12px",
                  padding: "32px",
                  textAlign: "center",
                  color: "#94a3b8",
                  minHeight: "120px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  >
                    Sección vacía
                  </div>
                  <div style={{ fontSize: "11px", marginTop: "4px" }}>
                    Agrega elementos desde el panel izquierdo
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }

      case ElementType.HEADING: {
        const displayText = resolveText(element.content.text);
        if (isEditing) {
          return (
            <h2
              contentEditable
              suppressContentEditableWarning
              onBlur={handleBlur}
              style={{
                ...inlineStyle,
                outline: "none",
                cursor: "text",
                minWidth: "60px",
              }}
              dangerouslySetInnerHTML={{ __html: sanitizeHTML(displayText) }}
            />
          );
        }
        return (
          <h2
            style={{
              ...inlineStyle,
              cursor: "pointer",
            }}
            dangerouslySetInnerHTML={{ __html: sanitizeHTML(displayText || "Encabezado") }}
          />
        );
      }

      case ElementType.PARAGRAPH: {
        const displayText = resolveText(element.content.text);
        if (isEditing) {
          return (
            <p
              contentEditable
              suppressContentEditableWarning
              onBlur={handleBlur}
              style={{
                ...inlineStyle,
                outline: "none",
                cursor: "text",
                minWidth: "60px",
              }}
              dangerouslySetInnerHTML={{ __html: sanitizeHTML(displayText) }}
            />
          );
        }
        return (
          <p
            style={{
              ...inlineStyle,
              cursor: "pointer",
            }}
            dangerouslySetInnerHTML={{
              __html: sanitizeHTML(
                displayText || "Lorem ipsum dolor sit amet."
              ),
            }}
          />
        );
      }

      case ElementType.BUTTON:
        return (
          <div style={{ textAlign: s.textAlign || "center" }}>
            <a
              href={element.content.linkUrl || "#"}
              target={s.linkTarget || "_self"}
              style={{
                ...inlineStyle,
                display: "inline-block",
                cursor: "pointer",
                textDecoration: s.textDecoration || "none",
              }}
              onClick={(e) => e.preventDefault()}
            >
              {element.content.label || "Botón"}
            </a>
          </div>
        );

      case ElementType.IMAGE:
        return (
          <div style={{ textAlign: s.textAlign || "center" }}>
            <img
              src={
                element.content.url ||
                "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=800"
              }
              alt={element.content.alt || "Velocita optimized image"}
              loading="lazy"
              referrerPolicy="no-referrer"
              style={{
                objectFit: s.objectFit || "cover",
                width: s.width || "100%",
                height: s.height || "auto",
                maxHeight: "400px",
                borderRadius: s.borderRadius || "12px",
              }}
            />
          </div>
        );

      case ElementType.STAT_CARD:
        return (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              ...inlineStyle,
            }}
          >
            <span
              style={{
                fontSize: "12px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                opacity: 0.6,
                marginBottom: "4px",
              }}
            >
              {resolveText(element.content.text) || "Métrica"}
            </span>
            <span style={{ fontSize: s.fontSize || "36px", fontWeight: s.fontWeight || "900" }}>
              {element.content.statValue || "0"}
              <span style={{ color: "#10b981", marginLeft: "4px" }}>
                {element.content.statSuffix || ""}
              </span>
            </span>
          </div>
        );

      case ElementType.POST_LIST:
        return (
          <div style={{ maxWidth: s.maxWidth || "900px" }}>
            {[
              {
                title: "Cómo optimizar el TTFB en WordPress al 100%",
                date: "18 de Julio, 2026",
              },
              {
                title: "La guía definitiva de bloques semánticos nativos",
                date: "14 de Julio, 2026",
              },
              {
                title: "Por qué deberías desinstalar plugins pesados",
                date: "08 de Julio, 2026",
              },
            ].map((post, i) => (
              <div
                key={i}
                style={{
                  borderBottom: "1px solid #e2e8f0",
                  padding: "12px 0",
                }}
              >
                <a
                  href="#"
                  style={{
                    fontWeight: 700,
                    fontSize: "18px",
                    color: s.textColor || "#1e293b",
                    textDecoration: "none",
                    display: "block",
                  }}
                  onClick={(e) => e.preventDefault()}
                >
                  {post.title}
                </a>
                <time
                  style={{
                    fontSize: "12px",
                    color: "#94a3b8",
                    marginTop: "4px",
                    display: "block",
                  }}
                >
                  {post.date} • por Velocita Core
                </time>
              </div>
            ))}
          </div>
        );

      case ElementType.HTML_BLOCK:
        return (
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "4px 8px",
                backgroundColor: "rgba(0,0,0,0.3)",
                borderRadius: "6px 6px 0 0",
                fontSize: "10px",
                color: "#34d399",
                fontFamily: "monospace",
              }}
            >
              <span>HTML</span>
            </div>
            <div
              dangerouslySetInnerHTML={{
                __html: sanitizeHTML(
                  element.content.html ||
                    "<div class='p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg'>Estilo ultra rápido</div>"
                ),
              }}
            />
          </div>
        );

      default:
        return <div>Tipo desconocido</div>;
    }
  };

  return (
    <div
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={(e) => onContextMenu(e, element)}
      className="group relative"
      style={{
        ...inlineStyle,
        minHeight:
          element.type === ElementType.SECTION
            ? "80px"
            : undefined,
        transition: "box-shadow 0.15s ease",
        boxShadow: isActive
          ? "0 0 0 2px #6366f1, 0 0 0 4px rgba(99,102,241,0.2)"
          : undefined,
        cursor: "pointer",
        position: "relative",
      }}
    >
      {renderContent()}

      {isActive && (
        <div
          className="absolute -top-7 right-0 flex items-center bg-white border border-slate-200 rounded-lg shadow-lg px-1 py-0.5 space-x-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-20"
          style={{ pointerEvents: "auto" }}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMoveElement(element.id, "up");
            }}
            className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
            title="Mover arriba"
          >
            <ArrowUp className="w-3 h-3" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMoveElement(element.id, "down");
            }}
            className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
            title="Mover abajo"
          >
            <ArrowDown className="w-3 h-3" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              const clone = JSON.parse(JSON.stringify(element));
              clone.id = `el-${crypto.randomUUID().replace(/-/g, "").substring(0, 12)}`;
              onUpdateElement(element.id, {
                children: [...(element.children || []), clone],
              });
            }}
            className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
            title="Duplicar"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDeleteElement(element.id);
            }}
            className="p-1 rounded hover:bg-red-100 text-red-500 cursor-pointer"
            title="Eliminar"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      )}

      {isActive && (
        <div
          className="absolute -top-5 left-0 bg-indigo-600 text-white text-[8px] font-bold px-2 py-0.5 rounded-t-md z-20 uppercase tracking-wider"
        >
          {element.type.replace(/_/g, " ")}
        </div>
      )}
    </div>
  );
}

function ContextMenu({
  x,
  y,
  element,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  element: PageElement;
  onAction: (action: string) => void;
  onClose: () => void;
}) {
  const items = [
    { label: "Editar contenido", action: "edit", icon: "✏️" },
    { label: "Duplicar", action: "duplicate", icon: "📋" },
    { label: "Eliminar", action: "delete", icon: "🗑️", danger: true },
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        onClick={onClose}
      />
      <div
        className="fixed z-50 bg-white border border-slate-200 rounded-xl shadow-2xl py-1 w-52"
        style={{ left: x, top: y }}
      >
        <div className="px-3 py-2 border-b border-slate-100">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            {element.type.replace(/_/g, " ")}
          </span>
        </div>
        {items.map((item) => (
          <button
            key={item.action}
            onClick={() => onAction(item.action)}
            className={`w-full text-left px-3 py-2 text-xs flex items-center space-x-2 transition-colors cursor-pointer ${
              item.danger
                ? "text-red-600 hover:bg-red-50"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function EmptyCanvas({
  onAddElement,
  onAddSectionWithLayout,
}: {
  onAddElement: (type: ElementType) => void;
  onAddSectionWithLayout: (
    layout: "1-col" | "2-col" | "3-col" | "4-col" | "sidebar-left" | "sidebar-right"
  ) => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center py-24 px-8"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <span className="text-2xl">⚡</span>
        </div>
        <h3 className="text-lg font-bold text-slate-800 mb-2">
          Comienza a diseñar
        </h3>
        <p className="text-sm text-slate-500 max-w-sm">
          Agrega una sección para empezar a construir tu página de alto
          rendimiento.
        </p>
      </div>

      <div className="space-y-3 w-full max-w-md">
        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block text-center">
          Estructura de columns
        </span>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { layout: "1-col" as const, label: "1 Columna", spans: [1] },
              { layout: "2-col" as const, label: "2 Columnas", spans: [1, 1] },
              { layout: "3-col" as const, label: "3 Columnas", spans: [1, 1, 1] },
            ]
          ).map((opt) => (
            <button
              key={opt.layout}
              onClick={() => onAddSectionWithLayout(opt.layout)}
              className="flex flex-col items-center bg-white border border-slate-200 rounded-xl p-3 hover:border-indigo-400 hover:bg-indigo-50 transition-all cursor-pointer"
            >
              <div
                className="flex w-full space-x-1 mb-2"
                style={{ height: "24px" }}
              >
                {opt.spans.map((_, i) => (
                  <div
                    key={i}
                    className="flex-1 bg-indigo-200 rounded-md"
                  />
                ))}
              </div>
              <span className="text-[10px] font-bold text-slate-600">
                {opt.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default memo(Canvas);
