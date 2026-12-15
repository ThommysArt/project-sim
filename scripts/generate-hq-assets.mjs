// Generates the Aster Works headquarters floor plan: navigation grid and
// vector interior art from public/assets/hq-layout.json. Run with:
//   node scripts/generate-hq-assets.mjs
import { readFileSync, writeFileSync } from "node:fs";

const layout = JSON.parse(
  readFileSync("public/assets/hq-layout.json", "utf8"),
);
const { width, height, cell } = layout;
const corridors = layout.corridors;
const departments = layout.departments;

// A doorway bridges the wall gap between a department floor and the corridor
// beside it. For each side of each department, find a parallel corridor whose
// edge sits 20-95 units outside the wall and overlaps it by at least 280 units,
// then place one door at the middle of the overlap.
function doorways() {
  const doors = [];
  for (const dept of departments) {
    const [bx, by, bw, bh] = dept.box;
    const sides = [
      {
        // North: horizontal corridor above the room.
        horizontal: true,
        edge: by,
        gap: (c) => by - (c.y + c.h),
        overlap: (c) => [
          Math.max(bx, c.x),
          Math.min(bx + bw, c.x + c.w),
        ],
        rect: (cx, cy) => ({ x: cx - 75, y: by - 95, w: 150, h: 185 }),
      },
      {
        // South: horizontal corridor below the room.
        horizontal: true,
        edge: by + bh,
        gap: (c) => c.y - (by + bh),
        overlap: (c) => [
          Math.max(bx, c.x),
          Math.min(bx + bw, c.x + c.w),
        ],
        rect: (cx, cy) => ({ x: cx - 75, y: by + bh - 90, w: 150, h: 185 }),
      },
      {
        // West: vertical corridor left of the room.
        horizontal: false,
        edge: bx,
        gap: (c) => bx - (c.x + c.w),
        overlap: (c) => [
          Math.max(by, c.y),
          Math.min(by + bh, c.y + c.h),
        ],
        rect: (cx, cy) => ({ x: bx - 90, y: cy - 75, w: 185, h: 150 }),
      },
      {
        // East: vertical corridor right of the room.
        horizontal: false,
        edge: bx + bw,
        gap: (c) => c.x - (bx + bw),
        overlap: (c) => [
          Math.max(by, c.y),
          Math.min(by + bh, c.y + c.h),
        ],
        rect: (cx, cy) => ({ x: bx + bw - 95, y: cy - 75, w: 185, h: 150 }),
      },
    ];
    for (const side of sides) {
      for (const c of corridors) {
        const isHorizontal = c.w > c.h * 2;
        if (isHorizontal !== side.horizontal) continue;
        const gap = side.gap(c);
        if (gap < 20 || gap > 95) continue;
        const [o0, o1] = side.overlap(c);
        if (o1 - o0 < 280) continue;
        const center = (o0 + o1) / 2;
        const clamped = side.horizontal
          ? Math.min(Math.max(center, bx + 140), bx + bw - 140)
          : Math.min(Math.max(center, by + 140), by + bh - 140);
        doors.push({
          dept: dept.name,
          ...side.rect(clamped, clamped),
        });
      }
    }
  }
  return doors;
}

const doors = doorways();

// Walkable space: corridors, department floors (inset from the walls) and the
// doorway bridges described above.
const interiors = departments.map((d) => {
  const [x, y, w, h] = d.box;
  return { x: x + 15, y: y + 15, w: w - 30, h: h - 30 };
});
const walkable = [...corridors, ...interiors, ...doors];

const cols = width / cell,
  rows = height / cell;
let grid = "";
for (let y = 0; y < rows; y++)
  for (let x = 0; x < cols; x++) {
    const px = ((x + 0.5) * cell) / 1,
      py = ((y + 0.5) * cell) / 1;
    grid += walkable.some(
      (r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h,
    )
      ? "1"
      : "0";
  }
writeFileSync(
  "public/assets/navigation.json",
  JSON.stringify({ width, height, cell, cols, rows, grid }),
);

// --- Vector floor plan -----------------------------------------------------
// The SVG uses the source pixel space the artwork was authored in (world / 3).
const S = 3;
const sx = (v) => v / S;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const parts = [];
parts.push(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width / S}" height="${height / S}" viewBox="0 0 ${width / S} ${height / S}">`,
);
parts.push(`<rect width="100%" height="100%" fill="#05070d"/>`);

