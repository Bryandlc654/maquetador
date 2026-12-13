import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Rutas relativas: los chunks se resuelven junto a velocity-builder.js,
  // este donde este instalado el plugin.
  base: "./",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  build: {
    outDir: "dist-wp",
    emptyOutDir: true,
    cssCodeSplit: false,
    // Estrategia de carga:
    // - Admin: velocity-builder.js (modulo ES) + chunks/vendor-*.js con las
    //   dependencias (hash estable entre versiones del plugin -> cache del
    //   navegador) + chunks/* de modales que se cargan al abrirlos.
    //   WordPress lo encola con type="module" (includes/admin/menu.php).
    // - Frontend: CERO JavaScript del editor. Render PHP puro.
    // - CSS: un unico velocity-builder.css.
    rollupOptions: {
      output: {
        format: "es",
        entryFileNames: "velocity-builder.js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "velocity-builder.[ext]",
        manualChunks(id) {
          if (id.includes("node_modules")) {
            return "vendor";
          }
          // El modulo de entrada va a un chunk con hash ("app"), de modo que
          // velocity-builder.js queda como fachada minima. Asi los chunks de
          // los modales importan chunks/app-*.js y NUNCA la entrada: WordPress
          // carga la entrada como velocity-builder.js?ver=N y, si los chunks la
          // importaran sin ?ver, el navegador la evaluaria dos veces (stores y
          // contextos de React duplicados) o usaria una copia vieja de la cache.
          if (/[\\/]src[\\/]main\.tsx$/.test(id)) {
            return "app";
          }
          return undefined;
        },
      },
    },
  },
});
