import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@aspen/core": path.resolve("packages/core/src/index.ts"),
        "@aspen/world": path.resolve("packages/world/src/index.ts"),
      },
    },
    define: {
      "import.meta.env.VITE_CONVEX_URL": JSON.stringify(
        env.VITE_CONVEX_URL || env.CONVEX_URL || "",
      ),
    },
    server: {
      host: "127.0.0.1",
      port: 5173,
      proxy: {
        "/local-api": {
          target: "http://127.0.0.1:8765",
          rewrite: (p) => p.replace(/^\/local-api/, ""),
        },
      },
    },
    build: { outDir: "dist", chunkSizeWarningLimit: 1700 },
  };
});
