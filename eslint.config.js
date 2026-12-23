import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

// Lightweight lint: recommended rules only, no stylistic churn (prettier
// owns formatting). Rules disabled below are noisy on this codebase for
// documented reasons, not to hide bugs.
export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "mobile/**",
      "drizzle/meta/**",
      "client/public/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["client/src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    languageOptions: { globals: globals.browser },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // New in react-hooks v7: flags setState in effects. Our effects sync
      // local state from server queries / URL params (saved ids, profile
      // form, reader chapter) — legitimate external-system sync. Revisit
      // per-component rather than rewriting every page in this phase.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    files: ["server/**/*.ts", "shared/**/*.ts", "scripts/**/*.ts", "*.config.ts"],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      // Existing code uses `any` at Manus/OAuth boundaries and in a few
      // tRPC payload casts; banning it outright would be a big-bang refactor.
      "@typescript-eslint/no-explicit-any": "warn",
      // Underscore-prefixed args/vars are the codebase's "intentionally
      // unused" convention (destructured-away PII fields, etc.).
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  }
);
