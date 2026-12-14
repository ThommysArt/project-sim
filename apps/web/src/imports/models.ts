import * as ort from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: new URL(wasm, location.href).href };
export { ort };
export const revision = "5e2e3f51adfb0eeb7c1f83464400b4d498d41659";
const base =
  "https://huggingface.co/nicolasembleton/gliner2.5-small-v1-onnx/resolve/" +
  revision +
  "/";
const ocr =
  "https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv6/";
const assets = {
  model: [
    base + "onnx/model.onnx",
    "12dda5cf4b0e9ed3af17596cef1cdbd22185a32fcc230af4f476353b5e4ade1f",
  ],
  tokenizer: [
    base + "tokenizer.json",
    "cbc8ae6037812709c9c26f2a160f8dc48b0440bcb79c8141804259ae2d6adac3",
  ],
  config: [
    base + "tokenizer_config.json",
    "fd4a31dc2f1f17e31638c5f0e783b81cdb2fbe6bddd116a8d9e5d50d78148cf1",
  ],
  det: [
    ocr + "det/PP-OCRv6_det_tiny.onnx",
    "f42c0fbd294d95eac1a550e131b277dac97462c8025fa4b6c3cec1b7894bd3d5",
  ],
  rec: [
    ocr + "rec/PP-OCRv6_rec_tiny.onnx",
    "e16e242de5937ad92609223f19bc2aff3727ee40b095f996907c24749bad251b",
  ],
};
export async function asset(key: keyof typeof assets) {
  const [url, sha] = assets[key];
  const cache = await self.caches?.open("aspen-onnx-v1").catch(() => undefined);
  const hit = await cache?.match(url);
  const response =
    hit ??
    (await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }));
  if (!response.ok)
    throw Error(
      "Could not download " +
        key +
        " model data. Check your connection and retry.",
    );
  const bytes = await response.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  if (
    Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("") !== sha
  ) {
    await cache?.delete(url);
    throw Error(
      "Model verification failed for " + key + ". Retry the download.",
    );
  }
  if (!hit && cache) await cache.put(url, new Response(bytes)).catch(() => {});
  return new Uint8Array(bytes);
}
export function session(bytes: Uint8Array) {
  return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
}
