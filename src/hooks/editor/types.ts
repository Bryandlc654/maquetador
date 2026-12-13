import type { Dispatch } from "react";
import type { EditorAction } from "../../state/editor";
import type { PagesAction } from "../../state/pages";
import type { PageElement } from "../../types";

/** Tipos compartidos por los hooks extraídos de App.tsx. */

export type EditorDispatch = Dispatch<EditorAction>;
export type PagesDispatch = Dispatch<PagesAction>;

export type SetElementsForActivePage = (
  elements: PageElement[] | ((prev: PageElement[]) => PageElement[]),
) => void;

export type PushHistory = (elements?: PageElement[]) => void;

/** Capacidades del Role Manager que afectan a la UI del editor. */
export interface EditorCapabilities {
  design: boolean;
  code: boolean;
  advanced: boolean;
  templates: boolean;
  export: boolean;
  import: boolean;
}
