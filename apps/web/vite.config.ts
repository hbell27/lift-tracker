import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig(() => {
  const envFile = resolve(root, ".env");
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const port = process.env.PORT ?? "3000";
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
    throw new Error("Invalid PORT");
  const hosts = ["127.0.0.1:5173", "localhost:5173"];
  return {
    plugins: [
      react(),
      tailwind(),
      {
        name: "local-only",
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const { host, origin } = req.headers;
            if (
              !host ||
              !hosts.includes(host) ||
              (origin !== undefined && !hosts.some((h) => origin === "http://" + h))
            ) {
              res.writeHead(403).end();
              return;
            }
            next();
          });
        },
      },
    ],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      cors: false,
      proxy: { "^/api(/|$)": { target: "http://127.0.0.1:" + port, changeOrigin: true } },
    },
  };
});
