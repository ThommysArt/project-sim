// Original collision geometry and sounds, no sampled recordings.
import { readFileSync, writeFileSync } from "node:fs";
const layout = JSON.parse(
  readFileSync("public/assets/aster-layout.json", "utf8"),
);
const width = 4608,
  height = 3072,
  cell = 12,
  cols = width / cell,
  rows = height / cell;
let grid = "";
for (let y = 0; y < rows; y++)
  for (let x = 0; x < cols; x++) {
    const px = ((x + 0.5) * cell) / 3,
      py = ((y + 0.5) * cell) / 3;
    grid += layout.walkableRectangles.some(
      ([a, b, w, h]) => px >= a && px <= a + w && py >= b && py <= b + h,
    )
      ? "1"
      : "0";
  }
writeFileSync(
  "public/assets/navigation.json",
  JSON.stringify({ width, height, cell, cols, rows, grid }),
);
const rate = 22050;
function wav(name, seconds, sample) {
  const n = Math.round(seconds * rate),
    b = Buffer.alloc(44 + n * 2);
  b.write("RIFF");
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++)
    b.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, sample(i / rate))) * 32767),
      44 + i * 2,
    );
  writeFileSync(`public/assets/audio/${name}.wav`, b);
}
const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
wav("select", 0.16, (t) => 0.3 * sine(660, t) * Math.exp(-35 * t));
wav("complete", 0.8, (t) =>
  [523.25, 659.25, 783.99].reduce((v, f, i) => {
    const d = t - i * 0.13;
    return v + (d >= 0 ? 0.18 * sine(f, d) * Math.exp(-8 * d) : 0);
  }, 0),
);
for (let i = 1; i <= 3; i++)
  wav(
    `step${i}`,
    0.12,
    (t) =>
      0.4 *
      (sine(110 + i * 17, t) + 0.3 * sine(340 + i * 23, t)) *
      Math.exp(-55 * t),
  );
// Integer cycles keep the eight-second ambient loop continuous.
wav(
  "workshop",
  8,
  (t) =>
    0.09 * sine(55, t) +
    0.025 * sine(110, t) +
    0.015 * sine(165, t) * (1 + 0.3 * sine(0.5, t)),
);
