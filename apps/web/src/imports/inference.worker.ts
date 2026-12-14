import { expose } from "comlink";
import { prepare, activities, classifyEvent } from "./gliner";
import { readImage } from "./ocr";
const api = {
  async warmup() {
    await prepare();
  },
  activities,
  classifyEvent,
  async ocr(bitmap: ImageBitmap) {
    try {
      return await readImage(bitmap);
    } finally {
      bitmap.close();
    }
  },
};
export type Inference = typeof api;
expose(api);
