import js from "@eslint/js";
import ts from "typescript-eslint";
import { defineConfig } from "eslint/config";

const boundaries = (workspace, allowed) => ({
  files: [workspace + "/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: "^@lift-tracker/" + (allowed.length ? "(?!(?:" + allowed.join("|") + ")$)" : ""),
            message: "Use allowed public package exports.",
          },
          {
            regex: "^(?:\\.{1,2}/)+(?:apps|packages|api|web|contracts|domain)/",
            message: "Do not reach into another workspace.",
          },
        ],
      },
    ],
  },
});
export default defineConfig(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      ".scratch/**",
      "test-results/**",
      "playwright-report/**",
      "coverage/**",
    ],
  },
  js.configs.recommended,
  ts.configs.recommended,
  boundaries("apps/*", ["contracts", "domain"]),
  boundaries("packages/contracts", ["domain"]),
  boundaries("packages/domain", []),
);
