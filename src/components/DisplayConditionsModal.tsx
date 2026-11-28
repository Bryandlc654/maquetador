import React, { useState, useEffect } from 'react';
import { Layers, Plus, Trash2, Check, X, Shield, Eye } from 'lucide-react';
import { __ } from "../i18n";

interface DisplayConditionRule {
  id: string;
  type: 'include' | 'exclude';
  rule: string;
}

interface DisplayConditionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string;
  initialType?: string;
  initialConditions?: DisplayConditionRule[];
  onSave?: (type: string, conditions: DisplayConditionRule[]) => void;
}

export const RULE_OPTIONS = [
  { group: 'General', items: [
    { value: 'entire_site', label: 'Toda la Web (Global)' },
    { value: 'search', label: 'Resultados de Búsqueda' },
    { value: '404', label: 'Página de Error 404' },
  ]},
  { group: 'Singulares / Páginas Individuales', items: [
    { value: 'singular:page', label: 'Todas las Páginas' },
    { value: 'singular:post', label: 'Todas las Entradas (Posts)' },
    { value: 'singular:product', label: 'Productos de WooCommerce' },
  ]},
  { group: 'Archivos', items: [
    { value: 'archive:post', label: 'Página de Blog / Entradas' },
    { value: 'archive:category', label: 'Categorías' },
    { value: 'archive:post_tag', label: 'Etiquetas' },
    { value: 'archive:product', label: 'Página de Tienda WooCommerce' },
    { value: 'archive:product_cat', label: 'Categorías de Producto WooCommerce' },
    { value: 'archive:product_tag', label: 'Etiquetas de Producto WooCommerce' },
  ]},
  { group: 'WooCommerce E-Commerce', items: [
    { value: 'page:cart', label: 'Página de Carrito' },
    { value: 'page:checkout', label: 'Página de Pago / Checkout' },
    { value: 'page:account', label: 'Página Mi Cuenta' },
  ]},
];

function buildRuleOptions() {
  const groups = RULE_OPTIONS.map((group) => ({ ...group, items: [...group.items] }));
  const config = typeof window !== 'undefined' ? (window as any).velocita_wp_config : null;
  const postTypes: Array<{ name: string; label: string }> = Array.isArray(config?.theme_archives?.post_types)
    ? config.theme_archives.post_types
    : [];
  const taxonomies: Array<{ name: string; label: string }> = Array.isArray(config?.theme_archives?.taxonomies)
    ? config.theme_archives.taxonomies
    : [];

  const singularGroup = groups.find((group) => group.group.startsWith('Singulares'));
  const archiveGroup = groups.find((group) => group.group === 'Archivos');
  if (singularGroup) {
    for (const type of postTypes) {
      const value = `singular:${type.name}`;
      if (!singularGroup.items.some((item) => item.value === value)) {
        singularGroup.items.push({ value, label: type.label });
      }
    }
  }
  if (archiveGroup) {
    for (const type of postTypes) {
      const value = `archive:post_type:${type.name}`;
      if (!archiveGroup.items.some((item) => item.value === value)) {
        archiveGroup.items.push({ value, label: `Archivo: ${type.label}` });
      }
    }
    for (const taxonomy of taxonomies) {
      const value = `archive:taxonomy:${taxonomy.name}`;
      if (!archiveGroup.items.some((item) => item.value === value)) {
        archiveGroup.items.push({ value, label: `Taxonomía: ${taxonomy.label}` });
      }
    }
  }
  return groups;
}

