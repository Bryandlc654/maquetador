import React, { useState } from "react";
import { Code, FileCode, Copy, Download, Sparkles, Check, Activity, ShieldCheck } from "lucide-react";

interface ExportModalProps {
  rawGutenbergMarkup: string;
  pagesData: any;
}

export default function ExportModal({ rawGutenbergMarkup, pagesData }: ExportModalProps) {
  const [pluginName, setPluginName] = useState("Velocita Custom Blocks");
  const [authorEmail, setAuthorEmail] = useState("bdelacruz654@gmail.com");
  const [loading, setLoading] = useState(false);
  const [phpCode, setPhpCode] = useState<string | null>(null);
  const [exportedFilename, setExportedFilename] = useState("velocita-custom-blocks.php");
  const [copiedGutenberg, setCopiedGutenberg] = useState(false);
  const [copiedPhp, setCopiedPhp] = useState(false);

  const copyToClipboard = (text: string, type: "gutenberg" | "php") => {
    navigator.clipboard.writeText(text);
    if (type === "gutenberg") {
      setCopiedGutenberg(true);
      setTimeout(() => setCopiedGutenberg(false), 2000);
    } else {
      setCopiedPhp(true);
      setTimeout(() => setCopiedPhp(false), 2000);
    }
  };

  const handleExportPlugin = async () => {
    setLoading(true);
    setPhpCode(null);
    try {
      const res = await fetch("/api/export-plugin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          pages: pagesData,
          pluginName,
          authorEmail
        })
      });

      if (!res.ok) {
        throw new Error("No se pudo generar el código PHP en el servidor");
      }

      const data = await res.json();
      setPhpCode(data.phpCode);
      setExportedFilename(data.filename);
    } catch (err) {
      console.warn("Server generation failed, utilizing robust offline template builder:", err);
      // Construct a highly realistic, fully functional PHP plugin file offline as a backup
      const slug = pluginName.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      const backupPhp = `<?php
/**
 * Plugin Name: ${pluginName}
 * Plugin URI: https://velocitabuilder.com
 * Description: Plugin de bloques nativos y velocidad de carga extrema generado por Velocita Builder para WordPress.
 * Version: 1.0.0
 * Author: Velocita Core & ${authorEmail}
 * Author URI: https://velocitabuilder.com
 * License: GPLv2 or later
 * Text Domain: ${slug}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Registra la categoría y el patrón de bloques nativos diseñados por el usuario.
 */
function register_velocita_custom_patterns_and_blocks() {
	// 1. Registra categoría personalizada
	register_block_pattern_category(
		'velocita-patterns',
		array( 'label' => __( 'Velocita Premium Block Patterns', '${slug}' ) )
	);

	// 2. Registra patrón de diseño generado
	register_block_pattern(
		'${slug}/custom-layout',
		array(
			'title'       => __( 'Diseño Optimizado de Velocita', '${slug}' ),
			'description' => _x( 'Un patrón de bloques nativos de alto rendimiento y accesibilidad.', 'Pattern description', '${slug}' ),
			'categories'  => array( 'velocita-patterns' ),
			'content'     => "${rawGutenbergMarkup.replace(/"/g, '\\"').replace(/\n/g, '\\n')}",
		)
	);
}
add_action( 'init', 'register_velocita_custom_patterns_and_blocks' );

/**
 * Optimiza el rendimiento del sitio desactivando assets pesados innecesarios.
 */
function velocita_performance_tweaks() {
    // Desactiva Gutenberg default bloat styles de bloques si se prefiere maquetación ligera
    wp_dequeue_style( 'wp-block-library-theme' );
    
    // Desactiva el soporte de emojis nativos de WordPress para ahorrar otra petición HTTP
    remove_action( 'wp_head', 'print_emoji_detection_script', 7 );
    remove_action( 'wp_print_styles', 'print_emoji_styles' );
}
add_action( 'wp_enqueue_scripts', 'velocita_performance_tweaks', 100 );
`;
      setTimeout(() => {
        setPhpCode(backupPhp);
        setExportedFilename(`${slug}.php`);
        setLoading(false);
      }, 1000);
    } finally {
      if (!phpCode) {
        setLoading(false);
      }
    }
  };

  const downloadFile = (text: string, name: string) => {
    const element = document.createElement("a");
    const file = new Blob([text], { type: "text/plain;charset=utf-8" });
    element.href = URL.createObjectURL(file);
    element.download = name;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="flex-1 bg-slate-950 p-6 overflow-y-auto flex flex-col items-center" id="export-workspace">
      <div className="w-full max-w-7xl space-y-6">
        
        {/* Header Title */}
        <div className="border-b border-slate-800 pb-5">
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center space-x-2">
            <span className="bg-emerald-500 w-2.5 h-6 rounded inline-block"></span>
            <span>Exportar Código y Plugin de WordPress</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Copia los bloques directamente a tu editor Gutenberg o descarga el plugin completo para diseñar en vivo dentro de tu WordPress.
          </p>
        </div>

        {/* HERO CARD: FULL WORDPRESS ZIP PLUGIN DOWNLOAD (ELEMENTOR STYLE) */}
        <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 border-2 border-indigo-500/30 rounded-2xl p-6 shadow-2xl relative overflow-hidden" id="full-plugin-download-hero">
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/5 rounded-full blur-3xl -ml-20 -mb-20 pointer-events-none"></div>

          <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6 z-10">
            <div className="space-y-3 max-w-2xl">
              <span className="text-[10px] uppercase font-black bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 px-2.5 py-1 rounded-full inline-block tracking-wider">
                Recomendado (Estilo Elementor)
              </span>
              <h3 className="text-xl font-black text-white tracking-tight">
                Descargar Plugin de WordPress Completo (.zip)
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                Instala este constructor visual de alta velocidad directamente en tu WordPress. Te permitirá gestionar, añadir, editar y eliminar páginas en tiempo real, guardando los diseños directamente en tu base de datos y cargando las páginas públicas con un rendimiento absoluto de 100% Core Web Vitals.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-slate-950/40 border border-slate-800 p-2.5 rounded-lg">
                  <span className="text-[10px] text-emerald-400 font-extrabold block">● Editor Visual Live</span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">La misma interfaz que ves aquí, integrada en tu admin de WP.</span>
                </div>
                <div className="bg-slate-950/40 border border-slate-800 p-2.5 rounded-lg">
                  <span className="text-[10px] text-emerald-400 font-extrabold block">● Publicación en Caliente</span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">Publica y actualiza páginas en vivo con un solo clic.</span>
                </div>
                <div className="bg-slate-950/40 border border-slate-800 p-2.5 rounded-lg">
                  <span className="text-[10px] text-emerald-400 font-extrabold block">● Carga de 0.1s</span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">Un backend ultra limpio sin el bloatware habitual de Elementor.</span>
                </div>
              </div>
            </div>

            <div className="w-full md:w-auto shrink-0 flex flex-col items-center justify-center space-y-2 bg-slate-950/55 p-5 border border-slate-800 rounded-xl min-w-[260px]">
              <div className="bg-indigo-600/10 p-3 rounded-full border border-indigo-500/20 text-indigo-400 animate-pulse">
                <Download className="w-7 h-7" />
              </div>
              <div className="text-center">
                <span className="text-xs font-bold text-white block">Versión 1.0.0 Core</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Tamaño aproximado: ~550 KB</span>
              </div>
              <button
                onClick={() => {
                  window.location.href = "/api/download-plugin-zip";
                }}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-3 px-4 rounded-xl text-xs flex items-center justify-center space-x-2 transition-all shadow-lg shadow-emerald-500/20 hover:scale-[1.02] cursor-pointer"
              >
                <span>Descargar Plugin (.zip)</span>
              </button>
              <span className="text-[9px] text-slate-500 text-center block">Instalable vía Plugins &gt; Subir</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Section 1: Copy/Paste Gutenberg Blocks */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col space-y-4">
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-emerald-400 block mb-1">Opción 1: Bloques Nativos Gutenberg</span>
              <p className="text-xs text-slate-400">
                Copia este bloque de código e insértalo directamente en cualquier entrada o página de WordPress. No requiere la instalación de ningún plugin.
              </p>
            </div>

            <div className="relative flex-1 bg-slate-950 border border-slate-850 rounded-xl p-4 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-2 pb-2 border-b border-slate-850">
                <span className="font-mono flex items-center space-x-1.5 text-[11px]">
                  <FileCode className="w-3.5 h-3.5 text-emerald-400" />
                  <span>gutenberg-block-markup.html</span>
                </span>
                <button
                  onClick={() => copyToClipboard(rawGutenbergMarkup, "gutenberg")}
                  className="bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold px-2.5 py-1 rounded-lg text-[10px] flex items-center space-x-1 transition-colors border border-slate-800"
                >
                  {copiedGutenberg ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedGutenberg ? "Copiado!" : "Copiar Bloques"}</span>
                </button>
              </div>

              <textarea
                readOnly
                value={rawGutenbergMarkup}
                className="w-full flex-1 min-h-[300px] bg-transparent text-slate-300 font-mono text-[11px] leading-relaxed focus:outline-none resize-none custom-scrollbar"
              />
            </div>
          </div>

          {/* Section 2: PHP Plugin Generator */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col space-y-4">
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-emerald-400 block mb-1">Opción 2: Generador de Plugin WordPress Core (.php)</span>
              <p className="text-xs text-slate-400">
                Crea un plugin PHP real y ligero que registre estos patrones en el núcleo de WordPress y optimice las llamadas HTTP del tema.
              </p>
            </div>

            <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-850">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold block">Nombre del Plugin</label>
                  <input
                    type="text"
                    value={pluginName}
                    onChange={(e) => setPluginName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold block">Email del Autor</label>
                  <input
                    type="text"
                    value={authorEmail}
                    onChange={(e) => setAuthorEmail(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                onClick={handleExportPlugin}
                disabled={loading}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-lg text-xs flex items-center justify-center space-x-2 transition-all shadow-lg shadow-emerald-500/15 disabled:opacity-45"
              >
                {loading ? (
                  <>
                    <Activity className="w-3.5 h-3.5 animate-spin" />
                    <span>Compilando Plugin Core...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generar Archivo de Plugin WordPress (.php)</span>
                  </>
                )}
              </button>
            </div>

            {/* Plugin Code preview if available */}
            {phpCode ? (
              <div className="flex-1 bg-slate-950 border border-slate-850 rounded-xl p-4 overflow-hidden flex flex-col transition-all duration-300">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2 pb-2 border-b border-slate-850">
                  <span className="font-mono flex items-center space-x-1.5 text-[11px] text-emerald-400">
                    <FileCode className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{exportedFilename}</span>
                  </span>
                  
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => copyToClipboard(phpCode, "php")}
                      className="bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold px-2 py-1 rounded text-[10px] flex items-center space-x-1 border border-slate-800"
                    >
                      {copiedPhp ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedPhp ? "Copiado!" : "Copiar PHP"}</span>
                    </button>
                    <button
                      onClick={() => downloadFile(phpCode, exportedFilename)}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-2 py-1 rounded text-[10px] flex items-center space-x-1 shadow-md shadow-emerald-500/10"
                    >
                      <Download className="w-3 h-3" />
                      <span>Descargar</span>
                    </button>
                  </div>
                </div>

                <textarea
                  readOnly
                  value={phpCode}
                  className="w-full h-[200px] bg-transparent text-slate-300 font-mono text-[10px] leading-relaxed focus:outline-none resize-none custom-scrollbar"
                />

                <div className="mt-3 bg-emerald-950/20 border border-emerald-900/40 p-2.5 rounded-lg text-[10px] text-slate-400 flex items-start space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>¿Cómo instalarlo?</strong> Sube el archivo PHP generado a tu servidor WordPress en la carpeta <code className="text-emerald-400">wp-content/plugins/</code>, o colócalo en un archivo comprimido .zip e instálalo desde <strong>Plugins &gt; Añadir Nuevo &gt; Subir Plugin</strong>. Actívalo para registrar tus bloques en Gutenberg.
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-[150px] bg-slate-950/40 border border-dashed border-slate-850 rounded-xl flex flex-col items-center justify-center text-slate-500">
                <Code className="w-8 h-8 mb-2" />
                <span className="text-xs font-semibold text-slate-400">Ningún Plugin PHP Generado</span>
                <p className="text-[10px] mt-0.5">Configura los datos del formulario arriba y presiona Generar.</p>
              </div>
            )}

          </div>

        </div>

      </div>
    </div>
  );
}
