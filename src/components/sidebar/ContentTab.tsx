import { ElementStyle, ElementType, PageElement } from "../../types";
import { ContentPropertiesPanel } from "../inspector/ContentPropertiesPanel";
import { GENERIC_CONTENT_FIELDS, ImageUploadSection } from "./shared";
import { DynamicTagPicker } from "../inspector/DynamicTagPicker";
import { IconPicker } from "../inspector/IconPicker";
import SelectControl from "../inspector/SelectControl";
import { QueryBuilderPanel } from "../inspector/QueryBuilderPanel";
import { FormBuilderPanel } from "../inspector/FormBuilderPanel";
import { SectionPanel } from "../inspector/SectionPanel";
import { ContainerPanel } from "../inspector/ContainerPanel";
import { ListItemsPanel } from "../inspector/ListItemsPanel";
import { TestimonialItemsPanel } from "../inspector/TestimonialItemsPanel";
import { ProgressStepsPanel } from "../inspector/ProgressStepsPanel";
import { PriceListItemsPanel } from "../inspector/PriceListItemsPanel";
import { HotspotPanel } from "../inspector/HotspotPanel";
import { canUseCodeWidgets } from "../../utils/capabilities";
import { soundcloudEmbedUrl } from "../../utils/soundcloud";
import { __ } from "../../i18n";

