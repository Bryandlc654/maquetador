/**
 * WooCommerce — render de widgets en el canvas del editor.
 *
 * Modulo extraido de renderWidgetContent.tsx sin cambios de comportamiento:
 * el cuerpo de cada case se conserva tal cual y solo se agrupa por dominio.
 */
import React from "react";
import { ElementType } from "../../../types";
import { WidgetRenderContext } from "./shared";
import { __ } from "../../../i18n";

/** Tipos de widget que resuelve este modulo. */
export const woocommerceTypes: readonly ElementType[] = [
  ElementType.ADD_TO_CART,
  ElementType.WC_PRODUCT_TITLE,
  ElementType.WC_PRODUCT_PRICE,
  ElementType.WC_PRODUCT_RATING,
  ElementType.WC_PRODUCT_DESCRIPTION,
  ElementType.WC_PRODUCT_GALLERY,
  ElementType.WC_PRODUCT_ADD_TO_CART,
  ElementType.WC_PRODUCT_META,
  ElementType.WC_PRODUCT_TABS,
  ElementType.WC_RELATED_PRODUCTS,
  ElementType.WC_BREADCRUMBS,
  ElementType.WC_CART_PAGE,
  ElementType.WC_CHECKOUT_PAGE,
  ElementType.WC_MINI_CART,
  ElementType.WC_NOTICES,
  ElementType.WC_ACCOUNT_PAGE,
  ElementType.WC_PRODUCT_STOCK,
  ElementType.WC_PRODUCT_ADDITIONAL_INFO,
  ElementType.WC_PURCHASE_SUMMARY,
  ElementType.WC_MENU_CART,
  ElementType.WC_PRODUCT_CATEGORIES,
  ElementType.WC_CROSS_SELLS,
  ElementType.WC_UPSELLS,
];

