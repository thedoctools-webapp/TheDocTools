import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// Design-token guard | see docs/adr/0001-design-tokens.md.
// Bans raw color utilities and hex values in JSX/TSX className strings
// outside the two allowed exception zones (shadcn primitives and the CSS
// playground demos). Legitimate one-offs (image-canvas overlays) can add
// `// eslint-disable-next-line design-tokens/no-raw-color` inline.
const RAW_COLOR_PATTERN =
  /\b(?:text|bg|border|from|to|via|ring|placeholder|caret|decoration|divide|outline|shadow|fill|stroke)-(?:white|black|(?:gray|slate|zinc|neutral|stone)-\d{2,3})\b|#[0-9a-fA-F]{3,8}\b/;

export default tseslint.config(
  { ignores: ["dist", "node_modules", "coverage", ".lovable"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // DX-only signal; not a correctness issue and not blocking prod. Disabled to keep CI clean.
      "react-refresh/only-export-components": "off",
      "@typescript-eslint/no-unused-vars": "off",
      // Tuned to "off" project-wide: DocTools has many third-party payloads (pdf-lib, canvas, xlsx)
      // where `any` is the pragmatic type. Re-enable per-file with an eslint-disable comment when needed.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-empty-object-type": "warn",
      "no-empty": "warn",
      "no-useless-escape": "warn",
      "no-regex-spaces": "warn",
      "no-control-regex": "off",
    },
  },
  // Design-token guard | applies to app code only, not primitives or CSS playgrounds.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/components/ui/**",
      "src/pages/playground/**",
      // Third-party CSS demos and legacy areas can be added here as needed.
    ],
    rules: {
      "no-restricted-syntax": [
        "warn",
        {
          selector: `Literal[value=/${RAW_COLOR_PATTERN.source}/]`,
          message:
            "Design tokens only. Use semantic Tailwind classes (bg-primary, text-foreground) or extend index.css. See docs/adr/0001-design-tokens.md.",
        },
        {
          selector: `TemplateElement[value.raw=/${RAW_COLOR_PATTERN.source}/]`,
          message:
            "Design tokens only. Use semantic Tailwind classes (bg-primary, text-foreground) or extend index.css. See docs/adr/0001-design-tokens.md.",
        },
      ],
    },
  },
  // Wave 3 | Module-boundary guard.
  // DocTools has drifted toward 40+ cross-context hook imports. We model a
  // lightweight bounded-context graph via no-restricted-imports and surface
  // violations as warnings (non-blocking) so we can pay the debt down
  // incrementally before promoting to errors.
  //
  // Layer order (higher may import lower, not the other way around):
  //   pages, workspace  ->  components  ->  hooks, contexts  ->  lib, seo, validation, integrations
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**", "src/test/**", "src/pages/playground/**"],
    rules: {
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            {
              group: ["@/pages/*", "@/pages"],
              message:
                "Boundary: pages/ is a top-layer entrypoint. Extract shared logic into components/hooks/lib instead of importing across pages.",
            },
            {
              group: ["@/workspace/*"],
              message:
                "Boundary: workspace/ is a top-layer feature. Import from components/hooks/lib, not workspace, in shared layers.",
            },
          ],
        },
      ],
    },
  },
  // hooks/ and contexts/ must not depend on pages, components, or workspace
  // (upward imports create tangled graphs and defeat lazy loading).
  {
    files: ["src/hooks/**/*.{ts,tsx}", "src/contexts/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            { group: ["@/pages/*"], message: "Boundary: hooks/contexts cannot import from pages." },
            { group: ["@/components/*"], message: "Boundary: hooks/contexts cannot import from components." },
            { group: ["@/workspace/*"], message: "Boundary: hooks/contexts cannot import from workspace." },
          ],
        },
      ],
    },
  },
  // lib/, seo/, validation/ are leaf layers: no imports from higher layers.
  {
    files: ["src/lib/**/*.{ts,tsx}", "src/seo/**/*.{ts,tsx}", "src/validation/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            { group: ["@/pages/*"], message: "Boundary: leaf layers cannot import pages." },
            { group: ["@/components/*"], message: "Boundary: leaf layers cannot import components." },
            { group: ["@/hooks/*"], message: "Boundary: leaf layers cannot import hooks." },
            { group: ["@/contexts/*"], message: "Boundary: leaf layers cannot import contexts." },
            { group: ["@/workspace/*"], message: "Boundary: leaf layers cannot import workspace." },
          ],
        },
      ],
    },
  },
);