// Corridor network: pale deck with a dashed guide line.
for (const c of corridors) {
  const x = sx(c.x),
    y = sx(c.y),
    w = sx(c.w),
    h = sx(c.h);
  const horizontal = c.w > c.h * 2;
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#182442"/>`,
  );
  parts.push(
    horizontal
      ? `<line x1="${x + 8}" y1="${y + h / 2}" x2="${x + w - 8}" y2="${y + h / 2}" stroke="#26395e" stroke-width="3" stroke-dasharray="14 12"/>`
      : `<line x1="${x + w / 2}" y1="${y + 8}" x2="${x + w / 2}" y2="${y + h - 8}" stroke="#26395e" stroke-width="3" stroke-dasharray="14 12"/>`,
  );
}

// Department floors with thick navy walls.
for (const d of departments) {
  const [bx, by, bw, bh] = d.box;
  const x = sx(bx + 9),
    y = sx(by + 9),
    w = sx(bw - 18),
    h = sx(bh - 18);
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${d.floor}" stroke="#0a0f1e" stroke-width="13"/>`,
    `<rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" rx="7" fill="none" stroke="${d.accent}" stroke-width="2" stroke-opacity="0.35"/>`,
  );
}

// Door thresholds: corridor-colored bridges through the walls.
for (const door of doors) {
  const x = sx(door.x),
    y = sx(door.y),
    w = sx(door.w),
    h = sx(door.h);
  const horizontal = door.h > door.w;
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#182442"/>`,
    horizontal
      ? `<line x1="${x + 6}" y1="${y + h / 2}" x2="${x + w - 6}" y2="${y + h / 2}" stroke="#0a0f1e" stroke-width="4"/>`
      : `<line x1="${x + w / 2}" y1="${y + 6}" x2="${x + w / 2}" y2="${y + h - 6}" stroke="#0a0f1e" stroke-width="4"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#48608c" stroke-width="3"/>`,
  );
}

// Furniture glyphs, kept against the walls so walking lanes stay clear.
const ink = "#0a0f1e";
const desk = (x, y, w, h, accent) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#22304f" stroke="${ink}" stroke-width="3"/>` +
  `<rect x="${x + w * 0.14}" y="${y + h * 0.18}" width="${w * 0.72}" height="${h * 0.3}" rx="2" fill="#0e2a3a" stroke="${accent}" stroke-width="2"/>`;
const chair = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="7" fill="#2a3a5f" stroke="${ink}" stroke-width="3"/>`;
const tank = (x, y, w, h, accent) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#16233c" stroke="${ink}" stroke-width="3"/>` +
  `<rect x="${x + 4}" y="${y + h * 0.55}" width="${w - 8}" height="${h * 0.4}" rx="${w / 3}" fill="${accent}" fill-opacity="0.35"/>`;