export function renderWooCommerceWidget(ctx: WidgetRenderContext): React.ReactNode {
  const { element, inlineStyle, resolveText, s } = ctx;

  switch (element.type) {
    case ElementType.ADD_TO_CART:
      return <div style={inlineStyle as React.CSSProperties}><button style={{ display: "inline-block", padding: "12px 24px", backgroundColor: "#6366f1", color: "#fff", border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>{__("Añadir al carrito")}</button><span style={{ display: "block", marginTop: "4px", fontSize: "10px", color: "#94a3b8" }}>{__("Selecciona un producto en la pestaña Contenido")}</span></div>;
    case ElementType.WC_PRODUCT_TITLE:
      return <h1 style={{ ...inlineStyle, fontSize: s.fontSize || "28px", fontWeight: s.fontWeight || "800", color: s.textColor || "#0f172a", margin: "0 0 12px 0" } as React.CSSProperties}>{resolveText(element.content.text) || "Camiseta Premium Velocity"}</h1>;
    case ElementType.WC_PRODUCT_PRICE:
      return <div style={{ ...inlineStyle, fontSize: s.fontSize || "24px", fontWeight: "700", color: s.textColor || "#4f46e5", display: "flex", alignItems: "center", gap: "8px" } as React.CSSProperties}><span style={{ textDecoration: "line-through", color: "#94a3b8", fontSize: "16px", fontWeight: "400" }}>$49.99</span><span>$29.99</span></div>;
    case ElementType.WC_PRODUCT_RATING:
      return <div style={{ ...inlineStyle, display: "flex", alignItems: "center", gap: "6px", fontSize: "14px" } as React.CSSProperties}><span style={{ color: "#fbbf24" }}>★★★★★</span><span style={{ color: "#64748b", fontSize: "12px" }}>{__("(12 valoraciones de clientes)")}</span></div>;
    case ElementType.WC_PRODUCT_DESCRIPTION:
      return <div style={{ ...inlineStyle, fontSize: s.fontSize || "14px", color: s.textColor || "#475569", lineHeight: "1.7" } as React.CSSProperties}>{element.content.text || "Camiseta deportiva ultra ligera confeccionada en algodón orgánico de alta densidad. Diseñada para ofrecer máxima respirabilidad y confort durante todo el día."}</div>;
    case ElementType.WC_PRODUCT_GALLERY:
      return (
        <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
          <div style={{ width: "100%", height: "360px", background: "#f8fafc", borderRadius: "12px", border: "1px solid #e2e8f0", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
            <img src="https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800" alt={__("Producto Principal")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} style={{ width: "64px", height: "64px", borderRadius: "8px", border: i === 1 ? "2px solid #4f46e5" : "1px solid #e2e8f0", overflow: "hidden", background: "#f1f5f9" }}>
                <img src={`https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=200`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
            ))}
          </div>
        </div>
      );
    case ElementType.WC_PRODUCT_ADD_TO_CART:
      return (
        <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", gap: "12px", background: "#f8fafc", padding: "16px", borderRadius: "12px", border: "1px solid #e2e8f0" } as React.CSSProperties}>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <label style={{ fontSize: "11px", fontWeight: 700, color: "#475569", textTransform: "uppercase" }}>{__("Talla")}</label>
            <select style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px", background: "#fff" }}><option>{__("M — Mediano")}</option><option>{__("S — Pequeño")}</option><option>{__("L — Grande")}</option></select>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", border: "1px solid #cbd5e1", borderRadius: "6px", overflow: "hidden", background: "#fff" }}>
              <button style={{ padding: "8px 12px", border: "none", background: "#f1f5f9", cursor: "pointer" }}>-</button>
              <input type="text" defaultValue="1" style={{ width: "36px", textAlign: "center", border: "none", fontSize: "13px" }} />
              <button style={{ padding: "8px 12px", border: "none", background: "#f1f5f9", cursor: "pointer" }}>+</button>
            </div>
            <button style={{ flex: 1, padding: "12px 24px", background: s.backgroundColor || "#4f46e5", color: s.textColor || "#fff", border: "none", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "14px" }}>
              {__("Añadir al carrito")}
            </button>
          </div>
        </div>
      );
    case ElementType.WC_PRODUCT_META:
      return (
        <div style={{ ...inlineStyle, fontSize: "12px", color: "#64748b", display: "flex", flexDirection: "column", gap: "4px", borderTop: "1px solid #e2e8f0", paddingTop: "12px" } as React.CSSProperties}>
          <div><strong style={{ color: "#334155" }}>{__("SKU:")}</strong> VEL-2026-PROD</div>
          <div><strong style={{ color: "#334155" }}>{__("Categoría:")}</strong> <span style={{ color: "#4f46e5" }}>{__("Ropa Deportiva")}</span></div>
          <div><strong style={{ color: "#334155" }}>{__("Etiquetas:")}</strong> Premium, Algodón, Verano</div>
        </div>
      );
    case ElementType.WC_PRODUCT_TABS:
      return (
        <div style={{ ...inlineStyle, border: "1px solid #e2e8f0", borderRadius: "12px", overflow: "hidden" } as React.CSSProperties}>
          <div style={{ display: "flex", background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
            <button style={{ padding: "12px 20px", border: "none", background: "#fff", borderBottom: "2px solid #4f46e5", fontWeight: "700", color: "#4f46e5", cursor: "pointer", fontSize: "13px" }}>{__("Descripción")}</button>
            <button style={{ padding: "12px 20px", border: "none", background: "transparent", color: "#64748b", cursor: "pointer", fontSize: "13px" }}>{__("Información adicional")}</button>
            <button style={{ padding: "12px 20px", border: "none", background: "transparent", color: "#64748b", cursor: "pointer", fontSize: "13px" }}>{__("Reseñas (12)")}</button>
          </div>
          <div style={{ padding: "20px", fontSize: "13px", color: "#475569", lineHeight: "1.7" }}>
            {__("Detalles extendidos del producto de WooCommerce. Incluye especificaciones técnicas, materiales de confección e instrucciones de lavado.")}
          </div>
        </div>
      );
    case ElementType.WC_RELATED_PRODUCTS:
      return (
        <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
          <h3 style={{ fontSize: "18px", fontWeight: "700", color: "#0f172a", marginBottom: "16px" }}>{__("Productos Relacionados")}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "12px" }}>
                <div style={{ height: "120px", background: "#f1f5f9", borderRadius: "6px", marginBottom: "8px" }} />
                <div style={{ fontSize: "12px", fontWeight: "600", color: "#1e293b" }}>Producto Relacionado {i}</div>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#4f46e5", marginTop: "4px" }}>$19.99</div>
              </div>
            ))}
          </div>
        </div>
      );
    case ElementType.WC_BREADCRUMBS:
      return (
        <div style={{ ...inlineStyle, fontSize: "12px", color: "#64748b", display: "flex", gap: "6px", alignItems: "center" } as React.CSSProperties}>
          <span>{__("Inicio")}</span><span>/</span><span>{__("Tienda")}</span><span>/</span><span>{__("Ropa")}</span><span>/</span><span style={{ color: "#0f172a", fontWeight: "600" }}>{__("Camiseta Premium")}</span>
        </div>
      );
    case ElementType.WC_CART_PAGE:
      return (
        <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px", width: "100%" } as React.CSSProperties}>
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700", marginBottom: "16px" }}>{__("Carrito de Compras (2 productos)")}</h3>
            <table style={{ width: "100%", fontSize: "13px", textAlign: "left", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #e2e8f0", color: "#64748b" }}>
                  <th style={{ paddingBottom: "8px" }}>{__("Producto")}</th>
                  <th style={{ paddingBottom: "8px" }}>{__("Precio")}</th>
                  <th style={{ paddingBottom: "8px" }}>{__("Cantidad")}</th>
                  <th style={{ paddingBottom: "8px" }}>{__("Subtotal")}</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "12px 0", fontWeight: "600" }}>{__("Camiseta Premium Velocity")}</td>
                  <td>$29.99</td>
                  <td>1</td>
                  <td style={{ fontWeight: "700" }}>$29.99</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>{__("Totales del Carrito")}</h3>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}><span>{__("Subtotal")}</span><span>$29.99</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "800", color: "#4f46e5", borderTop: "1px solid #cbd5e1", paddingTop: "8px" }}><span>{__("Total")}</span><span>$29.99</span></div>
            <button style={{ padding: "12px", background: "#4f46e5", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "13px", marginTop: "8px" }}>{__("Finalizar Compra")}</button>
          </div>
        </div>
      );
    case ElementType.WC_CHECKOUT_PAGE:
      return (
        <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "24px", width: "100%" } as React.CSSProperties}>
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>{__("Detalles de Facturación")}</h3>
            <input type="text" placeholder={__("Nombre completo")} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} />
            <input type="email" placeholder={__("Correo electrónico")} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} />
            <input type="text" placeholder={__("Dirección de envío")} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "13px" }} />
          </div>
          <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700" }}>{__("Tu Pedido")}</h3>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}><span>{__("Camiseta Premium x1")}</span><span>$29.99</span></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "800", color: "#4f46e5", borderTop: "1px solid #cbd5e1", paddingTop: "8px" }}><span>{__("Total")}</span><span>$29.99</span></div>
            <button style={{ padding: "12px", background: "#10b981", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "700", cursor: "pointer", fontSize: "14px", marginTop: "8px" }}>{__("Realizar el pedido")}</button>
          </div>
        </div>
      );
    case ElementType.WC_MINI_CART:
      return (
        <div style={{ ...inlineStyle, display: "inline-flex", alignItems: "center", gap: "8px", position: "relative" } as React.CSSProperties}>
          <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "8px 14px", backgroundColor: s.backgroundColor || "#1e293b", color: s.textColor || "#ffffff", border: "none", borderRadius: s.borderRadius || "8px", fontWeight: "600", fontSize: "13px", cursor: "pointer", position: "relative" }}>
            <span>🛍️</span>
            {element.content.showSubtotal !== false && <span style={{ fontWeight: "700" }}>$29.99</span>}
            {element.content.showBadge !== false && (
              <span style={{ position: "absolute", top: "-6px", right: "-6px", backgroundColor: "#ef4444", color: "#ffffff", borderRadius: "9999px", width: "18px", height: "18px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "800" }}>
                2
              </span>
            )}
          </button>
        </div>
      );
    case ElementType.WC_NOTICES:
      return (
        <div style={{ ...inlineStyle, display: "flex", flexDirection: "column", gap: "8px", width: "100%" } as React.CSSProperties}>
          <div style={{ padding: "12px 16px", borderRadius: "8px", border: "1px solid #86efac", background: "#f0fdf4", color: "#166534", fontSize: "13px" }}>{__("Producto añadido correctamente al carrito.")}</div>
          <div style={{ padding: "12px 16px", borderRadius: "8px", border: "1px solid #fca5a5", background: "#fef2f2", color: "#991b1b", fontSize: "13px" }}>{__("La cantidad solicitada supera el stock disponible.")}</div>
        </div>
      );
    case ElementType.WC_ACCOUNT_PAGE:
      return (
        <div style={{ ...inlineStyle, display: "grid", gridTemplateColumns: "220px 1fr", gap: "24px", width: "100%" } as React.CSSProperties}>
          <aside style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "16px", fontSize: "13px" }}>
            {["Escritorio", "Pedidos", "Descargas", "Direcciones", "Detalles de la cuenta", "Cerrar sesión"].map((item, index) => (
              <div key={item} style={{ padding: "8px 10px", borderRadius: "6px", background: index === 0 ? "#e0e7ff" : "transparent", color: index === 0 ? "#4338ca" : "#475569", fontWeight: index === 0 ? 700 : 500 }}>{item}</div>
            ))}
          </aside>
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "24px" }}>
            <h3 style={{ margin: "0 0 12px", fontSize: "18px", fontWeight: 700 }}>{__("Mi cuenta")}</h3>
            <p style={{ margin: 0, fontSize: "13px", color: "#64748b", lineHeight: 1.7 }}>{__("Contenido de la cuenta de cliente: pedidos, direcciones, descargas y datos personales.")}</p>
          </div>
        </div>
      );
    case ElementType.WC_PRODUCT_STOCK:
      return (
        <div style={{ ...inlineStyle, display: "inline-flex", alignItems: "center", gap: "8px", padding: "8px 12px", borderRadius: "9999px", background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#047857", fontSize: "12px", fontWeight: 700 } as React.CSSProperties}>
          <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
          {__("En stock · 24 unidades disponibles")}
        </div>
      );
    case ElementType.WC_PRODUCT_ADDITIONAL_INFO:
      return (
        <div style={{ ...inlineStyle, width: "100%", border: "1px solid #e2e8f0", borderRadius: "10px", overflow: "hidden" } as React.CSSProperties}>
          <div style={{ padding: "12px 16px", background: "#f8fafc", fontWeight: 700, fontSize: "13px", color: "#334155" }}>{__("Información adicional")}</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <tbody>
              {[["Peso", "0.45 kg"], ["Dimensiones", "30 × 20 × 5 cm"], ["Material", "Algodón orgánico"], ["Color", "Azul marino"]].map(([key, value]) => (
                <tr key={key} style={{ borderTop: "1px solid #f1f5f9" }}>
                  <th style={{ textAlign: "left", padding: "10px 16px", color: "#64748b", fontWeight: 600, width: "35%" }}>{key}</th>
                  <td style={{ padding: "10px 16px", color: "#334155" }}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case ElementType.WC_PURCHASE_SUMMARY:
      return (
        <div style={{ ...inlineStyle, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "10px" } as React.CSSProperties}>
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0 }}>{__("Resumen de compra")}</h3>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#475569" }}><span>{__("Subtotal")}</span><span>$58.00</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#475569" }}><span>{__("Envío")}</span><span>$4.99</span></div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 800, color: "#4f46e5", borderTop: "1px solid #cbd5e1", paddingTop: "10px" }}><span>{__("Total")}</span><span>$62.99</span></div>
        </div>
      );
    case ElementType.WC_MENU_CART:
      return (
        <div style={{ ...inlineStyle, display: "inline-flex" } as React.CSSProperties}>
          <a href="#" onClick={(e) => e.preventDefault()} style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: "6px", color: s.textColor || "#0f172a", textDecoration: "none", fontWeight: 600, fontSize: "13px" }}>
            <span style={{ fontSize: "18px" }}>🛒</span>
            {element.content.menuCartShowSubtotal !== false && <span>$29.99</span>}
            {element.content.menuCartShowCount !== false && (
              <span style={{ position: "absolute", top: "-8px", right: "-10px", minWidth: "16px", height: "16px", borderRadius: "9999px", background: "#ef4444", color: "#fff", fontSize: "9px", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>2</span>
            )}
          </a>
        </div>
      );
    case ElementType.WC_PRODUCT_CATEGORIES: {
      const categoryColumns = element.content.categoriesColumns || "3";
      return (
        <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${categoryColumns}, minmax(0, 1fr))`, gap: "14px" }}>
            {["Ropa", "Calzado", "Accesorios", "Deportes", "Ofertas", "Novedades"].map((category, index) => (
              <a key={category} href="#" onClick={(e) => e.preventDefault()} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "16px", border: "1px solid #e2e8f0", borderRadius: "10px", background: index === 0 ? "#eef2ff" : "#fff", color: index === 0 ? "#4338ca" : "#334155", textDecoration: "none", fontSize: "13px", fontWeight: 600 }}>
                <span>{category}</span>
                {element.content.categoriesShowCount !== false && <span style={{ fontSize: "11px", color: "#94a3b8" }}>{6 - (index % 4)}</span>}
              </a>
            ))}
          </div>
        </div>
      );
    }
    case ElementType.WC_CROSS_SELLS:
      return (
        <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
          <h3 style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 14px" }}>{__("También te puede interesar")}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "14px" }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px", background: "#fff" }}>
                <div style={{ height: "100px", borderRadius: "6px", background: "#f1f5f9", marginBottom: "8px" }} />
                <div style={{ fontSize: "12px", fontWeight: 600 }}>Complemento {i}</div>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#4f46e5", marginTop: "4px" }}>$14.99</div>
              </div>
            ))}
          </div>
        </div>
      );
    case ElementType.WC_UPSELLS:
      return (
        <div style={{ ...inlineStyle, width: "100%" } as React.CSSProperties}>
          <h3 style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 14px" }}>{__("Productos recomendados")}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "14px" }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px", background: "#fff" }}>
                <div style={{ height: "120px", borderRadius: "6px", background: "#f1f5f9", marginBottom: "8px" }} />
                <div style={{ fontSize: "12px", fontWeight: 600 }}>Producto superior {i}</div>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#4f46e5", marginTop: "4px" }}>$49.99</div>
              </div>
            ))}
          </div>
        </div>
      );
  }

  return undefined;
}
