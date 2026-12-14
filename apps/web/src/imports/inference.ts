import { wrap, transfer, type Remote } from "comlink";
import type { Inference } from "./inference.worker";
let client: Remote<Inference> | undefined;
export function inference() {
  return (client ??= wrap<Inference>(
    new Worker(new URL("./inference.worker.ts", import.meta.url), {
      type: "module",
    }),
  ));
}
export async function scan(source: File | HTMLCanvasElement) {
  const bitmap = await createImageBitmap(source);
  return inference().ocr(transfer(bitmap, [bitmap]));
}
