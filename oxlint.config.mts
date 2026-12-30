import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: cloudflare.ignorePatterns,
  rules: {
    "curly": "off",
    "eqeqeq": "off",
    "no-empty": "off",
    "no-promise-executor-return": "off",
    "quality/no-conditional-empty-object-spread": "off",
    "typescript/no-floating-promises": "off",
    "typescript/no-misused-promises": "off",
    "typescript/no-unsafe-unary-minus": "off",
    "typescript/require-array-sort-compare": "off",
    "typescript/unbound-method": "off",
    "typescript/use-unknown-in-catch-callback-variable": "off",
    "unicorn/consistent-function-scoping": "off",
    "unicorn/numeric-separators-style": "off",
    "unicorn/prefer-string-replace-all": "off",
  },
  overrides: [
    {
      // The Node host and tests are CommonJS, not ES modules.
      files: ["host/*.cjs", "tests/*.cjs"],
      rules: { "typescript/no-require-imports": "off" },
    },
    {
      // Node loads the same catalog that index.html supplies to the classic script.
      files: ["model.js"],
      globals: { Catalog: "readonly" },
      rules: { "typescript/no-require-imports": ["error", { allow: [String.raw`^\./catalog\.js$`] }] },
    },
    // index.html loads these as classic scripts in a fixed order.
    {
      files: ["storage.js"],
      globals: { Ledger: "readonly" },
      // app.js consumes the script's top-level binding.
      rules: { "no-unused-vars": ["error", { args: "none", varsIgnorePattern: "^_|^StorageBook$" }] },
    },
    {
      files: ["quick-actions.js"],
      rules: { "no-unused-vars": ["error", { args: "none", varsIgnorePattern: "^_|^setupQuickActions$" }] },
      globals: {
        $: "readonly",
        view: "readonly",
        escapeHTML: "readonly",
        identity: "readonly",
        Ledger: "readonly",
        StorageBook: "readonly",
        dateText: "readonly",
        render: "readonly",
        notify: "readonly",
        icon: "readonly",
        showRecords: "readonly",
        suspensionNotice: "readonly",
      },
    },
    {
      files: ["app.js"],
      globals: {
        applyTheme: "readonly",
        scenes: "readonly",
        themeMode: "readonly",
        themePreference: "readonly",
        icon: "readonly",
        Catalog: "readonly",
        Ledger: "readonly",
        StorageBook: "readonly",
        setupQuickActions: "readonly",
      },
    },
  ],
});
