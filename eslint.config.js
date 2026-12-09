import { FlatCompat } from "@eslint/eslintrc";
import tseslint from "typescript-eslint";

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

/**
 * @param {string[]} patterns
 * @param {string} message
 * @returns {import("eslint").Linter.RulesRecord}
 */
function restrictLayers(patterns, message) {
  return {
    "no-restricted-imports": [
      "error",
      {
        patterns: [{ group: patterns, message }],
      },
    ],
  };
}

export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "next-env.d.ts",
      "video/**",
      ".worktrees/**",
    ],
  },
  ...compat.extends("next/core-web-vitals"),
  {
    files: ["**/*.ts", "**/*.tsx"],
    extends: [
      ...tseslint.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    rules: {
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/consistent-type-imports": [
        "warn",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
    },
  },
  // Architectural layer boundaries (see docs/architecture/adr/ADR-0001-layered-architecture.md)
  {
    files: ["src/types/**/*.{ts,tsx,js,jsx}"],
    rules: restrictLayers(
      [
        "~/env*",
        "~/utils/**",
        "~/lib/**",
        "~/store",
        "~/store/**",
        "~/hooks/**",
        "~/components/**",
        "~/pages/**",
        "../env*",
        "../utils/**",
        "../lib/**",
        "../store",
        "../store/**",
        "../hooks/**",
        "../components/**",
        "../pages/**",
      ],
      "src/types is Layer 0 and must not import from higher layers.",
    ),
  },
  {
    files: ["src/utils/**/*.{ts,tsx,js,jsx}"],
    rules: restrictLayers(
      [
        "~/env*",
        "~/lib/**",
        "~/store",
        "~/store/**",
        "~/hooks/**",
        "~/components/**",
        "~/pages/**",
        "../env*",
        "../lib/**",
        "../store",
        "../store/**",
        "../hooks/**",
        "../components/**",
        "../pages/**",
      ],
      "src/utils is Layer 1 and may only depend on src/types and sibling utils.",
    ),
  },
  {
    files: ["src/lib/**/*.{ts,tsx,js,jsx}"],
    rules: restrictLayers(
      [
        "~/store",
        "~/store/**",
        "~/hooks/**",
        "~/components/**",
        "~/pages/**",
        "../store",
        "../store/**",
        "../hooks/**",
        "../components/**",
        "../pages/**",
        "../../store",
        "../../store/**",
        "../../hooks/**",
        "../../components/**",
        "../../pages/**",
      ],
      "src/lib is Layer 2 and must not depend on store, hooks, components, or pages.",
    ),
  },
  {
    files: ["src/store/**/*.{ts,tsx,js,jsx}"],
    rules: restrictLayers(
      [
        "~/hooks/**",
        "~/components/**",
        "~/pages/**",
        "../hooks/**",
        "../components/**",
        "../pages/**",
      ],
      "src/store is Layer 3 and must not depend on hooks, components, or pages.",
    ),
  },
  {
    files: ["src/hooks/**/*.{ts,tsx,js,jsx}"],
    rules: restrictLayers(
      ["~/components/**", "~/pages/**", "../components/**", "../pages/**"],
      "src/hooks is Layer 4 and must not depend on components or pages.",
    ),
  },
  {
    files: ["src/components/**/*.{ts,tsx,js,jsx}"],
    rules: restrictLayers(
      ["~/pages/**", "../pages/**", "../../pages/**"],
      "src/components is Layer 5 and must not depend on pages.",
    ),
  },
  {
    files: ["src/components/ui/**/*.{ts,tsx,js,jsx}"],
    rules: restrictLayers(
      [
        "~/lib/auth/**",
        "~/lib/graph/**",
        "~/lib/intune/**",
        "~/lib/msal",
        "~/lib/msal/**",
        "../../lib/**",
      ],
      "src/components/ui must stay decoupled from auth/Graph/Intune/MSAL adapters; use hooks or domain components.",
    ),
  },
  // Environment SSOT (see docs/architecture/adr/ADR-0002-config-and-cloud-ssot.md)
  {
    files: ["src/**/*.{ts,tsx,js,jsx}"],
    ignores: ["src/env.js", "src/lib/msal/msalConfig.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'MemberExpression[object.object.name="process"][object.property.name="env"][property.name=/^NEXT_PUBLIC_/]',
          message:
            "Declare NEXT_PUBLIC_* variables in src/env.js and centralize client MSAL env reads in src/lib/msal/msalConfig.ts.",
        },
      ],
    },
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
  },
);