export const DisplayConditionsModal: React.FC<DisplayConditionsModalProps> = ({
  isOpen,
  onClose,
  postId,
  initialType = 'header',
  initialConditions = [],
  onSave,
}) => {
  const [templateType, setTemplateType] = useState(initialType);
  const [conditions, setConditions] = useState<DisplayConditionRule[]>(initialConditions);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const ruleOptions = buildRuleOptions();

  useEffect(() => {
    setTemplateType(initialType);
    if (initialConditions.length > 0) {
      setConditions(initialConditions);
    } else {
      setConditions([{ id: 'rule-1', type: 'include', rule: 'entire_site' }]);
    }
  }, [initialType, initialConditions, isOpen]);

  if (!isOpen) return null;

  const handleAddCondition = () => {
    setConditions([
      ...conditions,
      { id: 'rule-' + Date.now(), type: 'include', rule: 'singular:page' },
    ]);
  };

  const handleRemoveCondition = (id: string) => {
    setConditions(conditions.filter((c) => c.id !== id));
  };

  const handleUpdateCondition = (id: string, field: 'type' | 'rule', value: string) => {
    setConditions(
      conditions.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveMessage('');

    try {
      if (onSave) {
        onSave(templateType, conditions);
      }

      // Call WP AJAX to save layout meta if in WP environment
      const wpApiSettings = (window as any).velocitaData || (window as any).velocita_wp_config;
      const ajaxUrl = wpApiSettings && (wpApiSettings.ajax_url || wpApiSettings.ajaxUrl);
      if (wpApiSettings && ajaxUrl) {
        const formData = new FormData();
        formData.append('action', 'velocita_save_layout_conditions');
        formData.append('nonce', wpApiSettings.nonce || '');
        formData.append('post_id', postId);
        formData.append('template_type', templateType);
        formData.append('conditions', JSON.stringify(conditions));

        const res = await fetch(ajaxUrl, {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();

        if (data.success) {
          setSaveMessage('Condiciones guardadas con éxito.');
          setTimeout(() => {
            onClose();
          }, 800);
        } else {
          setSaveMessage(data.data?.message || 'Error al guardar condiciones.');
        }
      } else {
        setSaveMessage('Condiciones actualizadas en memoria.');
        setTimeout(() => onClose(), 600);
      }
    } catch (err) {
      setSaveMessage('Error de conexión al guardar.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="font-bold text-base">{__("Condiciones de Visualización")}</h3>
              <p className="text-xs text-slate-400">{__("Theme Builder — Velocita Builder")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Template Type Selector */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              {__("Tipo de Plantilla (Theme Builder)")}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'header', label: 'Cabecera (Header)' },
                { value: 'footer', label: 'Pie de Página (Footer)' },
                { value: 'single', label: 'Entrada Individual' },
                { value: 'single_product', label: 'Producto Individual' },
                { value: 'archive', label: 'Página de Archivo' },
                { value: 'shop', label: 'Tienda WooCommerce' },
                { value: 'cart', label: 'Carrito' },
                { value: 'checkout', label: 'Checkout' },
                { value: 'account', label: 'Mi Cuenta' },
                { value: 'search', label: 'Resultados de Búsqueda' },
                { value: '404', label: 'Página Error 404' },
                { value: 'popup', label: 'Popup Modal' },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setTemplateType(item.value)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-all ${
                    templateType === item.value
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conditions List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-indigo-500" />
                {__("Reglas de Inclusión y Exclusión")}
              </label>
              <button
                type="button"
                onClick={handleAddCondition}
                className="px-2.5 py-1 text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-semibold rounded-md flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                {__("Añadir Regla")}
              </button>
            </div>

            {conditions.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-500 text-xs">
                No hay reglas configuradas. Haz clic en &quot;Añadir Regla&quot; para definir dónde se mostrará esta plantilla.
              </div>
            ) : (
              <div className="space-y-2">
                {conditions.map((cond, index) => (
                  <div
                    key={cond.id}
                    className="flex items-center gap-2 p-2.5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-all shadow-2xs"
                  >
                    {/* Include / Exclude */}
                    <select
                      value={cond.type}
                      onChange={(e) =>
                        handleUpdateCondition(cond.id, 'type', e.target.value)
                      }
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border focus:outline-hidden ${
                        cond.type === 'include'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                          : 'bg-rose-50 text-rose-700 border-rose-300'
                      }`}
                    >
                      <option value="include">{__("Incluir")}</option>
                      <option value="exclude">{__("Excluir")}</option>
                    </select>

                    {/* Rule target */}
                    <select
                      value={cond.rule}
                      onChange={(e) =>
                        handleUpdateCondition(cond.id, 'rule', e.target.value)
                      }
                      className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    >
                      {ruleOptions.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.items.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>

                    {/* Delete Rule */}
                    <button
                      type="button"
                      onClick={() => handleRemoveCondition(cond.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title={__("Eliminar regla")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {saveMessage && (
            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-700 font-medium text-center">
              {saveMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-emerald-500" />
            {__("0 KB JS visitante — Evaluación ultra-rápida PHP SSR")}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
            >
              {__("Cancelar")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-all"
            >
              <Check className="w-4 h-4" />
              {isSaving ? 'Guardando...' : 'Guardar Condiciones'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
