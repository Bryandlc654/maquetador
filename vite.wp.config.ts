import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  build: {
    outDir: "dist-wp",
    emptyOutDir: true,
    cssCodeSplit: false,
    // Code splitting strategy:
    // - Admin: single JS bundle (velocita-builder.js) = React + lucide + app
    // - Frontend: ZERO JavaScript. Pure PHP rendering via velocita-builder.php
    // - CSS: separated into velocita-builder.css via assetFileNames
    // - For larger apps, move widgets to dynamic imports: import("./widgets/Accordion")
    rollupOptions: {
      output: {
        format: "iife",
        inlineDynamicImports: true,
        manualChunks: undefined,
        assetFileNames: "velocita-builder.[ext]",
        entryFileNames: "velocita-builder.js",
      },
    },
  },
});
