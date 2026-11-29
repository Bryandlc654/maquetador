import React, { useState, useEffect } from 'react';
import { Layers, Plus, Trash2, Check, X, Shield, Eye } from 'lucide-react';
import { __ } from "../i18n";
import { useModalA11y } from "./ui/useModalA11y";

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
  const { dialogRef } = useModalA11y({ open: isOpen, onClose });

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
    <div className="vbe-overlay items-center pt-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vbe-conditions-title"
        tabIndex={-1}
        className="vbe-modal max-w-xl outline-none"
      >
        {/* Header */}
        <div className="vbe-modal-header">
          <div className="flex items-center gap-2.5">
            <div className="vbe-modal-icon">
              <Layers aria-hidden="true" className="h-4 w-4" />
            </div>
            <div>
              <h2 id="vbe-conditions-title" className="vbe-modal-title">{__("Condiciones de Visualización")}</h2>
              <p className="vbe-modal-sub">{__("Theme Builder — Velocita Builder")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="vbe-iconbtn ml-auto"
            aria-label={__("Cerrar")}
            title={__("Cerrar")}
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="vbe-modal-body space-y-6">
          {/* Template Type Selector */}
          <div className="vbe-card space-y-2 p-4">
            <label className="vbe-label">
              {__("Tipo de Plantilla (Theme Builder)")}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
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
                  aria-pressed={templateType === item.value}
                  className={`vbe-choice ${templateType === item.value ? "is-active" : ""}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Conditions List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="vbe-label mb-0 flex items-center gap-1.5">
                <Eye aria-hidden="true" className="h-4 w-4 text-[color:var(--vbe-accent-text)]" />
                {__("Reglas de Inclusión y Exclusión")}
              </label>
              <button
                type="button"
                onClick={handleAddCondition}
                className="vbe-btn vbe-btn-xs"
              >
                <Plus aria-hidden="true" className="w-3.5 h-3.5" />
                {__("Añadir Regla")}
              </button>
            </div>

            {conditions.length === 0 ? (
              <div className="vbe-empty">
                <Layers aria-hidden="true" className="vbe-empty-icon h-5 w-5" />
                <p className="vbe-empty-text">
                  No hay reglas configuradas. Haz clic en &quot;Añadir Regla&quot; para definir dónde se mostrará esta plantilla.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {conditions.map((cond, index) => (
                  <div
                    key={cond.id}
                    className="vbe-card flex items-center gap-2 p-2.5"
                  >
                    {/* Include / Exclude */}
                    <select
                      value={cond.type}
                      onChange={(e) =>
                        handleUpdateCondition(cond.id, 'type', e.target.value)
                      }
                      className={`vbe-field is-${cond.type} w-auto text-[11px] font-semibold`}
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
                      className="vbe-field flex-1 text-[11px] font-medium"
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
                      className="vbe-iconbtn is-danger"
                      aria-label={__("Eliminar regla")}
                      title={__("Eliminar regla")}
                    >
                      <Trash2 aria-hidden="true" className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {saveMessage && (
            <div className="vbe-hint text-center">
              {saveMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="vbe-modal-footer">
          <span className="vbe-help flex items-center gap-1">
            <Shield aria-hidden="true" className="w-3.5 h-3.5 text-[color:var(--vbe-success)]" />
            {__("0 KB JS visitante — Evaluación ultra-rápida PHP SSR")}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="vbe-btn vbe-btn-sm"
            >
              {__("Cancelar")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="vbe-btn vbe-btn-primary"
            >
              <Check aria-hidden="true" className="w-4 h-4" />
              {isSaving ? __("Guardando...") : __("Guardar Condiciones")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
