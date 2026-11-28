import React, { useEffect, useState } from 'react';
import {
  Sparkles, Clock, MousePointer, ArrowDown, LogOut, Shield, X, Check, Cookie,
  Monitor, Tablet, Smartphone, UserCheck, UserX, Link2, Calendar, MapPin,
  Maximize2, PanelRight, MoveUpRight, ArrowUp, ArrowDown as ArrowDownIcon, Eye, Repeat,
} from 'lucide-react';
import type { PopupTriggerConfig } from '../types';
import { __ } from "../i18n";

export type { PopupTriggerConfig };

interface PopupTriggersModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string;
  isPopupPage?: boolean;
  initialConfig?: Partial<PopupTriggerConfig>;
  onSave?: (config: PopupTriggerConfig) => void;
}

const DEFAULT_CONFIG: PopupTriggerConfig = {
  triggerType: 'load',
  delaySeconds: 3,
  scrollPercentage: 50,
  clickSelector: '.open-popup-btn, .open-popup, [data-open-popup]',
  inactivitySeconds: 30,
  frequency: 'session',
  cookieDays: 7,
  maxImpressions: 1,
  position: 'center',
  animation: 'fade',
  autoCloseSeconds: 0,
  closeOnOverlay: true,
  closeOnEsc: true,
  urlRule: 'all',
  urlValue: '',
  deviceRule: 'all',
  visitorRule: 'all',
  referrerRule: 'all',
  referrerValue: '',
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  startDate: '',
  endDate: '',
};

function normalizeConfig(input?: Partial<PopupTriggerConfig>): PopupTriggerConfig {
  return {
    ...DEFAULT_CONFIG,
    ...(input || {}),
    delaySeconds: Number(input?.delaySeconds ?? DEFAULT_CONFIG.delaySeconds),
    scrollPercentage: Number(input?.scrollPercentage ?? DEFAULT_CONFIG.scrollPercentage),
    inactivitySeconds: Number(input?.inactivitySeconds ?? DEFAULT_CONFIG.inactivitySeconds),
    cookieDays: Number(input?.cookieDays ?? DEFAULT_CONFIG.cookieDays),
    maxImpressions: Number(input?.maxImpressions ?? DEFAULT_CONFIG.maxImpressions),
    autoCloseSeconds: Number(input?.autoCloseSeconds ?? DEFAULT_CONFIG.autoCloseSeconds),
  };
}

const inputClass =
  'w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-hidden';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-slate-600';
const smallLabelClass = 'block text-[11px] font-semibold text-slate-600 mb-1';

