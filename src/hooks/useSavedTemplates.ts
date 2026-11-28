import type { PageElement } from "../types";
import { useTemplatesStore } from "../store/templatesStore";

/**
 * Compatibilidad: guarda una plantilla de elemento desde el menu contextual.
 * Vive aparte de SavedTemplatesPanel para que el Canvas no arrastre el panel
 * (que se carga bajo demanda) al bundle principal.
 */
export function useSavedTemplates() {
  const templates = useTemplatesStore((state) => state.templates);
  const saveTemplate = useTemplatesStore((state) => state.saveTemplate);
  const deleteTemplate = useTemplatesStore((state) => state.deleteTemplate);
  const renameTemplate = useTemplatesStore((state) => state.updateTemplate);

  return {
    templates,
    saveTemplate: (name: string, elements: PageElement[]) =>
      saveTemplate({ name, elements, kind: elements.length > 1 ? "section" : "element" }),
    deleteTemplate,
    renameTemplate: (id: string, name: string) => renameTemplate(id, { name }),
  };
}
