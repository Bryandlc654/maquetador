import React, { useState, useEffect } from 'react';
import { Sparkles, Clock, MousePointer, ArrowDown, LogOut, Shield, X, Check, Cookie } from 'lucide-react';

export interface PopupTriggerConfig {
  triggerType: 'load' | 'scroll' | 'exit' | 'click' | 'inactivity';
  delaySeconds: number;
  scrollPercentage: number;
  clickSelector: string;
  inactivitySeconds: number;
  frequency: 'always' | 'session' | 'days';
  cookieDays: number;
}

interface PopupTriggersModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId: string;
  initialConfig?: Partial<PopupTriggerConfig>;
  onSave?: (config: PopupTriggerConfig) => void;
}

export const PopupTriggersModal: React.FC<PopupTriggersModalProps> = ({
  isOpen,
  onClose,
  postId,
  initialConfig,
  onSave,
}) => {
  const [triggerType, setTriggerType] = useState<PopupTriggerConfig['triggerType']>(
    initialConfig?.triggerType || 'load'
  );
  const [delaySeconds, setDelaySeconds] = useState(initialConfig?.delaySeconds ?? 3);
  const [scrollPercentage, setScrollPercentage] = useState(initialConfig?.scrollPercentage ?? 50);
  const [clickSelector, setClickSelector] = useState(initialConfig?.clickSelector || '.open-popup-btn');
  const [inactivitySeconds, setInactivitySeconds] = useState(initialConfig?.inactivitySeconds ?? 30);
  const [frequency, setFrequency] = useState<PopupTriggerConfig['frequency']>(
    initialConfig?.frequency || 'session'
  );
  const [cookieDays, setCookieDays] = useState(initialConfig?.cookieDays ?? 7);

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  if (!isOpen) return null;

  const handleSave = async () => {
    setIsSaving(true);
    setSaveMessage('');

    const config: PopupTriggerConfig = {
      triggerType,
      delaySeconds,
      scrollPercentage,
      clickSelector,
      inactivitySeconds,
      frequency,
      cookieDays,
    };

    try {
      if (onSave) {
        onSave(config);
      }

      const wpApiSettings = (window as any).velocitaData;
      if (wpApiSettings && wpApiSettings.ajaxUrl) {
        const formData = new FormData();
        formData.append('action', 'velocita_save_popup_triggers');
        formData.append('nonce', wpApiSettings.nonce || '');
        formData.append('post_id', postId);
        formData.append('config', JSON.stringify(config));

        const res = await fetch(wpApiSettings.ajaxUrl, {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();

        if (data.success) {
          setSaveMessage('Configuración de disparadores guardada.');
          setTimeout(() => onClose(), 800);
        } else {
          setSaveMessage(data.data?.message || 'Error al guardar disparadores.');
        }
      } else {
        setSaveMessage('Disparadores actualizados localmente.');
        setTimeout(() => onClose(), 600);
      }
    } catch (err) {
      setSaveMessage('Error de conexión al guardar disparadores.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-400 fill-amber-400" />
            <div>
              <h3 className="font-bold text-base">Disparadores de Popup</h3>
              <p className="text-xs text-slate-400">Condiciones de interacción del visitante</p>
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

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Trigger Selection Grid */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              ¿Cuándo debe mostrarse el Popup?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'load', label: 'Al Cargar Página', icon: Clock, desc: 'Mostrar tras N segundos' },
                { id: 'scroll', label: 'Al Hacer Scroll', icon: ArrowDown, desc: 'Mostrar al % de scroll' },
                { id: 'exit', label: 'Intención de Salida', icon: LogOut, desc: 'Cuando mueve cursor fuera' },
                { id: 'click', label: 'Al Clic en Elemento', icon: MousePointer, desc: 'Selector CSS específico' },
                { id: 'inactivity', label: 'Por Inactividad', icon: Clock, desc: 'Tras N segundos sin mover' },
              ].map((item) => {
                const Icon = item.icon;
                const active = triggerType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTriggerType(item.id as any)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-amber-50 border-amber-400 text-slate-900 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-amber-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${active ? 'text-amber-600' : 'text-slate-400'}`} />
                      <span className="text-xs font-bold">{item.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{item.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Configuration based on Trigger Type */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            {triggerType === 'load' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Retardo tras carga (segundos):
                </label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={delaySeconds}
                  onChange={(e) => setDelaySeconds(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>
            )}

            {triggerType === 'scroll' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Porcentaje de desplazamiento de página (%):
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={10}
                    max={95}
                    step={5}
                    value={scrollPercentage}
                    onChange={(e) => setScrollPercentage(Number(e.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="text-xs font-bold font-mono bg-white px-2 py-1 border rounded-md">
                    {scrollPercentage}%
                  </span>
                </div>
              </div>
            )}

            {triggerType === 'click' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Selector CSS desencadenante (ej: .open-popup, #cta-button):
                </label>
                <input
                  type="text"
                  placeholder=".open-popup-btn"
                  value={clickSelector}
                  onChange={(e) => setClickSelector(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>
            )}

            {triggerType === 'inactivity' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Tiempo de inactividad antes de disparar (segundos):
                </label>
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={inactivitySeconds}
                  onChange={(e) => setInactivitySeconds(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
              </div>
            )}

            {triggerType === 'exit' && (
              <p className="text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200">
                Se mostrará automáticamente cuando el visitante mueva el cursor fuera del viewport principal hacia las pestañas del navegador.
              </p>
            )}
          </div>

          {/* Cookie & Frequency Rules */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Cookie className="w-4 h-4 text-amber-500" />
              Frecuencia de Visualización (Cookies)
            </label>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'always', label: 'Siempre' },
                { id: 'session', label: '1 vez por sesión' },
                { id: 'days', label: 'Cada N días' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFrequency(item.id as any)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-all ${
                    frequency === item.id
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {frequency === 'days' && (
              <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <label className="text-xs font-semibold text-slate-700">Días para re-mostrar:</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={cookieDays}
                  onChange={(e) => setCookieDays(Number(e.target.value))}
                  className="w-20 px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-bold text-center"
                />
                <span className="text-xs text-slate-500">días tras cerrar</span>
              </div>
            )}
          </div>

          {saveMessage && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium text-center">
              {saveMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-emerald-500" />
            Script ultraligero 0 KB Vanilla JS en frontend
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-all"
            >
              <Check className="w-4 h-4" />
              {isSaving ? 'Guardando...' : 'Guardar Disparadores'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