export const PopupTriggersModal: React.FC<PopupTriggersModalProps> = ({
  isOpen,
  onClose,
  postId,
  isPopupPage,
  initialConfig,
  onSave,
}) => {
  const [config, setConfig] = useState<PopupTriggerConfig>(() => normalizeConfig(initialConfig));
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      setConfig(normalizeConfig(initialConfig));
      setSaveMessage('');
    }
    // Reset only when the modal opens; editing while open must not be overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const update = (patch: Partial<PopupTriggerConfig>) => setConfig((prev) => ({ ...prev, ...patch }));

  const handleSave = async () => {
    setIsSaving(true);
    setSaveMessage('');

    try {
      if (onSave) onSave(config);

      const isLocalPage = !postId || postId.startsWith('page-') || postId === 'default-home';
      const wpConfig = (window as any).velocitaData || (window as any).velocita_wp_config;
      const ajaxUrl = wpConfig && (wpConfig.ajax_url || wpConfig.ajaxUrl);

      if (isLocalPage || !wpConfig || !ajaxUrl) {
        setSaveMessage('Configuración guardada localmente. Se persistirá al publicar el popup.');
        setTimeout(() => onClose(), 900);
        return;
      }

      {
        const formData = new FormData();
        formData.append('action', 'velocita_save_popup_triggers');
        formData.append('nonce', wpConfig.nonce || '');
        formData.append('post_id', postId);
        formData.append('config', JSON.stringify(config));

        const res = await fetch(ajaxUrl, { method: 'POST', body: formData });
        const data = await res.json();

        if (data.success) {
          setSaveMessage('Configuración avanzada guardada.');
          setTimeout(() => onClose(), 800);
        } else {
          setSaveMessage(data.data?.message || 'Error al guardar disparadores.');
        }
      }
    } catch (err) {
      setSaveMessage('Error de conexión al guardar disparadores.');
    } finally {
      setIsSaving(false);
    }
  };

  const triggerOptions = [
    { id: 'load', label: 'Al Cargar', icon: Clock, desc: 'Tras N segundos' },
    { id: 'scroll', label: 'Scroll', icon: ArrowDown, desc: 'Al % de página' },
    { id: 'exit', label: 'Exit Intent', icon: LogOut, desc: 'Cursor fuera' },
    { id: 'click', label: 'Click', icon: MousePointer, desc: 'Selector CSS' },
    { id: 'inactivity', label: 'Inactividad', icon: Clock, desc: 'Sin moverse' },
  ] as const;

  const positionOptions = [
    { id: 'center', label: 'Centro', icon: Maximize2 },
    { id: 'top_bar', label: 'Top bar', icon: ArrowUp },
    { id: 'bottom_bar', label: 'Bottom bar', icon: ArrowDownIcon },
    { id: 'slide_in', label: 'Slide-in', icon: PanelRight },
    { id: 'fullscreen', label: 'Full screen', icon: Maximize2 },
    { id: 'fly_in', label: 'Fly-in', icon: MoveUpRight },
  ] as const;

  const deviceOptions = [
    { id: 'all', label: 'Todos', icon: Sparkles },
    { id: 'desktop', label: 'Escritorio', icon: Monitor },
    { id: 'tablet', label: 'Tablet', icon: Tablet },
    { id: 'mobile', label: 'Móvil', icon: Smartphone },
  ] as const;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-400 fill-amber-400" />
            <div>
              <h3 className="font-bold text-base">{__("Popup Builder Avanzado")}</h3>
              <p className="text-xs text-slate-400">{__("Disparadores, targeting, posición y frecuencia")}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white p-1.5 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-7 max-h-[76vh] overflow-y-auto">
          {isPopupPage === false && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
              Estás configurando un popup desde una página normal. Para que el popup se inyecte en el frontend, abre un elemento de tipo <strong>{__("Popup")}</strong> desde Páginas y edítalo allí.
            </div>
          )}
          {/* Trigger */}
          <section className="space-y-3">
            <label className={labelClass}>{__("¿Cuándo debe mostrarse?")}</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {triggerOptions.map((item) => {
                const Icon = item.icon;
                const active = config.triggerType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => update({ triggerType: item.id })}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active ? 'bg-amber-50 border-amber-400 text-slate-900 shadow-xs' : 'bg-white border-slate-200 text-slate-700 hover:border-amber-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Icon className={`w-4 h-4 ${active ? 'text-amber-600' : 'text-slate-400'}`} />
                      <span className="text-[11px] font-bold">{item.label}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">{item.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              {config.triggerType === 'load' && (
                <div>
                  <label className={smallLabelClass}>{__("Retardo tras carga (segundos)")}</label>
                  <input type="number" min={0} max={300} value={config.delaySeconds} onChange={(e) => update({ delaySeconds: Number(e.target.value) })} className={inputClass} />
                </div>
              )}
              {config.triggerType === 'scroll' && (
                <div>
                  <label className={smallLabelClass}>{__("Porcentaje de scroll (%)")}</label>
                  <div className="flex items-center gap-3">
                    <input type="range" min={5} max={100} step={5} value={config.scrollPercentage} onChange={(e) => update({ scrollPercentage: Number(e.target.value) })} className="flex-1 accent-amber-500" />
                    <span className="text-xs font-bold font-mono bg-white px-2 py-1 border rounded-md">{config.scrollPercentage}%</span>
                  </div>
                </div>
              )}
              {config.triggerType === 'click' && (
                <div>
                  <label className={smallLabelClass}>{__("Selector CSS que abre el popup")}</label>
                  <input type="text" value={config.clickSelector} onChange={(e) => update({ clickSelector: e.target.value })} className={`${inputClass} font-mono`} placeholder=".open-popup-btn, #cta-popup" />
                </div>
              )}
              {config.triggerType === 'inactivity' && (
                <div>
                  <label className={smallLabelClass}>{__("Segundos de inactividad")}</label>
                  <input type="number" min={5} max={600} value={config.inactivitySeconds} onChange={(e) => update({ inactivitySeconds: Number(e.target.value) })} className={inputClass} />
                </div>
              )}
              {config.triggerType === 'exit' && (
                <p className="text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200">
                  {__("Se dispara cuando el cursor sale del viewport principal hacia las pestañas del navegador.")}
                </p>
              )}
            </div>
          </section>

          {/* Position */}
          <section className="space-y-3">
            <label className={labelClass}>{__("Posición del popup")}</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {positionOptions.map((item) => {
                const Icon = item.icon;
                const active = config.position === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => update({ position: item.id })}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      active ? 'bg-indigo-50 border-indigo-400 text-indigo-800 shadow-xs' : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-200'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mx-auto mb-1 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span className="text-[10px] font-bold">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Targeting */}
          <section className="space-y-4">
            <label className={labelClass}>{__("Targeting")}</label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={smallLabelClass}><Link2 className="w-3 h-3 inline mr-1" />{__("URL")}</label>
                <select value={config.urlRule} onChange={(e) => update({ urlRule: e.target.value as any })} className={inputClass}>
                  <option value="all">{__("Todas las URLs")}</option>
                  <option value="contains">{__("Contiene")}</option>
                  <option value="exact">{__("URL exacta")}</option>
                  <option value="not_contains">{__("No contiene")}</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={smallLabelClass}>{__("Valor de URL (coma para varios)")}</label>
                <input
                  type="text"
                  value={config.urlValue}
                  onChange={(e) => update({ urlValue: e.target.value })}
                  className={`${inputClass} font-mono`}
                  placeholder={__("/precios, /curso-wordpress")}
                  disabled={config.urlRule === 'all'}
                />
              </div>
            </div>

            <div>
              <label className={smallLabelClass}>{__("Dispositivo")}</label>
              <div className="grid grid-cols-4 gap-2">
                {deviceOptions.map((item) => {
                  const Icon = item.icon;
                  const active = config.deviceRule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => update({ deviceRule: item.id })}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold ${
                        active ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-white border-slate-200 text-slate-600 hover:border-emerald-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={smallLabelClass}>{__("Visitante")}</label>
                <select value={config.visitorRule} onChange={(e) => update({ visitorRule: e.target.value as any })} className={inputClass}>
                  <option value="all">{__("Todos")}</option>
                  <option value="logged_in">{__("Solo logueados")}</option>
                  <option value="logged_out">{__("Solo no logueados")}</option>
                </select>
              </div>
              <div>
                <label className={smallLabelClass}>{__("Referrer")}</label>
                <select value={config.referrerRule} onChange={(e) => update({ referrerRule: e.target.value as any })} className={inputClass}>
                  <option value="all">{__("Cualquiera")}</option>
                  <option value="contains">{__("Contiene")}</option>
                  <option value="not_contains">{__("No contiene")}</option>
                </select>
              </div>
              <div>
                <label className={smallLabelClass}>{__("Valor del referrer")}</label>
                <input type="text" value={config.referrerValue} onChange={(e) => update({ referrerValue: e.target.value })} className={`${inputClass} font-mono`} placeholder="google.com" disabled={config.referrerRule === 'all'} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={smallLabelClass}>{__("UTM Source")}</label>
                <input type="text" value={config.utmSource} onChange={(e) => update({ utmSource: e.target.value })} className={`${inputClass} font-mono`} placeholder={__("newsletter, facebook")} />
              </div>
              <div>
                <label className={smallLabelClass}>{__("UTM Medium")}</label>
                <input type="text" value={config.utmMedium} onChange={(e) => update({ utmMedium: e.target.value })} className={`${inputClass} font-mono`} placeholder={__("email, cpc")} />
              </div>
              <div>
                <label className={smallLabelClass}>{__("UTM Campaign")}</label>
                <input type="text" value={config.utmCampaign} onChange={(e) => update({ utmCampaign: e.target.value })} className={`${inputClass} font-mono`} placeholder="black-friday" />
              </div>
            </div>
          </section>

          {/* Schedule */}
          <section className="space-y-3">
            <label className={labelClass}><Calendar className="w-4 h-4 inline mr-1.5" />{__("Programación por fechas")}</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={smallLabelClass}>{__("Mostrar desde")}</label>
                <input type="datetime-local" value={config.startDate} onChange={(e) => update({ startDate: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={smallLabelClass}>{__("Mostrar hasta")}</label>
                <input type="datetime-local" value={config.endDate} onChange={(e) => update({ endDate: e.target.value })} className={inputClass} />
              </div>
            </div>
            <p className="text-[10px] text-slate-500">{__("Vacío significa sin límite. Se evaluó en la zona horaria del sitio.")}</p>
          </section>

          {/* Frequency */}
          <section className="space-y-3">
            <label className={labelClass}><Cookie className="w-4 h-4 inline mr-1.5" />{__("Frecuencia avanzada")}</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'always', label: 'Siempre' },
                { id: 'session', label: '1 por sesión' },
                { id: 'days', label: 'Cada N días' },
                { id: 'impressions', label: 'N impresiones' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => update({ frequency: item.id as any })}
                  className={`px-3 py-2 text-[11px] font-semibold rounded-lg border transition-all ${
                    config.frequency === item.id ? 'bg-amber-500 border-amber-500 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {config.frequency === 'days' && (
              <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <Repeat className="w-3.5 h-3.5 text-amber-500" />
                <label className="text-xs font-semibold text-slate-700">{__("Re-mostrar cada")}</label>
                <input type="number" min={1} max={365} value={config.cookieDays} onChange={(e) => update({ cookieDays: Number(e.target.value) })} className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-bold text-center" />
                <span className="text-xs text-slate-500">{__("días")}</span>
              </div>
            )}
            {config.frequency === 'impressions' && (
              <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <Eye className="w-3.5 h-3.5 text-amber-500" />
                <label className="text-xs font-semibold text-slate-700">{__("Máximo")}</label>
                <input type="number" min={1} max={100} value={config.maxImpressions} onChange={(e) => update({ maxImpressions: Number(e.target.value) })} className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-bold text-center" />
                <span className="text-xs text-slate-500">{__("impresiones por sesión")}</span>
              </div>
            )}
          </section>

          {/* Behavior */}
          <section className="space-y-3">
            <label className={labelClass}>{__("Comportamiento")}</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={smallLabelClass}>{__("Animación")}</label>
                <select value={config.animation} onChange={(e) => update({ animation: e.target.value as any })} className={inputClass}>
                  <option value="fade">{__("Fade")}</option>
                  <option value="slideUp">{__("Slide up")}</option>
                  <option value="slideDown">{__("Slide down")}</option>
                  <option value="slideLeft">{__("Slide left")}</option>
                  <option value="slideRight">{__("Slide right")}</option>
                  <option value="zoom">{__("Zoom")}</option>
                  <option value="none">{__("Sin animación")}</option>
                </select>
              </div>
              <div>
                <label className={smallLabelClass}>{__("Auto-cerrar (segundos)")}</label>
                <input type="number" min={0} max={600} value={config.autoCloseSeconds} onChange={(e) => update({ autoCloseSeconds: Number(e.target.value) })} className={inputClass} />
              </div>
              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <input type="checkbox" checked={config.closeOnOverlay} onChange={(e) => update({ closeOnOverlay: e.target.checked })} /> Cerrar al pulsar fuera
                </label>
                <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <input type="checkbox" checked={config.closeOnEsc} onChange={(e) => update({ closeOnEsc: e.target.checked })} /> Cerrar con Escape
                </label>
              </div>
            </div>
          </section>

          {saveMessage && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium text-center">
              {saveMessage}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-emerald-500" />
            {__("Targeting evaluado en servidor y navegador")}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
              {__("Cancelar")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-all"
            >
              <Check className="w-4 h-4" />
              {isSaving ? 'Guardando...' : 'Guardar configuración'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
