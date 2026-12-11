import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Client-only values (localStorage, location, time) are read after mount on purpose to avoid hydration mismatches.
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      // Full reloads are intentional after sign-in/out and for server redirect routes (/api/*).
      "@next/next/no-location-assign-relative-destination": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".open-next/**",
    "cf-worker.ts",
  ]),
]);

export default eslintConfig;