function furniture(d) {
  const [bx, , bw, bh] = d.box;
  const x = sx(bx),
    y = sx(d.box[1]),
    w = sx(bw),
    h = sx(bh);
    const m = 26; // margin inside the walls
  const fx = x + m,
    fy = y + m,
    fw = w - m * 2,
    fh = h - m * 2;
  const a = d.accent;
  const out = [];
  switch (d.furniture) {
    case "desks": {
      // Open Space: four rows of shared desks plus Kanban boards.
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 5; c++)
          out.push(desk(fx + c * (fw / 5) + 8, fy + r * (fh / 4) + 10, fw / 5 - 22, fh / 4 - 30, a));
      for (let b = 0; b < 3; b++)
        out.push(
          `<rect x="${fx + fw - 74}" y="${fy + 20 + b * 74}" width="56" height="52" rx="5" fill="#101a33" stroke="${a}" stroke-width="3"/>` +
            `<line x1="${fx + fw - 62}" y1="${fy + 34 + b * 74}" x2="${fx + fw - 30}" y2="${fy + 34 + b * 74}" stroke="#5f8dff" stroke-width="4"/>` +
            `<line x1="${fx + fw - 62}" y1="${fy + 48 + b * 74}" x2="${fx + fw - 40}" y2="${fy + 48 + b * 74}" stroke="#9adcff" stroke-width="4"/>`,
        );
      break;
    }
    case "screens": {
      // Control Center: wall of monitoring screens up top, consoles below.
      for (let i = 0; i < 6; i++)
        out.push(
          `<rect x="${fx + i * (fw / 6) + 10}" y="${fy + 12}" width="${fw / 6 - 26}" height="52" rx="4" fill="#0a1626" stroke="${ink}" stroke-width="3"/>` +
            `<polyline points="${fx + i * (fw / 6) + 18},${fy + 48} ${fx + i * (fw / 6) + 34},${fy + 32} ${fx + i * (fw / 6) + 50},${fy + 44}" fill="none" stroke="#35c4ff" stroke-width="3"/>`,
        );
      for (let i = 0; i < 4; i++)
        out.push(desk(fx + i * (fw / 4) + 14, fy + fh - 96, fw / 4 - 34, 60, a));
      out.push(
        `<rect x="${fx + fw / 2 - 90}" y="${fy + fh / 2 - 26}" width="180" height="52" rx="8" fill="#16233c" stroke="${ink}" stroke-width="3"/>` +
          `<circle cx="${fx + fw / 2}" cy="${fy + fh / 2}" r="14" fill="none" stroke="#ff5566" stroke-width="4"/>`,
      );
      break;
    }
    case "conference": {
      // Client room: presentation screen, big table and seats.
      out.push(
        `<rect x="${fx + fw / 2 - 130}" y="${fy + 14}" width="260" height="46" rx="6" fill="#0a1626" stroke="${ink}" stroke-width="3"/>` +
          `<rect x="${fx + fw / 2 - 118}" y="${fy + 22}" width="236" height="30" rx="3" fill="#241a3d"/>` +
          `<text x="${fx + fw / 2}" y="${fy + 43}" text-anchor="middle" font-family="sans-serif" font-size="15" fill="${a}">PRESENT</text>`,
      );
      out.push(
        `<rect x="${fx + fw / 2 - 190}" y="${fy + fh / 2 - 34}" width="380" height="68" rx="10" fill="#2a2350" stroke="${ink}" stroke-width="3"/>`,
      );
      for (let i = 0; i < 6; i++) {
        const cx = fx + fw / 2 - 150 + i * 60;
        out.push(chair(cx, fy + fh / 2 - 52));
        out.push(chair(cx, fy + fh / 2 + 52));
      }
      break;
    }
    case "boardroom": {
      // Executive suite: board table, chairs and a sideboard.
      out.push(
        `<rect x="${fx + fw / 2 - 170}" y="${fy + fh / 2 - 40}" width="340" height="80" rx="12" fill="#2b2416" stroke="${ink}" stroke-width="3"/>` +
          `<line x1="${fx + fw / 2 - 170}" y1="${fy + fh / 2}" x2="${fx + fw / 2 + 170}" y2="${fy + fh / 2}" stroke="${a}" stroke-width="3" stroke-dasharray="10 8"/>`,
      );
      for (let i = 0; i < 5; i++) {
        out.push(chair(fx + fw / 2 - 140 + i * 70, fy + fh / 2 - 62));
        out.push(chair(fx + fw / 2 - 140 + i * 70, fy + fh / 2 + 62));
      }
      out.push(
        `<rect x="${fx + 16}" y="${fy + 16}" width="120" height="40" rx="6" fill="#1c1710" stroke="${ink}" stroke-width="3"/>` +
          `<rect x="${fx + fw - 136}" y="${fy + fh - 56}" width="120" height="40" rx="6" fill="#1c1710" stroke="${ink}" stroke-width="3"/>`,
      );
      break;
    }
    case "terminals": {
      // Finance: terminal rows, ledger cabinets and a vault.
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 4; c++)
          out.push(desk(fx + c * (fw / 4) + 12, fy + 30 + r * (fh / 3), fw / 4 - 30, fh / 3 - 44, a));
      for (let i = 0; i < 3; i++)
        out.push(
          `<rect x="${fx + fw - 92}" y="${fy + i * 92}" width="64" height="70" rx="6" fill="#1d2418" stroke="${ink}" stroke-width="3"/>` +
            `<circle cx="${fx + fw - 60}" cy="${fy + i * 92 + 35}" r="10" fill="none" stroke="${a}" stroke-width="3"/>`,
        );
      break;
    }
    case "hr": {
      // HR: paired interview desks and a waiting bench.
      out.push(desk(fx + fw / 2 - 150, fy + fh / 2 - 60, 130, 54, a));
      out.push(desk(fx + fw / 2 + 20, fy + fh / 2 - 60, 130, 54, a));
      for (let i = 0; i < 4; i++) {
        out.push(chair(fx + fw / 2 - 110 + i * 74, fy + fh / 2 + 30));
      }
      out.push(
        `<rect x="${fx + 16}" y="${fy + 16}" width="150" height="34" rx="8" fill="#142a24" stroke="${ink}" stroke-width="3"/>` +
          `<rect x="${fx + fw - 166}" y="${fy + fh - 50}" width="150" height="34" rx="8" fill="#142a24" stroke="${ink}" stroke-width="3"/>`,
      );
      break;
    }
    case "break": {
      // Break room: sofas, coffee machine and a snack counter.
      out.push(
        `<rect x="${fx + 16}" y="${fy + fh - 92}" width="${fw * 0.4}" height="56" rx="10" fill="#3a2418" stroke="${ink}" stroke-width="3"/>` +
          `<rect x="${fx + 16}" y="${fy + fh - 92}" width="${fw * 0.4}" height="20" rx="8" fill="#ff9a5c" fill-opacity="0.4"/>`,
      );
      out.push(
        `<rect x="${fx + fw - 16 - fw * 0.4}" y="${fy + 16}" width="${fw * 0.4}" height="56" rx="10" fill="#3a2418" stroke="${ink}" stroke-width="3"/>`,
      );
      out.push(
        `<rect x="${fx + fw / 2 - 40}" y="${fy + fh - 120}" width="80" height="60" rx="8" fill="#241a12" stroke="${ink}" stroke-width="3"/>` +
          `<rect x="${fx + fw / 2 - 22}" y="${fy + fh - 108}" width="44" height="20" rx="4" fill="#ff9a5c"/>` +
          `<line x1="${fx + fw / 2}" y1="${fy + fh - 100}" x2="${fx + fw / 2}" y2="${fy + fh - 84}" stroke="${ink}" stroke-width="4"/>`,
      );
      for (let i = 0; i < 3; i++) out.push(chair(fx + fw / 2 - 80 + i * 80, fy + fh / 2 + 40));
      break;
    }
    case "lab": {
      // Innovation lab: benches, prototype tanks and a robot arm.
      for (let i = 0; i < 3; i++)
        out.push(desk(fx + 14 + i * (fw / 3.4), fy + fh - 96, fw / 3.4 - 30, 62, a));
      for (let i = 0; i < 3; i++) out.push(tank(fx + 30 + i * 96, fy + 26, 56, 110, a));
      out.push(
        `<g stroke="${a}" stroke-width="6" fill="none" stroke-linecap="round">` +
          `<path d="M${fx + fw - 120} ${fy + fh - 60} L${fx + fw - 60} ${fy + fh - 140} L${fx + fw - 20} ${fy + fh - 110}"/>` +
          `<circle cx="${fx + fw - 20}" cy="${fy + fh - 110}" r="12" fill="${a}" stroke="${ink}" stroke-width="3"/>` +
          `</g>`,
      );
      break;
    }
  }
  return out.join("");
}

for (const d of departments) parts.push(furniture(d));

// Department signage: short codes lettered on each floor.
for (const d of departments) {
  const [bx, by, bw, bh] = d.box;
  parts.push(
    `<text x="${sx(bx + bw / 2)}" y="${sx(by + 44)}" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="30" letter-spacing="6" fill="${d.accent}" fill-opacity="0.85">${esc(d.short)}</text>`,
  );
}
parts.push(`</svg>`);
writeFileSync("public/assets/hq-floor.svg", parts.join("\n"));

console.log(
  `navigation.json + hq-floor.svg generated: ${departments.length} departments, ${doors.length} doorways, ${walkable.length} walkable rects`,
);
