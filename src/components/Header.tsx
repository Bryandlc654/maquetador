import React from "react";
import { Gauge, Layout, Settings, Code, Sparkles, RefreshCw, Monitor, Tablet, Smartphone } from "lucide-react";
import { PerformanceMetrics } from "../types";

interface HeaderProps {
  activeTab: "editor" | "dashboard" | "audit" | "exporter";
  setActiveTab: (tab: "editor" | "dashboard" | "audit" | "exporter") => void;
  metrics: PerformanceMetrics;
  device: "desktop" | "tablet" | "mobile";
  setDevice: (device: "desktop" | "tablet" | "mobile") => void;
  isGenerating?: boolean;
  pages: any[];
  activePageId: string;
  setActivePageId: (id: string) => void;
  onCreatePage: (title: string, slug: string) => void;
  onOpenPageSettings: (id: string) => void;
  onSavePage: () => Promise<void>;
  isSaving: boolean;
}

export default function Header({
  activeTab,
  setActiveTab,
  metrics,
  device,
  setDevice,
  isGenerating = false,
  pages,
  activePageId,
  setActivePageId,
  onCreatePage,
  onOpenPageSettings,
  onSavePage,
  isSaving
}: HeaderProps) {
  // Determine color status based on Lighthouse score
  const getScoreColor = (score: number) => {
    if (score >= 95) return "text-emerald-700 bg-emerald-50 border-emerald-200";
    if (score >= 80) return "text-amber-700 bg-amber-50 border-amber-200";
    return "text-red-700 bg-red-50 border-red-200";
  };

  return (
    <header className="bg-white border-b border-slate-200 text-slate-950 h-14 flex items-center justify-between px-4 shrink-0 relative z-10 shadow-sm" id="velocita-header">
      {/* Brand Logo and Title */}
      <div className="flex items-center space-x-3">
        <div className="bg-indigo-600 h-8 w-8 rounded flex items-center justify-center text-white font-bold text-base shadow-sm">
          <Gauge className="w-4 h-4 text-white" strokeWidth={2.5} />
        </div>
        <div className="h-4 w-px bg-slate-200 hidden sm:block"></div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-sm tracking-tight text-slate-900">
              Velocita Builder
            </span>
            <span className="text-[9px] uppercase tracking-wider font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded">
              v1.0 Core
            </span>
          </div>
          <p className="text-[9px] text-slate-400 hidden md:block">Maquetador de WordPress de Velocidad Extrema</p>
        </div>
      </div>

      {/* WordPress Page Editor Selector / Elementor-Style */}
      {activeTab === "editor" && (
        <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200/80 rounded-lg p-1">
          <div className="text-[10px] uppercase font-extrabold text-slate-400 px-1 hidden md:block">Página:</div>
          <select
            value={activePageId}
            onChange={(e) => setActivePageId(e.target.value)}
            className="bg-white border border-slate-200 rounded text-xs font-bold text-slate-800 px-2 py-1 outline-none cursor-pointer focus:border-indigo-500"
          >
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.status === "publish" ? "Pública" : "Borrador"})
              </option>
            ))}
          </select>
          
          <button
            onClick={() => {
              const title = prompt("Título de la nueva página:");
              if (title) {
                const slug = title.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
                onCreatePage(title, slug);
              }
            }}
            className="bg-slate-200 hover:bg-indigo-600 hover:text-white text-slate-700 font-bold px-2 py-1 rounded text-[10px] transition-all cursor-pointer"
            title="Crear Nueva Página"
          >
            + Nueva
          </button>

          <button
            onClick={() => onOpenPageSettings(activePageId)}
            className="hover:bg-slate-200 p-1 rounded text-slate-500 cursor-pointer"
            title="Ajustes de Página (Slug, Título, Estado)"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-200"></div>

          <button
            onClick={onSavePage}
            disabled={isSaving}
            className={`font-bold px-3 py-1 rounded text-[10px] flex items-center space-x-1 transition-all cursor-pointer ${
              isSaving 
                ? "bg-emerald-100 text-emerald-500 cursor-not-allowed" 
                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-500/15"
            }`}
          >
            {isSaving ? "Publicando..." : "Publicar en WP"}
          </button>

          {pages.find(p => p.id === activePageId)?.permalink && (
            <a
              href={pages.find(p => p.id === activePageId)?.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-indigo-600 hover:underline font-bold px-1"
            >
              Ver en vivo
            </a>
          )}
        </div>
      )}

      {/* Main Mode Toggles */}
      <nav className="flex space-x-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/60">
        <button
          onClick={() => setActiveTab("editor")}
          className={`px-3 py-1 rounded text-xs font-medium flex items-center space-x-1 transition-all duration-150 ${
            activeTab === "editor"
              ? "bg-white text-slate-900 shadow-sm font-semibold border border-slate-200/50"
              : "text-slate-500 hover:text-slate-900"
          }`}
          id="tab-editor"
        >
          <Layout className="w-3 h-3 text-indigo-600" />
          <span>Maquetador</span>
        </button>

        <button
          onClick={() => setActiveTab("dashboard")}
          className={`px-3 py-1 rounded text-xs font-medium flex items-center space-x-1 transition-all duration-150 ${
            activeTab === "dashboard"
              ? "bg-white text-slate-900 shadow-sm font-semibold border border-slate-200/50"
              : "text-slate-500 hover:text-slate-900"
          }`}
          id="tab-dashboard"
        >
          <Settings className="w-3 h-3 text-indigo-600" />
          <span>Panel WP</span>
        </button>

        <button
          onClick={() => setActiveTab("audit")}
          className={`px-3 py-1 rounded text-xs font-medium flex items-center space-x-1 transition-all duration-150 ${
            activeTab === "audit"
              ? "bg-white text-slate-900 shadow-sm font-semibold border border-slate-200/50"
              : "text-slate-500 hover:text-slate-900"
          }`}
          id="tab-audit"
        >
          <Sparkles className="w-3 h-3 text-indigo-600" />
          <span>Auditoría</span>
        </button>

        <button
          onClick={() => setActiveTab("exporter")}
          className={`px-3 py-1 rounded text-xs font-medium flex items-center space-x-1 transition-all duration-150 ${
            activeTab === "exporter"
              ? "bg-white text-slate-900 shadow-sm font-semibold border border-slate-200/50"
              : "text-slate-500 hover:text-slate-900"
          }`}
          id="tab-exporter"
        >
          <Code className="w-3 h-3 text-indigo-600" />
          <span>Exportar</span>
        </button>
      </nav>

      {/* Responsive Device Toggles (only relevant in Editor tab) */}
      {activeTab === "editor" && (
        <div className="hidden lg:flex items-center space-x-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
          <button
            onClick={() => setDevice("desktop")}
            className={`p-1 rounded transition-all ${
              device === "desktop" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
            }`}
            title="Vista de Escritorio"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setDevice("tablet")}
            className={`p-1 rounded transition-all ${
              device === "tablet" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
            }`}
            title="Vista de Tablet"
          >
            <Tablet className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setDevice("mobile")}
            className={`p-1 rounded transition-all ${
              device === "mobile" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
            }`}
            title="Vista de Móvil"
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Real-time Performance Metrics */}
      <div className="flex items-center space-x-3">
        {/* Lighthouse Simulators */}
        <div className="flex items-center space-x-2 text-[10px]">
          <div className="flex items-center bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100 space-x-1.5 shadow-sm">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-[9px] font-bold text-emerald-800 uppercase">Performance: {metrics.lighthousePerformance}</span>
          </div>
          <div className="hidden sm:flex items-center bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100 space-x-1.5 shadow-sm">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
            <span className="text-[9px] font-bold text-indigo-800 uppercase">A11Y: {metrics.lighthouseA11y}</span>
          </div>
        </div>

        {/* Weight metrics */}
        <div className="hidden xl:flex flex-col text-right border-l border-slate-200 pl-3">
          <div className="text-[10px] font-mono font-bold text-indigo-600 flex items-center justify-end space-x-1">
            <span>{metrics.htmlSizeKb} KB</span>
            <span className="text-[8px] text-slate-400 uppercase font-sans">HTML</span>
          </div>
          <div className="text-[9px] text-slate-400 font-mono">
            JS: <span className="text-slate-600 font-bold">{metrics.coreJsSizeKb}KB</span> • CSS: <span className="text-slate-600 font-bold">{metrics.totalCssSizeKb}KB</span>
          </div>
        </div>

        {/* Loader status */}
        {isGenerating && (
          <div className="flex items-center space-x-1 bg-indigo-50 border border-indigo-200 text-indigo-700 px-2.5 py-1 rounded-lg text-[10px] font-bold animate-pulse">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span className="hidden md:inline">Generando...</span>
          </div>
        )}
      </div>
    </header>
  );
}
