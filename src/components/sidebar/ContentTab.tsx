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
        return (
          <div key={field.key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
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
                value={value}
                onChange={(e) => updateContent({ [field.key]: e.target.value } as Partial<PageElement["content"]>)}
                placeholder={field.placeholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[80px]"
              />
            ) : (
              <input
                type="text"
                value={value}
                onChange={(e) => updateContent({ [field.key]: e.target.value } as Partial<PageElement["content"]>)}
                placeholder={field.placeholder}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            )}
            {(element.type === ElementType.HEADING || element.type === ElementType.PARAGRAPH) && field.key === "text" && (
              <p className="text-[9px] leading-relaxed text-slate-400">
                Acepta HTML: &lt;strong&gt;, &lt;em&gt;, &lt;a&gt;, &lt;ul&gt;, &lt;ol&gt;. Doble clic en el canvas para editar con la barra de formato.
              </p>
            )}
          </div>
        );
      })}

      {element.type === ElementType.ICON_BOX && (
        <IconPicker
          label="Icono"
          value={element.content.iconId || ""}
          onChange={(iconId) => updateContent({ iconId })}
        />
      )}

      {element.type === ElementType.BUTTON && (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Etiqueta del Botón
              </label>
              <DynamicTagPicker
                onSelectTag={(tag) =>
                  updateContent({ label: (element.content.label || "") + tag })
                }
              />
            </div>
            <input
              type="text"
              value={element.content.label || ""}
              onChange={(e) => updateContent({ label: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="Saber Más"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                URL del Enlace
              </label>
              <DynamicTagPicker
                onSelectTag={(tag) =>
                  updateContent({ linkUrl: (element.content.linkUrl || "") + tag })
                }
              />
            </div>
            <input
              type="url"
              value={element.content.linkUrl || ""}
              onChange={(e) => updateContent({ linkUrl: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="https://..."
            />
          </div>
          <SelectControl
            label="Abrir en"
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
            URLs de imagenes (una por linea o separadas por comas)
          </label>
          <textarea
            value={element.content.text || ""}
            onChange={(e) => updateContent({ text: e.target.value })}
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
              Pestanas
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
            Fecha objetivo
          </label>
          <input
            type="text"
            value={element.content.text || ""}
            onChange={(e) => updateContent({ text: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            placeholder="2027-01-01 00:00"
          />
        </div>
      )}

      {element.type === ElementType.POST_INFO && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Mostrar en la info</span>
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
            Ajustes de listado
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Post type</label>
              <input
                value={element.content.archivePostType || (element.type === ElementType.PORTFOLIO ? "portfolio" : "post")}
                onChange={(e) => updateContent({ archivePostType: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700 font-mono"
                placeholder="post"
              />
            </div>
            <div>
              <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Límite</label>
              <input
                type="number"
                min={1}
                max={24}
                value={element.content.archiveLimit || 6}
                onChange={(e) => updateContent({ archiveLimit: Number(e.target.value) })}
                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-700"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Columnas</label>
              <select value={element.content.archiveColumns || "3"} onChange={(e) => updateContent({ archiveColumns: e.target.value as any })} className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px]">
                <option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option>
              </select>
            </div>
            <label className="mt-4 flex items-center gap-1 text-[10px] text-slate-600">
              <input type="checkbox" checked={element.content.showExcerpt !== false} onChange={(e) => updateContent({ showExcerpt: e.target.checked })} /> Extracto
            </label>
          </div>
          <p className="text-[9px] text-slate-400">
            En archivos y búsqueda se usa el query principal; fuera de ellos se consulta el post type indicado.
          </p>
        </div>
      )}

      {element.type === ElementType.POST_TITLE && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-[9px] text-slate-500">
          El título real de la entrada se toma del query de WordPress.
        </div>
      )}

      {element.type === ElementType.MENU && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Menu de WordPress
            </label>
            <select
              value={String(element.content.menuId || "")}
              onChange={(e) => updateContent({ menuId: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">Selecciona un menu...</option>
              {(((window as any).velocita_wp_config?.menus || []) as Array<{ id: string; name: string }>).map((menu) => (
                <option key={menu.id} value={String(menu.id)}>{menu.name}</option>
              ))}
            </select>
            <p className="text-[9px] text-slate-400">
              Si no eliges menu se usa la ubicacion del tema o el primer menu disponible.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Ubicacion del tema (fallback)
            </label>
            <select
              value={element.content.menuLocation || ""}
              onChange={(e) => updateContent({ menuLocation: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">Ninguna</option>
              {Object.entries(((window as any).velocita_wp_config?.menu_locations || {}) as Record<string, string>).map(([slug, label]) => (
                <option key={slug} value={slug}>{label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <SelectControl
              label="Disposicion"
              value={element.content.menuLayout || "horizontal"}
              onChange={(value) => updateContent({ menuLayout: value as "horizontal" | "vertical" })}
              options={[
                { label: "Horizontal", value: "horizontal" },
                { label: "Vertical", value: "vertical" },
              ]}
            />
            <SelectControl
              label="Submenus"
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
              label="Columnas del mega menu"
              value={String(element.content.megaColumns || 3)}
              onChange={(value) => updateContent({ megaColumns: Number(value) })}
              options={[2, 3, 4, 5].map((value) => ({ label: String(value), value: String(value) }))}
            />
          )}

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Responsive
            </span>
            <SelectControl
              label="Comportamiento movil"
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
                label="Breakpoint"
                value={element.content.mobileBreakpoint || "768"}
                onChange={(value) => updateContent({ mobileBreakpoint: value })}
                options={[
                  { label: "480 px", value: "480" },
                  { label: "768 px", value: "768" },
                  { label: "1024 px", value: "1024" },
                ]}
              />
              <SelectControl
                label="Posicion off-canvas"
                value={element.content.offcanvasPosition || "right"}
                onChange={(value) => updateContent({ offcanvasPosition: value as "left" | "right" })}
                options={[
                  { label: "Derecha", value: "right" },
                  { label: "Izquierda", value: "left" },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Texto del boton
              </label>
              <input
                type="text"
                value={element.content.menuToggleLabel || "Menu"}
                onChange={(e) => updateContent({ menuToggleLabel: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>
      )}

      {element.type === ElementType.STAT_CARD && (
        <>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Etiqueta
            </label>
            <input
              type="text"
              value={element.content.text || ""}
              onChange={(e) => updateContent({ text: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              placeholder="Métrica"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Valor
              </label>
              <input
                type="text"
                value={element.content.statValue || ""}
                onChange={(e) => updateContent({ statValue: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                placeholder="100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Sufijo
              </label>
              <input
                type="text"
                value={element.content.statSuffix || ""}
                onChange={(e) =>
                  updateContent({ statSuffix: e.target.value })
                }
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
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
            Código HTML
          </label>
          <textarea
            value={element.content.html || ""}
            onChange={(e) => updateContent({ html: e.target.value })}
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
            Integración de CRM / Email Marketing
          </span>
          <SelectControl
            label="Plataforma CRM"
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
                ID de Lista Mailchimp
              </label>
              <input
                type="text"
                value={element.content.mailchimpList || ""}
                onChange={(e) => updateContent({ mailchimpList: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: a1b2c3d4"
              />
            </div>
          )}
          {element.content.crmProvider === "convertkit" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                ID de Formulario ConvertKit
              </label>
              <input
                type="text"
                value={element.content.convertkitFormId || ""}
                onChange={(e) => updateContent({ convertkitFormId: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: 1234567"
              />
            </div>
          )}
          {element.content.crmProvider === "activecampaign" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                ID de Lista ActiveCampaign
              </label>
              <input
                type="text"
                value={element.content.activecampaignListId || ""}
                onChange={(e) => updateContent({ activecampaignListId: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: 1"
              />
            </div>
          )}
          {element.content.crmProvider === "brevo" && (
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                ID de Lista Brevo (Sendinblue)
              </label>
              <input
                type="text"
                value={element.content.brevoListId || ""}
                onChange={(e) => updateContent({ brevoListId: e.target.value })}
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
                placeholder="ej: 2"
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              URL de Webhook (Zapier / Make)
            </label>
            <input
              type="url"
              value={element.content.webhookUrl || ""}
              onChange={(e) => updateContent({ webhookUrl: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-mono"
              placeholder="https://hooks.zapier.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Email Destino
            </label>
            <input
              type="email"
              value={element.content.emailTo || ""}
              onChange={(e) => updateContent({ emailTo: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
              placeholder="admin@misitio.com"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              URL de Redirección
            </label>
            <input
              type="url"
              value={element.content.redirectUrl || ""}
              onChange={(e) => updateContent({ redirectUrl: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
              placeholder="/gracias"
            />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_MINI_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Ajustes del Carrito Flotante (Mini-Cart)
          </span>
          <SelectControl
            label="Icono del Carrito"
            value={element.content.cartIcon || "shopping-bag"}
            onChange={(v) => updateContent({ cartIcon: v as any })}
            options={[
              { label: "Bolsa de Compras", value: "shopping-bag" },
              { label: "Carrito de Compras", value: "shopping-cart" },
              { label: "Cesta", value: "basket" },
            ]}
          />
          <SelectControl
            label="Posición del Panel Off-Canvas"
            value={element.content.drawerPosition || "right"}
            onChange={(v) => updateContent({ drawerPosition: v as any })}
            options={[
              { label: "Derecha", value: "right" },
              { label: "Izquierda", value: "left" },
            ]}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar Contador (Badge)</span>
            <input
              type="checkbox"
              checked={element.content.showBadge !== false}
              onChange={(e) => updateContent({ showBadge: e.target.checked })}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar Subtotal en Cabecera</span>
            <input
              type="checkbox"
              checked={element.content.showSubtotal !== false}
              onChange={(e) => updateContent({ showSubtotal: e.target.checked })}
              className="accent-indigo-600 rounded cursor-pointer"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Texto Botón "Ver Carrito"
            </label>
            <input
              type="text"
              value={element.content.cartButtonText || "Ver Carrito"}
              onChange={(e) => updateContent({ cartButtonText: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
              Texto Botón "Finalizar Compra"
            </label>
            <input
              type="text"
              value={element.content.checkoutButtonText || "Finalizar Compra"}
              onChange={(e) => updateContent({ checkoutButtonText: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700"
            />
          </div>
        </div>
      )}

      {element.type === ElementType.ADD_TO_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Botón Carrito
          </span>
          <label className="text-xs font-medium text-slate-700 block">ID del producto</label>
          <input
            type="number"
            min={0}
            value={element.content.productId || ""}
            onChange={(e) => {
              const id = parseInt(e.target.value, 10);
              updateContent({ productId: Number.isFinite(id) && id > 0 ? id : undefined });
            }}
            placeholder="Vacío = producto actual"
            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <p className="text-[10px] text-slate-400">Déjalo vacío en plantillas de producto para usar el producto que se está viendo.</p>
        </div>
      )}

      {element.type === ElementType.WC_MENU_CART && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Carrito del Menú
          </span>
          <SelectControl
            label="Icono"
            value={element.content.cartIcon || "shopping-cart"}
            onChange={(v) => updateContent({ cartIcon: v as any })}
            options={[
              { label: "Carrito de Compras", value: "shopping-cart" },
              { label: "Bolsa de Compras", value: "shopping-bag" },
              { label: "Cesta", value: "basket" },
            ]}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar contador</span>
            <input type="checkbox" checked={element.content.menuCartShowCount !== false} onChange={(e) => updateContent({ menuCartShowCount: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Mostrar subtotal</span>
            <input type="checkbox" checked={element.content.menuCartShowSubtotal !== false} onChange={(e) => updateContent({ menuCartShowSubtotal: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_PRODUCT_CATEGORIES && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Categorías de Producto
          </span>
          <SelectControl
            label="Diseño"
            value={element.content.categoriesLayout || "grid"}
            onChange={(v) => updateContent({ categoriesLayout: v as any })}
            options={[
              { label: "Rejilla", value: "grid" },
              { label: "Lista", value: "list" },
            ]}
          />
          {element.content.categoriesLayout !== "list" && (
            <SelectControl
              label="Columnas"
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
            <span className="text-xs font-medium text-slate-700">Mostrar número de productos</span>
            <input type="checkbox" checked={element.content.categoriesShowCount !== false} onChange={(e) => updateContent({ categoriesShowCount: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.WC_PURCHASE_SUMMARY && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Resumen de Compra
          </span>
          <SelectControl
            label="Contexto"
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
            <span className="text-xs font-medium text-slate-700">Mostrar cantidad disponible</span>
            <input type="checkbox" checked={element.content.stockShowQuantity !== false} onChange={(e) => updateContent({ stockShowQuantity: e.target.checked })} className="accent-indigo-600 rounded cursor-pointer" />
          </div>
        </div>
      )}

      {element.type === ElementType.SECTION && <SectionPanel style={element.style} updateStyle={updateStyle} />}
      {element.type === ElementType.CONTAINER && <ContainerPanel style={element.style} updateStyle={updateStyle} />}

      {element.type === ElementType.POPUP && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
            Comportamiento del Popup
          </span>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            Configura cuando se abre (tiempo, scroll, intencion de salida) y con que frecuencia se muestra a cada visitante.
          </p>
          <button
            type="button"
            onClick={() => onConfigurePopup?.()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-lg transition-colors cursor-pointer"
          >
            Configurar disparadores
          </button>
        </div>
      )}
    </div>
  );
}
