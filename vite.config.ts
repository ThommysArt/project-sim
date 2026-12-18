import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [
      react(),
      {
        name: "aspen-localized-jsx",
        config() {
          return { esbuild: { jsxImportSource: "@aspen/view" } };
        },
      },
    ],
    optimizeDeps: {
      exclude: [
        "@aspen/view",
        "@aspen/view/jsx-runtime",
        "@aspen/view/jsx-dev-runtime",
      ],
      include: [
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@huggingface/tokenizers",
        "onnxruntime-web/wasm",
        "three",
        "three/examples/jsm/geometries/RoundedBoxGeometry.js",
        "papaparse",
        "@e965/xlsx",
        "jsonc-parser",
        "pdfjs-dist",
        "comlink",
      ],
    },
    worker: { format: "es" },
    resolve: {
      alias: {
        "@aspen/view": path.resolve("apps/web/src/view"),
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
    },
    build: { outDir: "dist", chunkSizeWarningLimit: 1700 },
  };
});
