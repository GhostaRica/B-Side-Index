import javascript from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import prettier from "eslint-config-prettier";
import globals from "globals";
import typescript from "typescript-eslint";
import svelteConfig from "./svelte.config.js";

export default typescript.config(
  {
    ignores: [".output/", ".wxt/", "node_modules/"],
  },
  javascript.configs.recommended,
  ...typescript.configs.recommended,
  ...svelte.configs.recommended,
  prettier,
  ...svelte.configs.prettier,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.webextensions,
      },
    },
    rules: {
      // The matching code uses control characters in regexes on purpose, as placeholders.
      "no-control-regex": "off",

      // Readability: spelled-out names, flat code, one thing per line.
      // Object keys are skipped: some APIs need short ones, like Subsonic's u, v, c and f.
      "id-length": ["error", { min: 2, exceptions: ["_"], properties: "never" }],
      "no-nested-ternary": "error",
      "max-depth": ["error", 4],
      "max-params": ["error", 4],
      curly: "error",
      "max-statements-per-line": ["error", { max: 1 }],

      // Consistency.
      eqeqeq: "error",
      "prefer-const": "error",
      "no-var": "error",
      "no-else-return": "error",
      "object-shorthand": "error",
      "prefer-template": "error",
      "no-unneeded-ternary": "error",
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: {
        parser: typescript.parser,
        extraFileExtensions: [".svelte"],
        svelteConfig,
      },
    },
    rules: {
      // Svelte's version leaves `let { ... } = $props()` alone, which is the normal way to read props.
      "prefer-const": "off",
      "svelte/prefer-const": "error",
    },
  },
);
