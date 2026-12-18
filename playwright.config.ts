import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4317";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL },
  webServer: {
    command: "pnpm build && pnpm start",
    url: baseURL + "/api/v1/health",
    env: {
      PORT: "4317",
      WEIGHT_UNIT: "kg",
      DATABASE_PATH: ".data/test-" + randomUUID() + ".sqlite",
      LOG_LEVEL: "silent",
    },
    reuseExistingServer: false,
    timeout: 120000,
  },
});
