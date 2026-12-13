/**
 * Render de widgets del canvas del editor.
 *
 * Mapa de modulos (`src/components/canvas/renderers/`):
 * - layout.tsx       section, container, template, component, divider, spacer
 * - text.tsx         heading, paragraph, button, icon_box, testimonial, cta, ...
 * - media.tsx        image, video, audio, gallery, carousel, slider, map, hotspot, soundcloud
 * - dynamic.tsx      post_list, loop_grid, product_grid, table, sitemap, countdown, counter, ...
 * - forms.tsx        form, newsletter, login, search
 * - navigation.tsx   menu, accordion, tabs, anchor, breadcrumbs
 * - theme.tsx        site_logo, site_title, previews de posts/archivo/portfolio
 * - woocommerce.tsx  add_to_cart y todos los wc_*
 * - misc.tsx         html_block, shortcode, social, scroll_top, whatsapp, popup y fallback
 * - shared.ts        WidgetRenderContext, safeWidgetUrl y tipos comunes
 *
 * Este archivo solo decide el grupo y delega; el cuerpo de cada widget vive en
 * su modulo sin cambios de comportamiento.
 */
import { ElementType } from "../../types";
import { WidgetRenderer, WidgetRenderContext } from "./renderers/shared";
import { layoutTypes, renderLayoutWidget } from "./renderers/layout";
import { textTypes, renderTextWidget } from "./renderers/text";
import { mediaTypes, renderMediaWidget } from "./renderers/media";
import { dynamicTypes, renderDynamicWidget } from "./renderers/dynamic";
import { formsTypes, renderFormsWidget } from "./renderers/forms";
import { navigationTypes, renderNavigationWidget } from "./renderers/navigation";
import { themeTypes, renderThemeWidget } from "./renderers/theme";
import { woocommerceTypes, renderWooCommerceWidget } from "./renderers/woocommerce";
import { miscTypes, renderMiscWidget, renderUnknownWidget } from "./renderers/misc";

export type { WidgetRenderContext } from "./renderers/shared";

/** Grupos de widgets por dominio. */
const WIDGET_GROUPS: ReadonlyArray<{ types: readonly ElementType[]; render: WidgetRenderer }> = [
  { types: layoutTypes, render: renderLayoutWidget },
  { types: textTypes, render: renderTextWidget },
  { types: mediaTypes, render: renderMediaWidget },
  { types: dynamicTypes, render: renderDynamicWidget },
  { types: formsTypes, render: renderFormsWidget },
  { types: navigationTypes, render: renderNavigationWidget },
  { types: themeTypes, render: renderThemeWidget },
  { types: woocommerceTypes, render: renderWooCommerceWidget },
  { types: miscTypes, render: renderMiscWidget },
];

/** Indice type -> renderer, construido una vez al cargar el modulo. */
const WIDGET_RENDERERS: ReadonlyMap<ElementType, WidgetRenderer> = new Map(
  WIDGET_GROUPS.flatMap((group) => group.types.map((type) => [type, group.render] as const)),
);

/**
 * Contenido de cada widget en el canvas del editor (antes renderContent()
 * dentro de RenderElement en Canvas.tsx). El cuerpo no ha cambiado: cada
 * grupo conserva sus cases y aqui solo se resuelve que grupo lo atiende.
 */
export function renderWidgetContent(ctx: WidgetRenderContext) {
  const renderer = WIDGET_RENDERERS.get(ctx.element.type);
  return renderer ? renderer(ctx) : renderUnknownWidget(ctx);
}
