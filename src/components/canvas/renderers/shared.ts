import React from "react";

/**
 * Etapa 2D: preview seguro de URLs antes de guardar/renderizar.
 */
export function safeWidgetUrl(value?: string): string {
  const url = (value || "").trim();
  if (!url) return "";
  const compact = url.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
  if (/^(javascript|vbscript):/.test(compact)) return "";
  if (/^data:/.test(compact) && !/^data:image\/(png|jpe?g|gif|webp|avif);/.test(compact)) return "";
  return url;
}

/**
 * Variables de RenderElement que necesita el render de cada widget. Si se
 * anade una nueva al cuerpo, TypeScript exigira declararla aqui y pasarla.
 */
export interface WidgetRenderContext {
  RenderElement: any;
  accordionOpen: any;
  activeElement: any;
  activeTab: any;
  calcInsertIndex: any;
  carouselIndex: any;
  components: any;
  countdownTarget: any;
  counterValue: any;
  customIcons: any;
  depth: any;
  device: any;
  dragOverId: any;
  editingId: any;
  element: any;
  handleBlur: any;
  handleDragLeaveLocal: any;
  handleDragOverLocal: any;
  handleDropLocal: any;
  handleRichKeyDown: any;
  handleRichPaste: any;
  hasCopiedStyle: any;
  inlineStyle: any;
  innerInlineStyle: any;
  isActive: any;
  isEditing: any;
  isHovered: any;
  loopItems: any;
  onAddElement: any;
  onContextMenu: any;
  onCopyStyle: any;
  onDeleteElement: any;
  onDrop: any;
  onDuplicateElement: any;
  onMoveElement: any;
  onMoveElementTo: any;
  onPasteStyle: any;
  onSelectElement: any;
  onUpdateElement: any;
  readOnly: any;
  remaining: any;
  resolveText: any;
  richEditorRef: any;
  richToolbar: any;
  s: any;
  selectedIds: any;
  setAccordionOpen: any;
  setActiveTab: any;
  setCarouselIndex: any;
  setDragOverId: any;
  setEditingId: any;
  setSliderIndex: any;
  sliderIndex: any;
  templates: any;
  wpMetaSimulation: any;
}

/** Renderer de un grupo de widgets. */
export type WidgetRenderer = (ctx: WidgetRenderContext) => React.ReactNode;
