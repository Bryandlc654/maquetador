import React, { useState } from "react";
import { 
  Settings, 
  Eye, 
  Layers, 
  BarChart2, 
  Activity, 
  RefreshCw, 
  ChevronRight, 
  Plus, 
  Grid, 
  HelpCircle,
  Database,
  User,
  Calendar,
  Globe,
  Sliders,
  Check,
  Edit,
  Trash2,
  Zap,
  ExternalLink,
  FileText
} from "lucide-react";
import { WPAdminWidget, PerformanceMetrics } from "../types";
import { __ } from "../i18n";

interface DashboardSimulationProps {
  widgets: WPAdminWidget[];
  onUpdateWidget: (id: string, updated: Partial<WPAdminWidget>) => void;
  metrics: PerformanceMetrics;
  wpMetaSimulation: {
    site_title: string;
    post_title: string;
    post_author: string;
    post_date: string;
    custom_meta: string;
  };
  setWpMetaSimulation: React.Dispatch<React.SetStateAction<{
    site_title: string;
    post_title: string;
    post_author: string;
    post_date: string;
    custom_meta: string;
  }>>;
  pages: any[];
  activePageId: string;
  setActivePageId: (id: string) => void;
  setActiveTab: (tab: "editor" | "dashboard" | "audit" | "exporter") => void;
  onCreatePage: (title: string, slug: string) => void;
  onDeletePage: (id: string) => void;
}

