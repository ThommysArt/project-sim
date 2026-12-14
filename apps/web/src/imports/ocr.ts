import { asset, ort, session } from "./models";
async function load() {
  const rec = await asset("rec");
  // This hash-pinned RapidOCR graph ends with the UTF-8 "character"
  // metadata value. CTC reserves zero for blank and the final class for space.
  const chars = [
    "",
    ...new TextDecoder().decode(rec.subarray(-27155)).split("\n"),
    " ",
  ];
  if (chars.length !== 6906) throw Error("Incompatible OCR dictionary.");
  return {
    chars,
    detect: await session(await asset("det")),
    recognize: await session(rec),
  };
}
let pending: ReturnType<typeof load> | undefined;
type Rect = { x: number; y: number; width: number; height: number };
export type Cell = Rect & { text: string; score: number };
function regions(data: Float32Array, width: number, height: number) {
  const boxes: Rect[] = [];
  const queue = new Int32Array(data.length);
  for (let start = 0; start < data.length; start++) {
    if (data[start] < 0.3) continue;
    let left = width,
      right = 0,
      top = height,
      bottom = 0,
      n = 1,
      sum = 0;
    queue[0] = start;
    sum = data[start];
    data[start] = 0;
    // Connected components on the detector probability map.
    for (let i = 0; i < n; i++) {
      const index = queue[i],
        x = index % width,
        y = Math.floor(index / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (const neighbor of [
        index - width,
        index + width,
        index - 1,
        index + 1,
      ]) {
        if (data[neighbor] >= 0.3 && Math.abs((neighbor % width) - x) <= 1) {
          sum += data[neighbor];
          data[neighbor] = 0;
          queue[n++] = neighbor;
        }
      }
    }
    const w = right - left + 1,
      h = bottom - top + 1;
    if (w < 3 || h < 3 || sum / n < 0.5) continue;
    const pad = (0.75 * w * h) / (w + h);
    boxes.push({
      x: left - pad,
      y: top - pad,
      width: w + 2 * pad,
      height: h + 2 * pad,
    });
  }
  return boxes.sort((a, b) => a.y - b.y);
}
async function run(
  model: ort.InferenceSession,
  image: ImageBitmap,
  box: Rect,
  width: number,
  height: number,
  detect: boolean,
) {
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.fillStyle = "white";
  context.fillRect(0, 0, width, height);
  context.drawImage(
    image,
    box.x,
    box.y,
    box.width,
    box.height,
    0,
    0,
    width,
    height,
  );
  const pixels = context.getImageData(0, 0, width, height).data;
  const size = width * height,
    input = new Float32Array(3 * size);
  for (let c = 0; c < 3; c++) {
    const mean = detect ? [0.485, 0.456, 0.406][c] : 0.5,
      std = detect ? [0.229, 0.224, 0.225][c] : 0.5;
    for (let i = 0; i < size; i++)
      input[c * size + i] = (pixels[4 * i + 2 - c] / 255 - mean) / std;
  }
  const outputs = await model.run({
    [model.inputNames[0]]: new ort.Tensor("float32", input, [
      1,
      3,
      height,
      width,
    ]),
  });
  return outputs[model.outputNames[0]].data as Float32Array;
}
export async function readImage(image: ImageBitmap) {
  const { chars, detect, recognize } = await (pending ??= load().catch(
    (error) => {
      pending = undefined;
      throw error;
    },
  ));
  const scale = Math.min(1, 1536 / Math.max(image.width, image.height));
  const size = (n: number) => Math.max(32, Math.round((n * scale) / 32) * 32);
  const width = size(image.width),
    height = size(image.height);
  const map = await run(
    detect,
    image,
    { x: 0, y: 0, width: image.width, height: image.height },
    width,
    height,
    true,
  );
  const cells: Cell[] = [];
  const boxes = regions(map, width, height);
  for (const box of boxes.slice(0, 1200)) {
    const crop = {
      x: (box.x * image.width) / width,
      y: (box.y * image.height) / height,
      width: (box.width * image.width) / width,
      height: (box.height * image.height) / height,
    };
    const scores = await run(
      recognize,
      image,
      crop,
      Math.min(3200, Math.max(32, Math.ceil((48 * crop.width) / crop.height))),
      48,
      false,
    );
    let text = "",
      sum = 0,
      previous = 0;
    for (let i = 0; i < scores.length; i += chars.length) {
      let best = 0;
      for (let j = 1; j < chars.length; j++)
        if (scores[i + j] > scores[i + best]) best = j;
      if (best && best !== previous) {
        text += chars[best];
        sum += scores[i + best];
      }
      previous = best;
    }
    if (text.trim() && sum / text.length >= 0.5)
      cells.push({ ...crop, text: text.trim(), score: sum / text.length });
  }
  return { cells, limited: boxes.length > 1200 };
}
