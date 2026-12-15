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
// Among Us-style plan: light tiled floors, thick dark walls that fill every
// corridor gap, doorway parcels with jambs, and centred room labels. The SVG
// viewBox stays at world/3 but the raster size is doubled so the Phaser
// texture stays crisp when scaled up.
const S = 3;
const sx = (v) => v / S;
const sy = sx;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const WALL = "#0d1122";
const CORRIDOR_FLOOR = "#ccd5e6";
const GRID = "#a7b2c9";
const DOOR_FLOOR = "#c2cbdf";

const parts = [];
parts.push(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${(width / S) * 2}" height="${(height / S) * 2}" viewBox="0 0 ${width / S} ${height / S}">`,
);
parts.push(`<rect width="100%" height="100%" fill="#070a12"/>`);

const isHorizontal = (r) => r.w > r.h * 2;

// Tile grid clipped to a rectangle, in world units converted to SVG space.
function gridLines(x, y, w, h, step, color, opacity) {
  const out = [];
  const x0 = Math.ceil(x / step) * step;
  for (let gx = x0; gx < x + w; gx += step)
    out.push(
      `<line x1="${sx(gx)}" y1="${sx(y)}" x2="${sx(gx)}" y2="${sx(y + h)}" stroke="${color}" stroke-width="1.4" opacity="${opacity}"/>`,
    );
  const y0 = Math.ceil(y / step) * step;
  for (let gy = y0; gy < y + h; gy += step)
    out.push(
      `<line x1="${sx(x)}" y1="${sy(gy)}" x2="${sx(x + w)}" y2="${sy(gy)}" stroke="${color}" stroke-width="1.4" opacity="${opacity}"/>`,
    );
  return out.join("");
}

// Corridor network: light deck with a subtle tile grid.
for (const c of corridors) {
  parts.push(
    `<rect x="${sx(c.x)}" y="${sy(c.y)}" width="${sx(c.w)}" height="${sy(c.h)}" fill="${CORRIDOR_FLOOR}"/>`,
    gridLines(c.x, c.y, c.w, c.h, 96, GRID, 0.5),
  );
}

// Department floors: pastel tint, tile grid and a thin accent border.
for (const d of departments) {
  const [bx, by, bw, bh] = d.box;
  parts.push(
    `<rect x="${sx(bx)}" y="${sy(by)}" width="${sx(bw)}" height="${sy(bh)}" fill="${d.floor}"/>`,
    gridLines(bx, by, bw, bh, 126, d.accent, 0.08),
    `<rect x="${sx(bx + 10)}" y="${sy(by + 10)}" width="${sx(bw - 20)}" height="${sy(bh - 20)}" fill="none" stroke="${d.accent}" stroke-width="2.5" opacity="0.4"/>`,
  );
}

// For every department side, find the corridor it faces (parallel corridor
// whose near edge sits 20-95 units outside the wall with any overlap). The
// wall band then fills the whole gap so no dark moat shows between floor and
// wall.
function sideCorridor(d, side) {
  const [bx, by, bw, bh] = d.box;
  const horizontal = side === "N" || side === "S";
  let best = null;
  for (const c of corridors) {
    if (isHorizontal(c) !== horizontal) continue;
    let gap, overlap, edge;
    if (side === "N") {
      gap = by - (c.y + c.h);
      edge = c.y + c.h;
      overlap = Math.min(bx + bw, c.x + c.w) - Math.max(bx, c.x);
    } else if (side === "S") {
      gap = c.y - (by + bh);
      edge = c.y;
      overlap = Math.min(bx + bw, c.x + c.w) - Math.max(bx, c.x);
    } else if (side === "W") {
      gap = bx - (c.x + c.w);
      edge = c.x + c.w;
      overlap = Math.min(by + bh, c.y + c.h) - Math.max(by, c.y);
    } else {
      gap = c.x - (bx + bw);
      edge = c.x;
      overlap = Math.min(by + bh, c.y + c.h) - Math.max(by, c.y);
    }
    if (gap < 20 || gap > 95 || overlap <= 0) continue;
    if (!best || gap < best.gap) best = { gap, edge, overlap };
  }
  return best;
}

// Wall bands per department side, split around every doorway so each opening
// reads as a proper entry parcel instead of a road spilling into the room.
const SIDES = ["N", "S", "W", "E"];
const sideDoors = new Map(); // "Dept|side" -> door rects
for (const door of doors) {
  const d = departments.find((dep) => dep.name === door.dept);
  const [bx, by, bw, bh] = d.box;
  const cx = door.x + door.w / 2,
    cy = door.y + door.h / 2;
  const side =
    Math.abs(cx - (bx + bw / 2)) > Math.abs(cy - (by + bh / 2))
      ? cx > bx + bw / 2
        ? "E"
        : "W"
      : cy > by + bh / 2
        ? "S"
        : "N";
  const key = `${d.name}|${side}`;
  if (!sideDoors.has(key)) sideDoors.set(key, []);
  sideDoors.get(key).push(door);
}

