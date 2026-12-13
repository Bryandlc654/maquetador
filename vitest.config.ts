import { defineConfig } from "vitest/config";

/**
 * Pruebas unitarias de utilidades JS/TS.
 *
 * Entorno `node` a propósito: solo se prueban funciones puras (serialización
 * estable, migraciones, normalización y sanitización). Los flujos que necesitan
 * DOM/React quedan cubiertos por Playwright en `tests/e2e`.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/js/**/*.test.ts"],
    reporters: ["default"],
  },
});