export default function DashboardSimulation({
  widgets,
  onUpdateWidget,
  metrics,
  wpMetaSimulation,
  setWpMetaSimulation,
  pages,
  activePageId,
  setActivePageId,
  setActiveTab,
  onCreatePage,
  onDeletePage
}: DashboardSimulationProps) {
  const [activeConfigWidgetId, setActiveConfigWidgetId] = useState<string | null>(null);

  // Quick helper to get color classes based on custom theme selection
  const getThemeColor = (theme?: "blue" | "green" | "purple" | "amber") => {
    switch (theme) {
      case "blue": return "from-blue-600 to-cyan-600 text-blue-700 border-blue-200 bg-blue-50/30";
      case "purple": return "from-purple-600 to-indigo-600 text-indigo-700 border-indigo-200 bg-indigo-50/30";
      case "amber": return "from-amber-600 to-orange-600 text-amber-700 border-amber-200 bg-amber-50/30";
      default: return "from-indigo-600 to-indigo-700 text-indigo-700 border-indigo-200 bg-indigo-50/30";
    }
  };

  const toggleWidgetEnabled = (id: string, enabled: boolean) => {
    onUpdateWidget(id, { enabled });
  };

  const changeWidgetPosition = (id: string, position: "normal" | "side") => {
    onUpdateWidget(id, { position });
  };

  const updateWidgetConfig = (id: string, configKey: string, value: any) => {
    const targetWidget = widgets.find(w => w.id === id);
    if (!targetWidget) return;
    onUpdateWidget(id, {
      config: {
        ...targetWidget.config,
        [configKey]: value
      }
    });
  };

  return (
    <div className="flex-1 bg-slate-50 p-6 overflow-y-auto flex flex-col items-center w-full" id="wordpress-simulation">
      <div className="w-full max-w-7xl">
        
        {/* Intro & Simulated Environment Headers */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center space-x-2">
              <span className="bg-indigo-600 w-2 h-5 rounded inline-block"></span>
              <span>{__("Integración en WordPress Core")}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {__("Personaliza el comportamiento del maquetador, gestiona los widgets del Panel de Control de WP y define variables globales para renderizado dinámico.")}
            </p>
          </div>
          
          <div className="mt-4 md:mt-0 flex items-center space-x-2 bg-white border border-slate-200 px-4 py-2 rounded-lg text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
            <span className="text-slate-700 font-bold">{__("Servidor WP Local")}</span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-500">{__("PHP 8.2 • WP 6.5.3")}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Column 1 & 2: Interactive WordPress Dashboard Widgets Grid */}
          <div className="lg:col-span-2 space-y-6">

            {/* WordPress Simulated Pages Table (wp-admin Pages Management) */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm space-y-4" id="wp-pages-manager">
              <div className="bg-slate-900 px-5 py-4 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center space-x-2.5">
                  <div className="bg-indigo-500/10 p-1.5 rounded text-indigo-400">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-white tracking-tight uppercase">
                      {__("Páginas del Sitio WordPress (Estilo wp-admin)")}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                      {__("Administra y edita tus páginas. Haz clic en \"Editar con Velocita\" para abrir el editor en vivo.")}
                    </p>
                  </div>
                </div>
                
                <button
                  onClick={() => {
                    const title = prompt("Título de la nueva página:");
                    if (title) {
                      const slug = title.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
                      onCreatePage(title, slug);
                    }
                  }}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[10px] px-3 py-1.5 rounded-lg transition-all flex items-center space-x-1 shadow-md shadow-indigo-600/10 cursor-pointer"
                  id="wp-add-new-page-btn"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{__("Añadir Nueva Página")}</span>
                </button>
              </div>

              <div className="px-5 pb-5">
                <div className="overflow-x-auto rounded-lg border border-slate-200/80">
                  <table className="w-full text-left border-collapse font-sans text-xs" id="wp-pages-table">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[10px] uppercase">
                        <th className="py-3 px-4 font-extrabold">{__("Título de la Página")}</th>
                        <th className="py-3 px-3 font-extrabold">{__("Slug / Ruta")}</th>
                        <th className="py-3 px-3 font-extrabold text-center">{__("Estado")}</th>
                        <th className="py-3 px-4 text-right font-extrabold">{__("Acciones")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pages.map((page) => {
                        const isCurrentActive = page.id === activePageId;
                        return (
                          <tr key={page.id} className="hover:bg-slate-50/70 transition-colors group">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center space-x-2">
                                <span className="font-extrabold text-slate-800 text-[13px]">
                                  {page.title}
                                </span>
                                {isCurrentActive && (
                                  <span className="bg-indigo-100 text-indigo-700 font-black text-[8px] px-1.5 py-0.5 rounded uppercase tracking-wider">
                                    {__("Editando ahora")}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2.5 mt-1 opacity-85 text-[10px] text-slate-400">
                                <span>ID: {page.id}</span>
                                <span>•</span>
                                <span>{__("Autor: Admin")}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-mono text-slate-500 text-[11px]">
                              /{page.slug}
                            </td>
                            <td className="py-3.5 px-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                page.status === "publish" 
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}>
                                {page.status === "publish" ? "Publicado" : "Borrador"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end space-x-1.5">
                                <button
                                  onClick={() => {
                                    setActivePageId(page.id);
                                    setActiveTab("editor");
                                  }}
                                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] px-3 py-1.5 rounded-lg transition-all flex items-center space-x-1 shadow-sm shadow-indigo-600/10 cursor-pointer"
                                  title={__("Editar con Velocita Builder")}
                                  id={`edit-page-velocita-${page.id}`}
                                >
                                  <Zap className="w-3.5 h-3.5 fill-current" />
                                  <span>{__("Editar con Velocita")}</span>
                                </button>

                                <button
                                  onClick={() => onDeletePage(page.id)}
                                  className="bg-red-50 hover:bg-red-100 text-red-600 p-1.5 rounded-lg border border-red-200/40 transition-colors cursor-pointer"
                                  title={__("Enviar a la papelera")}
                                  id={`delete-page-${page.id}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-2">
                <Grid className="w-4 h-4 text-indigo-600" />
                <span>{__("Widgets del Panel de Administración (WP Dashboard)")}</span>
              </h3>
              <span className="text-[10px] text-slate-400">{__("Mueve o edita para adaptar a tus editores")}</span>
            </div>

            {/* Simulated WP Dashboard Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Render enabled Normal columns first */}
              {widgets.map((widget) => {
                if (!widget.enabled) return null;

                return (
                  <div 
                    key={widget.id} 
                    className={`bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between shadow-sm transition-all duration-300 ${
                      activeConfigWidgetId === widget.id ? "ring-2 ring-indigo-600" : ""
                    }`}
                  >
                    {/* Widget Header */}
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
                      <span className="font-bold text-xs text-slate-800 flex items-center space-x-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>
                        <span>{widget.title}</span>
                      </span>
                      
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => setActiveConfigWidgetId(activeConfigWidgetId === widget.id ? null : widget.id)}
                          className="p-1 hover:bg-slate-50 rounded text-slate-400 hover:text-slate-700"
                          title={__("Ajustar Widget")}
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => toggleWidgetEnabled(widget.id, false)}
                          className="p-1 hover:bg-slate-50 rounded text-[10px] font-bold text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                          title={__("Ocultar del Escritorio")}
                        >
                          {__("Ocultar")}
                        </button>
                      </div>
                    </div>

                    {/* Widget Content based on Type */}
                    <div className="flex-1 text-xs mb-4">
                      
                      {/* Gauge style */}
                      {widget.type === "performance_gauge" && (
                        <div className="space-y-3 py-1">
                          <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded border border-slate-200">
                            <div>
                              <span className="text-[9px] text-slate-400 block uppercase font-bold tracking-wider">{__("FCP Estimado")}</span>
                              <span className="font-mono text-base font-bold text-indigo-600">{(metrics.speedIndexMs / 1000).toFixed(2)}s</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[9px] text-slate-400 block uppercase font-bold tracking-wider">{__("DOM Depth")}</span>
                              <span className="font-mono text-base font-bold text-slate-700">{metrics.domDepth} niveles</span>
                            </div>
                          </div>

                          {/* Render custom legends */}
                          {widget.config.showLegend && (
                            <div className="text-[10px] text-indigo-900 leading-relaxed bg-indigo-50/45 p-2 rounded border border-indigo-100 font-sans">
                              🚀 <strong>{__("Diagnóstico:")}</strong> Al utilizar bloques nativos ligeros, Velocita ha evitado descargar 450 KB de librerías JS pesadas de Elementor. Tu puntuación de Core Web Vitals es 100/100.
                            </div>
                          )}
                        </div>
                      )}

                      {/* Recent Activities list */}
                      {widget.type === "recent_activity" && (
                        <div className="space-y-2">
                          <ul className="space-y-2">
                            {[
                              { title: wpMetaSimulation.post_title, type: "Entrada", date: "Hoy" },
                              { title: "Contacto con Carga Rápida", type: "Página", date: "Ayer" },
                              { title: "Servicios WCAG AAA", type: "Página", date: "Hace 3 días" },
                              { title: "Landing de Ventas Súper-Ligera", type: "Entrada", date: "Hace 5 días" }
                            ].slice(0, widget.config.limit || 3).map((act, i) => (
                              <li key={i} className="flex justify-between items-center bg-slate-50 p-2 rounded border border-slate-200">
                                <div className="truncate pr-2">
                                  <span className="font-bold text-slate-700 block truncate">{act.title}</span>
                                  <span className="text-[9px] text-slate-400 uppercase">{act.type} • {act.date}</span>
                                </div>
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Quick Stats Grid */}
                      {widget.type === "quick_stats" && (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-slate-50 p-2 rounded border border-slate-200">
                            <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">{__("Total Bloques")}</span>
                            <span className="text-base font-extrabold text-slate-800 font-mono">{metrics.totalBlocks}</span>
                          </div>
                          <div className="bg-slate-50 p-2 rounded border border-slate-200">
                            <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">{__("Consultas SQL")}</span>
                            <span className="text-base font-extrabold text-slate-800 font-mono">1</span>
                          </div>
                          <div className="bg-slate-50 p-2 rounded border border-slate-200">
                            <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">{__("Estilo CSS")}</span>
                            <span className="text-base font-extrabold text-slate-800 font-mono">{metrics.totalCssSizeKb} KB</span>
                          </div>
                          <div className="bg-slate-50 p-2 rounded border border-slate-200">
                            <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">{__("JS Pesado")}</span>
                            <span className="text-base font-extrabold text-indigo-600 font-mono">0 KB</span>
                          </div>
                        </div>
                      )}

                      {/* Velocita News feed */}
                      {widget.type === "velocita_news" && (
                        <div className="space-y-2 leading-relaxed text-slate-500 text-[11px] font-sans">
                          <div className="border-l-2 border-indigo-600 pl-2">
                            <strong className="text-slate-800 font-bold">{__("Recomendación Core:")}</strong> Desactiva los emojis nativos de WordPress para ahorrar otra petición HTTP de 12KB en el encabezado.
                          </div>
                          <div className="border-l-2 border-indigo-600 pl-2">
                            <strong className="text-slate-800 font-bold">{__("Compatibilidad:")}</strong> Todos tus bloques creados son 100% compatibles con temas modernos FSE (Full Site Editing) como Twenty Twenty-Four.
                          </div>
                        </div>
                      )}

                    </div>

                    {/* Expandable Widget Settings Area */}
                    {activeConfigWidgetId === widget.id && (
                      <div className="border-t border-slate-200 pt-3 mt-2 bg-slate-50 -mx-4 -mb-4 p-3 rounded-b-lg space-y-2">
                        <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">{__("Ajustes del Widget")}</span>
                        
                        {widget.type === "performance_gauge" && (
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-500">{__("Mostrar Diagnóstico IA")}</span>
                            <input
                              type="checkbox"
                              checked={!!widget.config.showLegend}
                              onChange={(e) => updateWidgetConfig(widget.id, "showLegend", e.target.checked)}
                              className="w-3 h-3 text-indigo-600 focus:ring-indigo-500 bg-white border-slate-200 rounded"
                            />
                          </div>
                        )}

                        {widget.type === "recent_activity" && (
                          <div className="flex items-center justify-between space-x-2">
                            <span className="text-[10px] text-slate-500">{__("Límite de Consultas")}</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={widget.config.limit || 3}
                              onChange={(e) => updateWidgetConfig(widget.id, "limit", parseInt(e.target.value) || 3)}
                              className="w-16 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[10px] text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                          </div>
                        )}

                        {widget.type === "quick_stats" && (
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-500">{__("Tema Visual")}</span>
                            <select
                              value={widget.config.colorTheme || "green"}
                              onChange={(e) => updateWidgetConfig(widget.id, "colorTheme", e.target.value)}
                              className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[10px] text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            >
                              <option value="green">{__("Esmeralda Core")}</option>
                              <option value="blue">{__("Azul Rendimiento")}</option>
                              <option value="purple">{__("Púrpura Elegante")}</option>
                              <option value="amber">{__("Ámbar Seguro")}</option>
                            </select>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-slate-500">{__("Columna Panel")}</span>
                          <div className="flex space-x-1">
                            <button
                              onClick={() => changeWidgetPosition(widget.id, "normal")}
                              className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer ${widget.position === "normal" ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"}`}
                            >
                              {__("Principal")}
                            </button>
                            <button
                              onClick={() => changeWidgetPosition(widget.id, "side")}
                              className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer ${widget.position === "side" ? "bg-indigo-600 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"}`}
                            >
                              {__("Lateral")}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Hidden Widget recovery placeholder */}
              {widgets.some(w => !w.enabled) && (
                <div className="col-span-1 md:col-span-2 bg-white border border-dashed border-slate-200 p-4 rounded-lg flex flex-col items-center justify-center text-slate-400">
                  <span className="text-xs font-bold text-slate-700 block mb-2 font-sans">{__("Widgets Ocultados en el Escritorio")}</span>
                  <div className="flex flex-wrap gap-2">
                    {widgets.map(w => !w.enabled && (
                      <button
                        key={w.id}
                        onClick={() => toggleWidgetEnabled(w.id, true)}
                        className="bg-slate-50 border border-slate-200 hover:bg-slate-100 hover:border-slate-300 text-[10px] font-bold text-indigo-600 px-2.5 py-1 rounded flex items-center space-x-1 transition-all cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{__("Mostrar \"")}{w.title}"</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Performance analysis chart and notes */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 flex items-center space-x-1.5">
                <BarChart2 className="w-4 h-4" />
                <span>{__("¿Por qué Velocita es 10x más rápido que Elementor?")}</span>
              </h4>

              <div className="space-y-3 text-xs leading-relaxed text-slate-500 font-sans">
                <p>
                  {__("Los maquetadores clásicos (Elementor, Divi, Beaver) cargan un gran volumen de librerías estáticas antes de pintar el primer píxel (TTFB / LCP lentos) y crean un árbol del DOM extremadamente profundo.")}
                </p>

                {/* Performance Comparison Chart */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div className="bg-slate-50 p-3.5 rounded border border-slate-200">
                    <span className="font-bold text-red-600 block mb-2">{__("Elementor Tradicional")}</span>
                    <div className="space-y-1.5 font-mono text-[10px] text-slate-600">
                      <div className="flex justify-between">
                        <span>{__("Peso Core JS/CSS:")}</span>
                        <span className="font-bold text-red-600">{__("~750 KB")}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{__("Llamadas a Base de Datos:")}</span>
                        <span className="font-bold text-red-600">{__("18-25 queries")}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{__("Nivel de Anidamiento DOM:")}</span>
                        <span className="font-bold text-red-600">{__("15-18 niveles")}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-3.5 rounded border border-slate-200">
                    <span className="font-bold text-indigo-600 block mb-2">{__("Velocita Core Builder")}</span>
                    <div className="space-y-1.5 font-mono text-[10px] text-slate-600">
                      <div className="flex justify-between">
                        <span>{__("Peso Core JS/CSS:")}</span>
                        <span className="font-bold text-indigo-600">{__("0 KB (Nativo HTML)")}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{__("Llamadas a Base de Datos:")}</span>
                        <span className="font-bold text-indigo-600">{__("1 query optimizada")}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{__("Nivel de Anidamiento DOM:")}</span>
                        <span className="font-bold text-indigo-600">{__("3-4 niveles")}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Column 3: WordPress Meta Global Variables & Custom Bindings */}
          <div className="space-y-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-2">
              <Database className="w-4 h-4 text-indigo-600" />
              <span>{__("Opciones de Visualización Dinámica")}</span>
            </h3>

            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
              <div>
                <span className="font-bold text-xs text-slate-800 block font-sans">{__("Simulador de Variables de WP")}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 leading-normal font-sans">{__("Modifica los valores que se cargan en la base de datos de WordPress para comprobar cómo se renderizan tus bloques vinculados en tiempo real.")}</span>
              </div>

              <div className="space-y-3.5 pt-2">
                
                {/* 1. Site Title */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 font-bold block flex items-center space-x-1">
                    <Globe className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{__("Título del Sitio (site_title)")}</span>
                  </label>
                  <input
                    type="text"
                    value={wpMetaSimulation.site_title}
                    onChange={(e) => setWpMetaSimulation({ ...wpMetaSimulation, site_title: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </div>

                {/* 2. Post Title */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 font-bold block flex items-center space-x-1">
                    <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{__("Título de Entrada Activa (post_title)")}</span>
                  </label>
                  <input
                    type="text"
                    value={wpMetaSimulation.post_title}
                    onChange={(e) => setWpMetaSimulation({ ...wpMetaSimulation, post_title: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </div>

                {/* 3. Post Author */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 font-bold block flex items-center space-x-1">
                    <User className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{__("Autor del Post (post_author)")}</span>
                  </label>
                  <input
                    type="text"
                    value={wpMetaSimulation.post_author}
                    onChange={(e) => setWpMetaSimulation({ ...wpMetaSimulation, post_author: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </div>

                {/* 4. Post Date */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 font-bold block flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{__("Fecha de Publicación (post_date)")}</span>
                  </label>
                  <input
                    type="text"
                    value={wpMetaSimulation.post_date}
                    onChange={(e) => setWpMetaSimulation({ ...wpMetaSimulation, post_date: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </div>

                {/* 5. Custom Field */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 font-bold block flex items-center space-x-1">
                    <Database className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{__("Campo Personalizado (custom_meta)")}</span>
                  </label>
                  <input
                    type="text"
                    value={wpMetaSimulation.custom_meta}
                    onChange={(e) => setWpMetaSimulation({ ...wpMetaSimulation, custom_meta: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                  />
                </div>

              </div>
            </div>

            {/* Quick guide on how variables are dynamic */}
            <div className="bg-indigo-50/50 border border-indigo-100 p-4 rounded-lg text-xs text-slate-500 space-y-2 leading-relaxed font-sans">
              <span className="font-bold text-slate-800 block flex items-center space-x-1">
                <Check className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                <span>{__("¿Cómo usar en el maquetador?")}</span>
              </span>
              {__("En el maquetador visual, selecciona cualquier bloque (ej. Encabezado), activa la pestaña \"Campos Dinámicos WordPress\" del Inspector, y vincúlalo. Los cambios realizados aquí se sincronizarán inmediatamente.")}
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
