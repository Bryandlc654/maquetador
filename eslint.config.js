import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * ESLint flat config.
 *
 * Objetivo: detectar errores reales (variables sin usar, hooks mal usados,
 * imports/globales inexistentes) sin convertir la deuda histórica de `any` o
 * de formato en un gate imposible. `strict` de TypeScript sigue desactivado.
 */
export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "dist-wp/**",
      "dist-plugin/**",
      "build/**",
      "dist/**",
      "coverage/**",
      "languages/**",
      "tests/e2e/test-results/**",
      "tests/e2e/.auth/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,js,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.node,
        // Globales de WordPress usadas por el bootstrap del editor.
        wp: "readonly",
        jQuery: "readonly",
      },
    },
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Deuda heredada: no bloquea el CI, pero tampoco se fomenta.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrors: "none",
          ignoreRestSiblings: true,
        },
      ],
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/triple-slash-reference": "off",
      // El repo usa catches vacíos como parte de su estilo defensivo.
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-useless-escape": "off",
      "no-control-regex": "off",
      "no-case-declarations": "off",
      "prefer-const": "off",
    },
  },
  {
    files: ["scripts/**/*.mjs", "eslint.config.js", "vitest.config.ts"],
    rules: {
      "no-console": "off",
    },
  },
);
