import React, { useState } from 'react';
import { Zap, ChevronRight, X, Plus } from 'lucide-react';
import { __ } from "../../i18n";

interface DynamicTagPickerProps {
  onSelectTag: (tag: string) => void;
}

interface TagOption {
  label: string;
  tag: string;
  desc: string;
}

interface TagGroup {
  category: string;
  items: TagOption[];
}

export const DYNAMIC_TAG_GROUPS: TagGroup[] = [
  {
    category: 'Entrada / Post',
    items: [
      { label: 'Título del Post', tag: '{post_title}', desc: 'Título principal de la entrada o página actual' },
      { label: 'Extracto / Resumen', tag: '{post_excerpt}', desc: 'Extracto o resumen del contenido' },
      { label: 'Fecha de Publicación', tag: '{post_date}', desc: 'Fecha en que se publicó la entrada' },
      { label: 'Autor del Post', tag: '{post_author}', desc: 'Nombre del autor que creó la entrada' },
      { label: 'ID de Entrada', tag: '{post_id}', desc: 'Identificador numérico único de la entrada' },
      { label: 'Categorías / Tags', tag: '{post_terms}', desc: 'Lista de taxonomías asociadas' },
    ],
  },
  {
    category: 'Sitio Web',
    items: [
      { label: 'Nombre del Sitio', tag: '{site_title}', desc: 'Título configurado en WordPress' },
      { label: 'Descripción Corta', tag: '{site_tagline}', desc: 'Lema o descripción corta del sitio' },
    ],
  },
  {
    category: 'WooCommerce · Producto',
    items: [
      { label: 'Nombre del Producto', tag: '{product_title}', desc: 'Nombre del producto actual' },
      { label: 'Precio del Producto', tag: '{product_price}', desc: 'Precio formateado con símbolo de moneda' },
      { label: 'Precio Regular', tag: '{product_regular_price}', desc: 'Precio sin descuento' },
      { label: 'Precio de Oferta', tag: '{product_sale_price}', desc: 'Precio rebajado si existe' },
      { label: 'SKU del Producto', tag: '{product_sku}', desc: 'Código de inventario del producto' },
      { label: 'Valoración del Producto', tag: '{product_rating}', desc: 'Estrellas de calificación de reseñas' },
      { label: 'Stock', tag: '{product_stock}', desc: 'Estado de disponibilidad del producto' },
      { label: 'Cantidad en Stock', tag: '{product_stock_qty}', desc: 'Unidades disponibles' },
      { label: 'Descripción Corta', tag: '{product_short_description}', desc: 'Extracto del producto' },
      { label: 'Descripción Completa', tag: '{product_description}', desc: 'Descripción larga del producto' },
      { label: 'Categorías', tag: '{product_categories}', desc: 'Categorías del producto separadas por comas' },
      { label: 'Etiquetas', tag: '{product_tags}', desc: 'Etiquetas del producto separadas por comas' },
      { label: 'Tipo de Producto', tag: '{product_type}', desc: 'Simple, variable, agrupado o externo' },
      { label: 'Peso', tag: '{product_weight}', desc: 'Peso del producto' },
      { label: 'Dimensiones', tag: '{product_dimensions}', desc: 'Largo × ancho × alto' },
      { label: 'Imagen Principal', tag: '{product_image}', desc: 'URL de la imagen destacada' },
      { label: 'URL del Producto', tag: '{product_url}', desc: 'Enlace permanente del producto' },
    ],
  },
  {
    category: 'WooCommerce · Carrito y Tienda',
    items: [
      { label: 'Cantidad en Carrito', tag: '{cart_count}', desc: 'Número de productos en el carrito' },
      { label: 'Subtotal del Carrito', tag: '{cart_subtotal}', desc: 'Subtotal formateado del carrito' },
      { label: 'Total del Carrito', tag: '{cart_total}', desc: 'Total formateado del carrito' },
      { label: 'URL de la Tienda', tag: '{shop_url}', desc: 'Enlace a la página de tienda' },
      { label: 'URL del Carrito', tag: '{cart_url}', desc: 'Enlace a la página de carrito' },
      { label: 'URL del Checkout', tag: '{checkout_url}', desc: 'Enlace a la página de pago' },
      { label: 'URL de Mi Cuenta', tag: '{account_url}', desc: 'Enlace a la página de cuenta' },
      { label: 'Moneda', tag: '{currency}', desc: 'Símbolo de la moneda de la tienda' },
    ],
  },
];

export const DynamicTagPicker: React.FC<DynamicTagPickerProps> = ({ onSelectTag }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [customKey, setCustomKey] = useState('');

  const handleSelect = (tag: string) => {
    onSelectTag(tag);
    setIsOpen(false);
    setCustomKey('');
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customKey.trim()) {
      handleSelect(`{custom_field:${customKey.trim()}}`);
    }
  };

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="p-1 text-amber-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-semibold"
        title={__("Insertar etiqueta de datos dinámicos")}
      >
        <Zap className="w-3.5 h-3.5 fill-amber-500" />
        <span>{__("Dinámico")}</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div
            className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                <h3 className="font-semibold text-sm">{__("Selector de Datos Dinámicos")}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-600 hover:text-white p-1 rounded-md transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Custom Meta Field Form */}
              <form onSubmit={handleCustomSubmit} className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {__("Campo Personalizado / Meta Key (ACF, Metabox):")}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={__("ej: mi_campo_personalizado")}
                    value={customKey}
                    onChange={(e) => setCustomKey(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    disabled={!customKey.trim()}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold rounded-md flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {__("Insertar")}
                  </button>
                </div>
              </form>

              {/* Categorized Options */}
              <div className="space-y-3">
                {DYNAMIC_TAG_GROUPS.map((group) => (
                  <div key={group.category} className="space-y-1">
                    <h4 className="text-[11px] font-bold text-slate-600 uppercase tracking-wider px-1">
                      {group.category}
                    </h4>
                    <div className="grid gap-1">
                      {group.items.map((item) => (
                        <button
                          key={item.tag}
                          type="button"
                          onClick={() => handleSelect(item.tag)}
                          className="w-full text-left p-2.5 rounded-lg border border-slate-100 hover:border-amber-300 hover:bg-amber-50/50 transition-all group flex items-start justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-800 group-hover:text-amber-700">
                                {item.label}
                              </span>
                              <code className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded-md text-slate-500 font-mono">
                                {item.tag}
                              </code>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-amber-500 shrink-0 mt-0.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-800 font-medium"
              >
                {__("Cancelar")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