export function ContentTab({
  element,
  updateContent,
  updateStyle,
  onConfigurePopup,
}: {
  element: PageElement;
  updateContent: (p: Partial<PageElement["content"]>) => void;
  updateStyle: (p: Partial<PageElement["style"]>) => void;
  onConfigurePopup?: () => void;
}) {
  return (
    <div className="space-y-3">
      {/* Auto-generated properties from registry */}
      <ContentPropertiesPanel element={element} updateContent={updateContent} />

      {/* Generic content fields for widgets without a bespoke editor */}
      {(GENERIC_CONTENT_FIELDS[element.type] || []).map((field) => {
        const rawValue = element.content[field.key];
        const value = typeof rawValue === "string" ? rawValue : rawValue === undefined || rawValue === null ? "" : String(rawValue);
        const fieldId = `vb-content-${element.id}-${field.key}`;
        const helpId = `${fieldId}-help`;
        const showHtmlHelp = (element.type === ElementType.HEADING || element.type === ElementType.PARAGRAPH) && field.key === "text";
        return (
          <div key={field.key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor={fieldId} className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {field.label}
              </label>
              {field.dynamic && (
                <DynamicTagPicker
                  onSelectTag={(tag) => updateContent({ [field.key]: value + tag } as Partial<PageElement["content"]>)}
                />
              )}
            </div>
            {field.multiline ? (
              <textarea
                id={fieldId}
                value={value}
                onChange={(e) => updateContent({ [field.key]: e.target.value } as Partial<PageElement["content"]>)}
                placeholder={field.placeholder}
                aria-describedby={showHtmlHelp ? helpId : undefined}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[80px]"
              />
            ) : (
              <input
                id={fieldId}
                type="text"
                value={value}
                onChange={(e) => updateContent({ [field.key]: e.target.value } as Partial<PageElement["content"]>)}
                placeholder={field.placeholder}
                aria-describedby={showHtmlHelp ? helpId : undefined}
                className="vbe-field"
              />
            )}
            {showHtmlHelp && (
              <p id={helpId} className="vbe-help">
                Acepta HTML: &lt;strong&gt;, &lt;em&gt;, &lt;a&gt;, &lt;ul&gt;, &lt;ol&gt;. Doble clic en el canvas para editar con la barra de formato.
              </p>
            )}
          </div>
        );
      })}

      {element.type === ElementType.ICON_BOX && (
        <IconPicker
          label={__("Icono")}
          value={element.content.iconId || ""}
          onChange={(iconId) => updateContent({ iconId })}
        />
      )}

      {element.type === ElementType.BUTTON && (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor={`vb-content-${element.id}-label`} className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("Etiqueta del Botón")}
              </label>
              <DynamicTagPicker
                onSelectTag={(tag) =>
                  updateContent({ label: (element.content.label || "") + tag })
                }
              />
            </div>
            <input
              id={`vb-content-${element.id}-label`}
              type="text"
              value={element.content.label || ""}
              onChange={(e) => updateContent({ label: e.target.value })}
              className="vbe-field"
              placeholder={__("Saber Más")}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor={`vb-content-${element.id}-link-url`} className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("URL del Enlace")}
              </label>
              <DynamicTagPicker
                onSelectTag={(tag) =>
                  updateContent({ linkUrl: (element.content.linkUrl || "") + tag })
                }
              />
            </div>
            <input
              id={`vb-content-${element.id}-link-url`}
              type="url"
              value={element.content.linkUrl || ""}
              onChange={(e) => updateContent({ linkUrl: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="https://..."
            />
          </div>
          <SelectControl
            label={__("Abrir en")}
            value={element.style.linkTarget || "_self"}
            onChange={(v) =>
              updateStyle({ linkTarget: v as ElementStyle["linkTarget"] })
            }
            options={[
              { label: "Misma ventana", value: "_self" },
              { label: "Nueva ventana", value: "_blank" },
            ]}
          />
        </>
      )}

      {element.type === ElementType.IMAGE && (
        <ImageUploadSection element={element} updateContent={updateContent} />
      )}

      {element.type === ElementType.IMAGE_SLIDER && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("URLs de imagenes (una por linea o separadas por comas)")}
          </label>
          <textarea
            value={element.content.text || ""}
            onChange={(e) => updateContent({ text: e.target.value })}
            aria-label={__("URLs de imagenes")}
            rows={4}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            placeholder="https://.../imagen-1.jpg&#10;https://.../imagen-2.jpg"
          />
        </div>
      )}

      {element.type === ElementType.TABS && (() => {
        const titles = element.content.tabTitles?.length ? element.content.tabTitles : ["Tab 1", "Tab 2", "Tab 3"];
        const bodies = element.content.tabContents?.length
          ? element.content.tabContents
          : [element.content.text || "Contenido de la pestana 1.", element.content.subtext || "Contenido de la pestana 2.", "Contenido de la pestana 3."];
        return (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Pestanas")}
            </span>
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-1 rounded-lg border border-slate-200 bg-white p-2">
                <input
                  value={titles[index] || ""}
                  onChange={(e) => {
                    const next = [...titles];
                    next[index] = e.target.value;
                    updateContent({ tabTitles: next });
                  }}
                  aria-label={`${__("Titulo de la pestana")} ${index + 1}`}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder={`Titulo pestana ${index + 1}`}
                />
                <textarea
                  value={bodies[index] || ""}
                  onChange={(e) => {
                    const next = [...bodies];
                    next[index] = e.target.value;
                    updateContent({ tabContents: next });
                  }}
                  aria-label={`${__("Contenido de la pestana")} ${index + 1}`}
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                  placeholder={`Contenido pestana ${index + 1}`}
                />
              </div>
            ))}
          </div>
        );
      })()}

      {element.type === ElementType.COUNTDOWN && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Fecha objetivo")}
          </label>
          <input
            type="text"
            value={element.content.text || ""}
            onChange={(e) => updateContent({ text: e.target.value })}
            aria-label={__("Fecha objetivo")}
            className="vbe-field"
            placeholder="2027-01-01 00:00"
          />
        </div>
      )}

      {element.type === ElementType.POST_INFO && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{__("Mostrar en la info")}</span>
          <label className="flex items-center gap-1 text-[11px] text-slate-600">
            <input type="checkbox" checked={element.content.showDate !== false} onChange={(e) => updateContent({ showDate: e.target.checked })} /> Fecha
          </label>
          <label className="flex items-center gap-1 text-[11px] text-slate-600">
            <input type="checkbox" checked={element.content.showAuthor !== false} onChange={(e) => updateContent({ showAuthor: e.target.checked })} /> Autor
          </label>
          <label className="flex items-center gap-1 text-[11px] text-slate-600">
            <input type="checkbox" checked={element.content.showCategories !== false} onChange={(e) => updateContent({ showCategories: e.target.checked })} /> Categorías
          </label>
        </div>
      )}

      {(element.type === ElementType.ARCHIVE_POSTS || element.type === ElementType.PORTFOLIO) && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Ajustes de listado")}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`vb-content-${element.id}-archive-post-type`} className="vbe-label">{__("Post type")}</label>
              <input
                id={`vb-content-${element.id}-archive-post-type`}
                value={element.content.archivePostType || (element.type === ElementType.PORTFOLIO ? "portfolio" : "post")}
                onChange={(e) => updateContent({ archivePostType: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700 font-mono"
                placeholder="post"
              />
            </div>
            <div>
              <label htmlFor={`vb-content-${element.id}-archive-limit`} className="vbe-label">{__("Límite")}</label>
              <input
                id={`vb-content-${element.id}-archive-limit`}
                type="number"
                min={1}
                max={24}
                inputMode="numeric"
                value={element.content.archiveLimit || 6}
                onChange={(e) => updateContent({ archiveLimit: Number(e.target.value) })}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={`vb-content-${element.id}-archive-columns`} className="vbe-label">{__("Columnas")}</label>
              <select id={`vb-content-${element.id}-archive-columns`} value={element.content.archiveColumns || "3"} onChange={(e) => updateContent({ archiveColumns: e.target.value as any })} className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px]">
                <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option>
              </select>
            </div>
            <label className="mt-4 flex items-center gap-1 text-[10px] text-slate-600">
              <input type="checkbox" checked={element.content.showExcerpt !== false} onChange={(e) => updateContent({ showExcerpt: e.target.checked })} /> Extracto
            </label>
          </div>
          <p className="text-[9px] text-slate-600">
            En archivos y búsqueda se usa el query principal; fuera de ellos se consulta el post type indicado.
          </p>
        </div>
      )}

      {element.type === ElementType.POST_TITLE && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[9px] text-slate-500">
          {__("El título real de la entrada se toma del query de WordPress.")}
        </div>
      )}

      {element.type === ElementType.MENU && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Menu de WordPress")}
            </label>
            <select
              value={String(element.content.menuId || "")}
              onChange={(e) => updateContent({ menuId: e.target.value })}
              aria-label={__("Menu de WordPress")}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">{__("Selecciona un menu...")}</option>
              {(((window as any).velocita_wp_config?.menus || []) as Array<{ id: string; name: string }>).map((menu) => (
                <option key={menu.id} value={String(menu.id)}>{menu.name}</option>
              ))}
            </select>
            <p className="text-[9px] text-slate-600">
              {__("Si no eliges menu se usa la ubicacion del tema o el primer menu disponible.")}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Ubicacion del tema (fallback)")}
            </label>
            <select
              value={element.content.menuLocation || ""}
              onChange={(e) => updateContent({ menuLocation: e.target.value })}
              aria-label={__("Ubicacion del tema (fallback)")}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">{__("Ninguna")}</option>
              {Object.entries(((window as any).velocita_wp_config?.menu_locations || {}) as Record<string, string>).map(([slug, label]) => (
                <option key={slug} value={slug}>{label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <SelectControl
              label={__("Disposicion")}
              value={element.content.menuLayout || "horizontal"}
              onChange={(value) => updateContent({ menuLayout: value as "horizontal" | "vertical" })}
              options={[
                { label: "Horizontal", value: "horizontal" },
                { label: "Vertical", value: "vertical" },
              ]}
            />
            <SelectControl
              label={__("Submenus")}
              value={element.content.submenuStyle || "dropdown"}
              onChange={(value) => updateContent({ submenuStyle: value as "dropdown" | "mega" })}
              options={[
                { label: "Desplegable", value: "dropdown" },
                { label: "Mega menu", value: "mega" },
              ]}
            />
          </div>

          {element.content.submenuStyle === "mega" && (
            <SelectControl
              label={__("Columnas del mega menu")}
              value={String(element.content.megaColumns || 3)}
              onChange={(value) => updateContent({ megaColumns: Number(value) })}
              options={[2, 3, 4, 5].map((value) => ({ label: String(value), value: String(value) }))}
            />
          )}

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Responsive")}
            </span>
            <SelectControl
              label={__("Comportamiento movil")}
              value={element.content.mobileBehavior || "hamburger"}
              onChange={(value) => updateContent({ mobileBehavior: value as "hamburger" | "offcanvas" | "none" })}
              options={[
                { label: "Hamburguesa desplegable", value: "hamburger" },
                { label: "Menu off-canvas", value: "offcanvas" },
                { label: "Siempre visible", value: "none" },
              ]}
            />
            <div className="grid grid-cols-2 gap-2">
              <SelectControl
                label={__("Breakpoint")}
                value={element.content.mobileBreakpoint || "768"}
                onChange={(value) => updateContent({ mobileBreakpoint: value })}
                options={[
                  { label: "480 px", value: "480" },
                  { label: "768 px", value: "768" },
                  { label: "1024 px", value: "1024" },
                ]}
              />
              <SelectControl
                label={__("Posicion off-canvas")}
                value={element.content.offcanvasPosition || "right"}
                onChange={(value) => updateContent({ offcanvasPosition: value as "left" | "right" })}
                options={[
                  { label: "Derecha", value: "right" },
                  { label: "Izquierda", value: "left" },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`vb-content-${element.id}-menu-toggle`} className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("Texto del boton")}
              </label>
              <input
                id={`vb-content-${element.id}-menu-toggle`}
                type="text"
                value={element.content.menuToggleLabel || "Menu"}
                onChange={(e) => updateContent({ menuToggleLabel: e.target.value })}
                className="vbe-field"
              />
            </div>
          </div>
        </div>
      )}

      {element.type === ElementType.STAT_CARD && (
        <>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Etiqueta")}
            </label>
            <input
              type="text"
              value={element.content.text || ""}
              onChange={(e) => updateContent({ text: e.target.value })}
              aria-label={__("Etiqueta")}
              className="vbe-field"
              placeholder={__("Métrica")}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("Valor")}
              </label>
              <input
                type="text"
                value={element.content.statValue || ""}
                onChange={(e) => updateContent({ statValue: e.target.value })}
                aria-label={__("Valor")}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder="100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("Sufijo")}
              </label>
              <input
                type="text"
                value={element.content.statSuffix || ""}
                onChange={(e) =>
                  updateContent({ statSuffix: e.target.value })
                }
                aria-label={__("Sufijo")}
                className="vbe-field"
                placeholder="%"
              />
            </div>
          </div>
        </>
      )}

      {(element.type === ElementType.POST_LIST || element.type === ElementType.LOOP_GRID) && (
        <QueryBuilderPanel
          element={element}
          updateContent={updateContent}
          updateStyle={updateStyle}
        />
      )}

      {element.type === ElementType.HTML_BLOCK && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Código HTML")}
          </label>
          <textarea
            value={element.content.html || ""}
            onChange={(e) => updateContent({ html: e.target.value })}
            aria-label={__("Código HTML")}
            rows={10}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-400 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            placeholder="<div>Tu HTML aquí</div>"
          />
        </div>
      )}

      {element.type === ElementType.FORM && (
        <FormBuilderPanel element={element} updateContent={updateContent} />
      )}

      {(element.type === ElementType.FORM || element.type === ElementType.NEWSLETTER) && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Integración de CRM / Email Marketing")}
          </span>
          <SelectControl
            label={__("Plataforma CRM")}
            value={element.content.crmProvider || "none"}
            onChange={(v) => updateContent({ crmProvider: v as any })}
            options={[
              { label: "Ninguna (Solo Email / Webhook)", value: "none" },
              { label: "Mailchimp", value: "mailchimp" },
              { label: "ConvertKit", value: "convertkit" },
              { label: "ActiveCampaign", value: "activecampaign" },
              { label: "Brevo (Sendinblue)", value: "brevo" },
            ]}
          />
          {element.content.crmProvider === "mailchimp" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("ID de Lista Mailchimp")}
              </label>
              <input
                type="text"
                value={element.content.mailchimpList || ""}
                onChange={(e) => updateContent({ mailchimpList: e.target.value })}
                aria-label={__("ID de Lista Mailchimp")}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder={__("ej: a1b2c3d4")}
              />
            </div>
          )}
          {element.content.crmProvider === "convertkit" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("ID de Formulario ConvertKit")}
              </label>
              <input
                type="text"
                value={element.content.convertkitFormId || ""}
                onChange={(e) => updateContent({ convertkitFormId: e.target.value })}
                aria-label={__("ID de Formulario ConvertKit")}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder={__("ej: 1234567")}
              />
            </div>
          )}
          {element.content.crmProvider === "activecampaign" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("ID de Lista ActiveCampaign")}
              </label>
              <input
                type="text"
                value={element.content.activecampaignListId || ""}
                onChange={(e) => updateContent({ activecampaignListId: e.target.value })}
                aria-label={__("ID de Lista ActiveCampaign")}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder={__("ej: 1")}
              />
            </div>
          )}
          {element.content.crmProvider === "brevo" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {__("ID de Lista Brevo (Sendinblue)")}
              </label>
              <input
                type="text"
                value={element.content.brevoListId || ""}
                onChange={(e) => updateContent({ brevoListId: e.target.value })}
                aria-label={__("ID de Lista Brevo (Sendinblue)")}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder={__("ej: 2")}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("URL de Webhook (Zapier / Make)")}
            </label>
            <input
              type="url"
              value={element.content.webhookUrl || ""}
              onChange={(e) => updateContent({ webhookUrl: e.target.value })}
              aria-label={__("URL de Webhook (Zapier / Make)")}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
              placeholder="https://hooks.zapier.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Email Destino")}
            </label>
            <input
              type="email"
              value={element.content.emailTo || ""}
              onChange={(e) => updateContent({ emailTo: e.target.value })}
              aria-label={__("Email Destino")}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
              placeholder={__("admin@misitio.com")}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("URL de Redirección")}
            </label>
            <input
              type="url"
              value={element.content.redirectUrl || ""}
              onChange={(e) => updateContent({ redirectUrl: e.target.value })}
              aria-label={__("URL de Redirección")}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
              placeholder="/gracias"
            />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_MINI_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Ajustes del Carrito Flotante (Mini-Cart)")}
          </span>
          <SelectControl
            label={__("Icono del Carrito")}
            value={element.content.cartIcon || "shopping-bag"}
            onChange={(v) => updateContent({ cartIcon: v as any })}
            options={[
              { label: "Bolsa de Compras", value: "shopping-bag" },
              { label: "Carrito de Compras", value: "shopping-cart" },
              { label: "Cesta", value: "basket" },
            ]}
          />
          <SelectControl
            label={__("Posición del Panel Off-Canvas")}
            value={element.content.drawerPosition || "right"}
            onChange={(v) => updateContent({ drawerPosition: v as any })}
            options={[
              { label: "Derecha", value: "right" },
              { label: "Izquierda", value: "left" },
            ]}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">{__("Mostrar Contador (Badge)")}</span>
            <input
              type="checkbox"
              checked={element.content.showBadge !== false}
              onChange={(e) => updateContent({ showBadge: e.target.checked })}
              aria-label={__("Mostrar Contador (Badge)")}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">{__("Mostrar Subtotal en Cabecera")}</span>
            <input
              type="checkbox"
              checked={element.content.showSubtotal !== false}
              onChange={(e) => updateContent({ showSubtotal: e.target.checked })}
              aria-label={__("Mostrar Subtotal en Cabecera")}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Texto Botón \"Ver Carrito\"")}
            </label>
            <input
              type="text"
              value={element.content.cartButtonText || "Ver Carrito"}
              onChange={(e) => updateContent({ cartButtonText: e.target.value })}
              aria-label={__("Texto Botón \"Ver Carrito\"")}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              {__("Texto Botón \"Finalizar Compra\"")}
            </label>
            <input
              type="text"
              value={element.content.checkoutButtonText || "Finalizar Compra"}
              onChange={(e) => updateContent({ checkoutButtonText: e.target.value })}
              aria-label={__("Texto Botón \"Finalizar Compra\"")}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
            />
          </div>
        </div>
      )}

      {element.type === ElementType.ADD_TO_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Botón Carrito")}
          </span>
          <label htmlFor={`vb-content-${element.id}-product-id`} className="text-xs font-medium text-slate-700 block">{__("ID del producto")}</label>
          <input
            id={`vb-content-${element.id}-product-id`}
            type="number"
            min={0}
            inputMode="numeric"
            aria-describedby={`vb-content-${element.id}-product-id-help`}
            value={element.content.productId || ""}
            onChange={(e) => {
              const id = parseInt(e.target.value, 10);
              updateContent({ productId: Number.isFinite(id) && id > 0 ? id : undefined });
            }}
            placeholder={__("Vacío = producto actual")}
            className="vbe-field"
          />
          <p id={`vb-content-${element.id}-product-id-help`} className="text-[10px] text-slate-600">{__("Déjalo vacío en plantillas de producto para usar el producto que se está viendo.")}</p>
        </div>
      )}

      {element.type === ElementType.WC_MENU_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Carrito del Menú")}
          </span>
          <SelectControl
            label={__("Icono")}
            value={element.content.cartIcon || "shopping-cart"}
            onChange={(v) => updateContent({ cartIcon: v as any })}
            options={[
              { label: "Carrito de Compras", value: "shopping-cart" },
              { label: "Bolsa de Compras", value: "shopping-bag" },
              { label: "Cesta", value: "basket" },
            ]}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">{__("Mostrar contador")}</span>
            <input type="checkbox" checked={element.content.menuCartShowCount !== false} onChange={(e) => updateContent({ menuCartShowCount: e.target.checked })} aria-label={__("Mostrar contador")} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">{__("Mostrar subtotal")}</span>
            <input type="checkbox" checked={element.content.menuCartShowSubtotal !== false} onChange={(e) => updateContent({ menuCartShowSubtotal: e.target.checked })} aria-label={__("Mostrar subtotal")} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_PRODUCT_CATEGORIES && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Categorías de Producto")}
          </span>
          <SelectControl
            label={__("Diseño")}
            value={element.content.categoriesLayout || "grid"}
            onChange={(v) => updateContent({ categoriesLayout: v as any })}
            options={[
              { label: "Rejilla", value: "grid" },
              { label: "Lista", value: "list" },
            ]}
          />
          {element.content.categoriesLayout !== "list" && (
            <SelectControl
              label={__("Columnas")}
              value={element.content.categoriesColumns || "3"}
              onChange={(v) => updateContent({ categoriesColumns: v as any })}
              options={[
                { label: "2 columnas", value: "2" },
                { label: "3 columnas", value: "3" },
                { label: "4 columnas", value: "4" },
              ]}
            />
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">{__("Mostrar número de productos")}</span>
            <input type="checkbox" checked={element.content.categoriesShowCount !== false} onChange={(e) => updateContent({ categoriesShowCount: e.target.checked })} aria-label={__("Mostrar número de productos")} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_PURCHASE_SUMMARY && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Resumen de Compra")}
          </span>
          <SelectControl
            label={__("Contexto")}
            value={element.content.summaryContext || "auto"}
            onChange={(v) => updateContent({ summaryContext: v as any })}
            options={[
              { label: "Automático según la página", value: "auto" },
              { label: "Totales del carrito", value: "cart" },
              { label: "Resumen del checkout", value: "checkout" },
            ]}
          />
        </div>
      )}

      {element.type === ElementType.WC_PRODUCT_STOCK && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">{__("Mostrar cantidad disponible")}</span>
            <input type="checkbox" checked={element.content.stockShowQuantity !== false} onChange={(e) => updateContent({ stockShowQuantity: e.target.checked })} aria-label={__("Mostrar cantidad disponible")} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.ICON_LIST && (
        <ListItemsPanel
          title={__("Lista de iconos")}
          items={element.content.items || []}
          onChange={(items) => updateContent({ items })}
          defaultItem={{ icon: "check", text: "Nuevo item" }}
          showIcon
          addLabel={__("Añadir item")}
        />
      )}

      {element.type === ElementType.IMAGE_BOX && (
        <>
          <ImageUploadSection element={element} updateContent={updateContent} />
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{__("Título")}</label>
            <input
              type="text"
              value={element.content.text || ""}
              onChange={(e) => updateContent({ text: e.target.value })}
              aria-label={__("Título")}
              placeholder={__("Título de la imagen")}
              className="vbe-field"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{__("Descripción")}</label>
            <textarea
              value={element.content.subtext || ""}
              onChange={(e) => updateContent({ subtext: e.target.value })}
              aria-label={__("Descripción")}
              rows={3}
              placeholder={__("Describe brevemente la imagen")}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{__("Enlace (opcional)")}</label>
            <input
              type="url"
              value={element.content.linkUrl || ""}
              onChange={(e) => updateContent({ linkUrl: e.target.value })}
              aria-label={__("Enlace (opcional)")}
              placeholder="https://..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <SelectControl
            label={__("Abrir en")}
            value={element.style.linkTarget || "_self"}
            onChange={(v) => updateStyle({ linkTarget: v as ElementStyle["linkTarget"] })}
            options={[
              { label: "Misma ventana", value: "_self" },
              { label: "Nueva ventana", value: "_blank" },
            ]}
          />
        </>
      )}

      {element.type === ElementType.ANIMATED_HEADLINE && (
        <>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{__("Texto normal")}</label>
            <input
              type="text"
              value={element.content.text || ""}
              onChange={(e) => updateContent({ text: e.target.value })}
              aria-label={__("Texto normal")}
              placeholder={__("Diseña más rápido con")}
              className="vbe-field"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{__("Texto resaltado")}</label>
            <input
              type="text"
              value={element.content.subtext || ""}
              onChange={(e) => updateContent({ subtext: e.target.value })}
              aria-label={__("Texto resaltado")}
              placeholder={__("Velocita Builder")}
              className="vbe-field"
            />
          </div>
          <SelectControl
            label={__("Animación")}
            value={element.content.headlineAnimation || "fade"}
            onChange={(v) => updateContent({ headlineAnimation: v as "fade" | "underline" })}
            options={[
              { label: "Aparición (fade)", value: "fade" },
              { label: "Subrayado", value: "underline" },
            ]}
          />
          <p className="vbe-help">
            {__("Respeta prefers-reduced-motion: sin animación si el visitante la desactiva.")}
          </p>
        </>
      )}

      {element.type === ElementType.TABLE_OF_CONTENTS && (
        <ListItemsPanel
          title={__("Tabla de contenidos")}
          items={element.content.items || []}
          onChange={(items) => updateContent({ items })}
          defaultItem={{ text: "Nueva sección", linkUrl: "#nueva-seccion", level: 1 }}
          showLevel
          addLabel={__("Añadir ancla")}
        />
      )}

      {element.type === ElementType.TESTIMONIAL_CAROUSEL && (
        <>
          <TestimonialItemsPanel
            items={element.content.items || []}
            onChange={(items) => updateContent({ items })}
          />
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <label className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
              <span>{__("Reproduccion automatica")}</span>
              <input
                type="checkbox"
                checked={element.content.autoplay === true}
                onChange={(event) => updateContent({ autoplay: event.target.checked })}
                aria-label={__("Reproduccion automatica")}
                className="accent-indigo-600 rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
              <span>{__("Mostrar puntos de navegacion")}</span>
              <input
                type="checkbox"
                checked={element.content.showDots !== false}
                onChange={(event) => updateContent({ showDots: event.target.checked })}
                aria-label={__("Mostrar puntos de navegacion")}
                className="accent-indigo-600 rounded cursor-pointer"
              />
            </label>
            <p className="vbe-help">
              {__("El autoplay se pausa al pasar el raton o enfocar y respeta prefers-reduced-motion.")}
            </p>
          </div>
        </>
      )}

      {element.type === ElementType.PROGRESS_TRACKER && (() => {
        const steps = Array.isArray(element.content.steps) ? element.content.steps : [];
        const activeStep = Math.max(1, Number(element.content.activeStep) || 1);        return (
          <>
            <ProgressStepsPanel
              steps={steps}
              onChange={(nextSteps) => updateContent({ steps: nextSteps })}
            />
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
              <div className="space-y-1">
                <label htmlFor={`vb-active-step-${element.id}`} className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {__("Paso activo (1-based)")}
                </label>
                <input
                  id={`vb-active-step-${element.id}`}
                  type="number"
                  min={1}
                  max={Math.max(1, steps.length || 3)}
                  value={activeStep}
                  onChange={(event) => updateContent({ activeStep: Math.max(1, parseInt(event.target.value, 10) || 1) })}
                  className="vbe-field w-full"
                />
              </div>
              <SelectControl
                label={__("Orientacion")}
                value={element.content.orientation === "vertical" ? "vertical" : "horizontal"}
                onChange={(value) => updateContent({ orientation: value as "horizontal" | "vertical" })}
                options={[
                  { label: "Horizontal", value: "horizontal" },
                  { label: "Vertical", value: "vertical" },
                ]}
              />
              <p className="vbe-help">{__("En movil, la orientacion horizontal pasa a vertical.")}</p>
            </div>
          </>
        );
      })()}

      {element.type === ElementType.SITEMAP && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
          <SelectControl
            label={__("Tipo de contenido")}
            value={element.content.postType === "post" ? "post" : "page"}
            onChange={(value) => updateContent({ postType: value as "page" | "post" })}
            options={[
              { label: "Paginas", value: "page" },
              { label: "Entradas", value: "post" },
            ]}
          />
          <label className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
            <span>{__("Incluir entradas")}</span>
            <input
              type="checkbox"
              checked={element.content.showPosts === true}
              onChange={(event) => updateContent({ showPosts: event.target.checked })}
              aria-label={__("Incluir entradas")}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </label>
          <SelectControl
            label={__("Orden")}
            value={element.content.orderBy === "menu_order" ? "menu_order" : "title"}
            onChange={(value) => updateContent({ orderBy: value as "menu_order" | "title" })}
            options={[
              { label: "Titulo", value: "title" },
              { label: "Orden de menu", value: "menu_order" },
            ]}
          />
          <div className="space-y-1">
            <label htmlFor={`vb-sitemap-depth-${element.id}`} className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {__("Profundidad (0 = todas)")}
            </label>
            <input
              id={`vb-sitemap-depth-${element.id}`}
              type="number"
              min={0}
              max={10}
              value={Number(element.content.depth) || 0}
              onChange={(event) => updateContent({ depth: Math.max(0, parseInt(event.target.value, 10) || 0) })}
              className="vbe-field w-full"
            />
          </div>
          <p className="vbe-help">{__("El frontend excluye paginas y entradas marcadas como noindex.")}</p>
        </div>
      )}

      {element.type === ElementType.SITE_TITLE && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
          <SelectControl
            label={__("Nivel del titulo")}
            value={element.content.level === "h1" ? "h1" : element.content.level === "h3" ? "h3" : "h2"}
            onChange={(value) => updateContent({ level: value as "h1" | "h2" | "h3" })}
            options={[
              { label: "H1", value: "h1" },
              { label: "H2", value: "h2" },
              { label: "H3", value: "h3" },
            ]}
          />
          <label className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
            <span>{__("Enlazar a la portada")}</span>
            <input
              type="checkbox"
              checked={element.content.linkHome !== false}
              onChange={(event) => updateContent({ linkHome: event.target.checked })}
              aria-label={__("Enlazar a la portada")}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </label>
          <p className="vbe-help">{__("Usa el nombre del sitio configurado en WordPress.")}</p>
        </div>
      )}

      {element.type === ElementType.PRICE_LIST && (
        <>
          <PriceListItemsPanel
            items={element.content.items || []}
            onChange={(items) => updateContent({ items })}
          />
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="flex items-center justify-between gap-2 text-[11px] text-slate-700">
              <span>{__("Mostrar separadores entre elementos")}</span>
              <input
                type="checkbox"
                checked={element.content.showDividers !== false}
                onChange={(event) => updateContent({ showDividers: event.target.checked })}
                aria-label={__("Mostrar separadores entre elementos")}
                className="rounded accent-indigo-600 cursor-pointer"
              />
            </label>
            <p className="vbe-help mt-2">
              {__("El precio se alinea al final de cada fila; en movil pasa debajo del nombre.")}
            </p>
          </div>
        </>
      )}

      {element.type === ElementType.HOTSPOT && (
        <HotspotPanel element={element} updateContent={updateContent} />
      )}

      {element.type === ElementType.SOUNDCLOUD && (() => {
        const url = element.content.url || "";
        const embed = soundcloudEmbedUrl(url, element.content.color || "");
        return (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
            <div className="space-y-1.5">
              <label htmlFor={`vb-soundcloud-url-${element.id}`} className="vbe-label">
                {__("URL de SoundCloud")}
              </label>
              <input
                id={`vb-soundcloud-url-${element.id}`}
                type="url"
                value={url}
                onChange={(event) => updateContent({ url: event.target.value })}
                placeholder="https://soundcloud.com/artista/tema"
                aria-describedby={`vb-soundcloud-help-${element.id}`}
                className="vbe-field font-mono"
              />
              <p id={`vb-soundcloud-help-${element.id}`} className="vbe-help">
                {__("Solo enlaces https de soundcloud.com o on.soundcloud.com. No se cargan SDKs externos.")}
              </p>
              {url && !embed && (
                <p className="text-[10px] font-semibold text-amber-600">
                  {__("La URL no es valida. Se mostrara un estado vacio en el frontend.")}
                </p>
              )}
            </div>

            <SelectControl
              label={__("Altura del reproductor")}
              value={String(element.content.height === 300 || element.content.height === 450 ? element.content.height : 166)}
              onChange={(value) => updateContent({ height: Number(value) as 166 | 300 | 450 })}
              options={[
                { label: "166 px", value: "166" },
                { label: "300 px", value: "300" },
                { label: "450 px", value: "450" },
              ]}
            />

            <div className="space-y-1.5">
              <label htmlFor={`vb-soundcloud-color-${element.id}`} className="vbe-label">
                {__("Color de acento (opcional)")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={`vb-soundcloud-color-${element.id}`}
                  type="text"
                  value={element.content.color || ""}
                  onChange={(event) => updateContent({ color: event.target.value })}
                  placeholder="ff5500"
                  maxLength={7}
                  aria-describedby={`vb-soundcloud-color-help-${element.id}`}
                  className="vbe-field flex-1 font-mono"
                />
                <span
                  aria-hidden="true"
                  className="h-8 w-8 shrink-0 rounded-lg border border-slate-200"
                  style={{ background: /^#?[0-9a-fA-F]{6}$/.test((element.content.color || "").trim()) ? `#${(element.content.color || "").trim().replace(/^#/, "")}` : "#e2e8f0" }}
                />
              </div>
              <p id={`vb-soundcloud-color-help-${element.id}`} className="vbe-help">
                {__("Hex de 6 digitos, con o sin #. Si no es valido se usa el color de SoundCloud.")}
              </p>
            </div>
          </div>
        );
      })()}

      {element.type === ElementType.SHORTCODE && (
        <div className="space-y-1.5">
          <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{__("Shortcode")}</label>
          {canUseCodeWidgets() ? (
            <>
              <textarea
                value={element.content.shortcode || ""}
                onChange={(e) => updateContent({ shortcode: e.target.value })}
                aria-label={__("Shortcode")}
                rows={3}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-400 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                placeholder="[contact-form-7 id=&quot;123&quot;]"
              />
              <p className="vbe-help">
                {__("Se ejecuta en el frontend con do_shortcode. En el editor solo se muestra como texto seguro.")}
              </p>
            </>
          ) : (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-700">
              {__("Necesitas el permiso code para insertar o editar shortcodes.")}
            </p>
          )}
        </div>
      )}

      {element.type === ElementType.SECTION && <SectionPanel style={element.style} updateStyle={updateStyle} />}
      {element.type === ElementType.CONTAINER && <ContainerPanel style={element.style} updateStyle={updateStyle} />}

      {element.type === ElementType.POPUP && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            {__("Comportamiento del Popup")}
          </span>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            {__("Configura cuando se abre (tiempo, scroll, intencion de salida) y con que frecuencia se muestra a cada visitante.")}
          </p>
          <button
            type="button"
            onClick={() => onConfigurePopup?.()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-lg transition-colors cursor-pointer"
          >
            {__("Configurar disparadores")}
          </button>
        </div>
      )}
    </div>
  );
}
