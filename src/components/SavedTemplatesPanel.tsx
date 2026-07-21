import React, { useState, useEffect } from "react";
import { X, Plus, Trash2, FolderOpen } from "lucide-react";
import { PageElement } from "../types";
import { generateId } from "../data";

interface SavedTemplate {
  id: string;
  name: string;
  elements: PageElement[];
  createdAt: string;
}

const STORAGE_KEY = "velocita-saved-templates";

export function useSavedTemplates() {
  const isWP = !!(typeof window !== "undefined" && (window as any).velocita_wp_config);
  const [templates, setTemplates] = useState<SavedTemplate[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });
  const [loaded, setLoaded] = useState(false);

  // Sync from WordPress CPT
  useEffect(() => {
    if (!isWP) { setLoaded(true); return; }
    const wpConfig = (window as any).velocita_wp_config;
    const formData = new FormData();
    formData.append("action", "velocita_list_templates");
    formData.append("nonce", wpConfig.nonce);
    fetch(wpConfig.ajax_url, { method: "POST", body: formData })
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.data?.templates)) {
          setTemplates(data.data.templates);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data.data.templates));
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [isWP]);

  useEffect(() => {
    if (!isWP) localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
  }, [templates, isWP]);

  const saveTemplate = async (name: string, elements: PageElement[]) => {
    if (isWP) {
      const wpConfig = (window as any).velocita_wp_config;
      const formData = new FormData();
      formData.append("action", "velocita_save_template");
      formData.append("nonce", wpConfig.nonce);
      formData.append("name", name);
      formData.append("elements", JSON.stringify(elements));
      try {
        const res = await fetch(wpConfig.ajax_url, { method: "POST", body: formData });
        const data = await res.json();
        if (data.success) {
          const tmpl: SavedTemplate = { id: data.data.id, name: data.data.name, elements: JSON.parse(JSON.stringify(elements)), createdAt: new Date().toISOString() };
          setTemplates([tmpl, ...templates]);
          return tmpl;
        }
      } catch {}
    }
    const tmpl: SavedTemplate = { id: generateId(), name: name || "Plantilla sin nombre", elements: JSON.parse(JSON.stringify(elements)), createdAt: new Date().toISOString() };
    setTemplates([tmpl, ...templates]);
    return tmpl;
  };

  const deleteTemplate = async (id: string) => {
    if (isWP) {
      const wpConfig = (window as any).velocita_wp_config;
      const formData = new FormData();
      formData.append("action", "velocita_delete_template");
      formData.append("nonce", wpConfig.nonce);
      formData.append("id", id);
      try { await fetch(wpConfig.ajax_url, { method: "POST", body: formData }); } catch {}
    }
    setTemplates(templates.filter((t) => t.id !== id));
  };

  const renameTemplate = (id: string, name: string) => {
    setTemplates(templates.map((t) => t.id === id ? { ...t, name } : t));
  };

  return { templates, saveTemplate, deleteTemplate, renameTemplate };
}

export function SavedTemplatesPanel({ onClose, onInsert }: { onClose: () => void; onInsert: (elements: PageElement[]) => void }) {
  const { templates, saveTemplate, deleteTemplate } = useSavedTemplates();
  const [newName, setNewName] = useState("");

  return (
    <div className="fixed inset-0 z-40 bg-black/30 flex items-center justify-center" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-96 max-h-[70vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 h-10 border-b border-slate-100 bg-slate-50 shrink-0">
          <div className="flex items-center space-x-2">
            <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-xs font-semibold text-slate-700">Plantillas guardadas</span>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-200 text-slate-400 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {templates.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-8">
              No hay plantillas guardadas.<br />
              Guarda secciones o elementos desde el menu contextual.
            </div>
          ) : (
            templates.map((t) => (
              <div key={t.id} className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-50 group border border-slate-100">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-slate-700 truncate">{t.name}</div>
                  <div className="text-[9px] text-slate-400">{t.elements.length} elemento{t.elements.length !== 1 ? "s" : ""} &bull; {new Date(t.createdAt).toLocaleDateString()}</div>
                </div>
                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100">
                  <button onClick={() => { onInsert(t.elements); onClose(); }} className="px-2 py-0.5 text-[10px] bg-indigo-500 text-white rounded hover:bg-indigo-600 cursor-pointer">Insertar</button>
                  <button onClick={() => deleteTemplate(t.id)} className="p-1 rounded text-slate-400 hover:text-red-500 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
