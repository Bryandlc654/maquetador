import { useState } from "react";

/**
 * Visibilidad de los paneles y modales del editor.
 *
 * Se agrupan aquí para que App.tsx solo coordine composición y no arrastre
 * dieciséis `useState` independientes. Las firmas (estado + setter) son las
 * mismas que usaba el componente, así que el JSX no cambia.
 */
export function useEditorModals() {
  const [showStructure, setShowStructure] = useState(false);
  const [showGlobalDesign, setShowGlobalDesign] = useState(false);
  const [showClasses, setShowClasses] = useState(false);
  const [showVariables, setShowVariables] = useState(false);
  const [showComponents, setShowComponents] = useState(false);
  const [showSiteSettings, setShowSiteSettings] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showConditions, setShowConditions] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const [showPopupTriggers, setShowPopupTriggers] = useState(false);
  const [showPageSettings, setShowPageSettings] = useState(false);
  const [showPages, setShowPages] = useState(false);
  const [showFinder, setShowFinder] = useState(false);
  const [showElementManager, setShowElementManager] = useState(false);
  const [showDesignKit, setShowDesignKit] = useState(false);
  const [showMarketplace, setShowMarketplace] = useState(false);

  return {
    showStructure,
    setShowStructure,
    showGlobalDesign,
    setShowGlobalDesign,
    showClasses,
    setShowClasses,
    showVariables,
    setShowVariables,
    showComponents,
    setShowComponents,
    showSiteSettings,
    setShowSiteSettings,
    showTemplates,
    setShowTemplates,
    showConditions,
    setShowConditions,
    showRevisions,
    setShowRevisions,
    showPopupTriggers,
    setShowPopupTriggers,
    showPageSettings,
    setShowPageSettings,
    showPages,
    setShowPages,
    showFinder,
    setShowFinder,
    showElementManager,
    setShowElementManager,
    showDesignKit,
    setShowDesignKit,
    showMarketplace,
    setShowMarketplace,
  };
}