for (const d of departments) {
  const [bx, by, bw, bh] = d.box;
  const info = {};
  for (const side of SIDES) info[side] = sideCorridor(d, side);
  const gapOf = (s) => info[s]?.gap ?? 30;
  // Corner coverage: each band reaches past the corner far enough to meet the
  // perpendicular band's outer edge.
  const extX = Math.max(gapOf("W"), gapOf("E")) + 10;
  const extY = Math.max(gapOf("N"), gapOf("S")) + 10;
  const bands = {
    // [axisStart, axisEnd, bandStart, bandEnd] in world units; N/S bands run
    // along x, W/E bands along y.
    N: [bx - extX, bx + bw + extX, info.N ? info.N.edge : by - 15, by + 15],
    S: [bx - extX, bx + bw + extX, by + bh - 15, info.S ? info.S.edge : by + bh + 15],
    W: [by - extY, by + bh + extY, info.W ? info.W.edge : bx - 15, bx + 15],
    E: [by - extY, by + bh + extY, bx + bw - 15, info.E ? info.E.edge : bx + bw + 15],
  };
  for (const side of SIDES) {
    const [a0, a1, b0, b1] = bands[side];
    const alongX = side === "N" || side === "S";
    // Gap intervals along the wall axis, inset so jamb posts remain.
    const gaps = (sideDoors.get(`${d.name}|${side}`) ?? [])
      .map((door) =>
        alongX
          ? [door.x + 15, door.x + door.w - 15]
          : [door.y + 15, door.y + door.h - 15],
      )
      .sort((p, q) => p[0] - q[0]);
    let cursor = a0;
    const segs = [];
    for (const [g0, g1] of gaps) {
      if (g0 > cursor) segs.push([cursor, Math.min(g0, a1)]);
      cursor = Math.max(cursor, g1);
    }
    if (cursor < a1) segs.push([cursor, a1]);
    for (const [s0, s1] of segs) {
      if (s1 - s0 < 4) continue;
      const rect = alongX
        ? { x: s0, y: b0, w: s1 - s0, h: b1 - b0 }
        : { x: b0, y: s0, w: b1 - b0, h: s1 - s0 };
      parts.push(
        `<rect x="${sx(rect.x)}" y="${sy(rect.y)}" width="${sx(rect.w)}" height="${sy(rect.h)}" fill="${WALL}"/>`,
      );
    }
  }
}

// Doorway parcels: corridor-coloured entry mats with dark jambs, so every
// wall opening reads as a threshold instead of a gap in the floor plan.
for (const door of doors) {
  const horizontal = door.h > door.w;
  parts.push(
    `<rect x="${sx(door.x)}" y="${sy(door.y)}" width="${sx(door.w)}" height="${sy(door.h)}" fill="${DOOR_FLOOR}"/>`,
    `<rect x="${sx(door.x + 8)}" y="${sy(door.y + 8)}" width="${sx(door.w - 16)}" height="${sy(door.h - 16)}" fill="none" stroke="#8fa0c0" stroke-width="2"/>`,
  );
  if (horizontal) {
    for (const gx of [door.x + 15, door.x + door.w - 15])
      parts.push(
        `<line x1="${sx(gx)}" y1="${sy(door.y + 8)}" x2="${sx(gx)}" y2="${sy(door.y + door.h - 8)}" stroke="${WALL}" stroke-width="6"/>`,
      );
  } else {
    for (const gy of [door.y + 15, door.y + door.h - 15])
      parts.push(
        `<line x1="${sx(door.x + 8)}" y1="${sy(gy)}" x2="${sx(door.x + door.w - 8)}" y2="${sy(gy)}" stroke="${WALL}" stroke-width="6"/>`,
      );
  }
}

// Facility boundary walls around the outer edge of the playable space.
{
  let L = Infinity,
    T = Infinity,
    R = -Infinity,
    B = -Infinity;
  for (const r of [...corridors, ...departments.map((d) => ({ x: d.box[0], y: d.box[1], w: d.box[2], h: d.box[3] }))]) {
    L = Math.min(L, r.x);
    T = Math.min(T, r.y);
    R = Math.max(R, r.x + r.w);
    B = Math.max(B, r.y + r.h);
  }
  const t = 42;
  for (const rect of [
    { x: L - t, y: T - t, w: R - L + t * 2, h: t },
    { x: L - t, y: B, w: R - L + t * 2, h: t },
    { x: L - t, y: T, w: t, h: B - T },
    { x: R, y: T, w: t, h: B - T },
  ])
    parts.push(
      `<rect x="${sx(rect.x)}" y="${sy(rect.y)}" width="${sx(rect.w)}" height="${sy(rect.h)}" fill="${WALL}"/>`,
    );
}

// Department labels: full name centred in each room, sized to fit, with an
// accent rule underneath. Vertical placement avoids the furniture rows.
const LABEL_Y = {
  screens: 0.5,
  desks: 0.5,
  conference: 0.85,
  boardroom: 0.25,
  terminals: 0.7,
  hr: 0.15,
  break: 0.5,
  lab: 0.5,
};
for (const d of departments) {
  const [bx, by, bw, bh] = d.box;
  const svgW = bw / S;
  const size = Math.min(30, (svgW * 0.84) / (d.name.length * 0.56));
  const cx = sx(bx + bw / 2),
    cy = sy(by + bh * (LABEL_Y[d.furniture] ?? 0.4));
  parts.push(
    `<text x="${cx}" y="${cy}" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="${size.toFixed(1)}" letter-spacing="1.5" fill="#f7f9ff" stroke="${WALL}" stroke-width="3.5" paint-order="stroke">${esc(d.name)}</text>`,
  );
  const barW = Math.min(svgW * 0.42, d.name.length * size * 0.4);
  parts.push(
    `<rect x="${cx - barW / 2}" y="${cy + 12}" width="${barW}" height="5" rx="2.5" fill="${d.accent}" opacity="0.85"/>`,
  );
}
parts.push(`</svg>`);
writeFileSync("public/assets/hq-floor.svg", parts.join("\n"));

console.log(
  `navigation.json + hq-floor.svg generated: ${departments.length} departments, ${doors.length} doorways, ${walkable.length} walkable rects`,
);
