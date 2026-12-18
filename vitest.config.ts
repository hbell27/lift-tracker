import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: Object.fromEntries(
      ["contracts", "domain"].map((name) => [
        "@lift-tracker/" + name,
        fileURLToPath(new URL("./packages/" + name + "/src/index.ts", import.meta.url)),
      ]),
    ),
  },
  test: {
    include: ["{apps,packages}/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**"],
  },
});
