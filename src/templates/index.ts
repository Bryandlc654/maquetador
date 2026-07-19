import { getSaaSTemplate } from "./saas";
import { getAgencyTemplate } from "./agency";
import { getMinimalistTemplate } from "./minimalist";

export type TemplateName = "saas" | "agency" | "minimalist";

export const templateGetters: Record<TemplateName, () => ReturnType<typeof getSaaSTemplate>> = {
  saas: getSaaSTemplate,
  agency: getAgencyTemplate,
  minimalist: getMinimalistTemplate,
};

export function getTemplate(name: TemplateName) {
  const getter = templateGetters[name];
  return getter ? getter() : [];
}
