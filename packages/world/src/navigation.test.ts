import { Scene } from "three";
import { vi } from "vitest";
import { buildOffice } from "./interior";
import { zones, zoneIds, zoneAt } from "./office";
import { describe, expect, it } from "vitest";
import { Navigation, type NavData } from "./navigation";
function smallGrid() {
  // 20x10 open field with a sealed 8x6 block in the middle.
  const cols = 20,
    rows = 10;
  return {
    width: cols * 10,
    height: rows * 10,
    cell: 10,
    cols,
    rows,
    grid: "1".repeat(cols * rows),
  } satisfies NavData;
}

describe("Navigation sealing", () => {
  it("blocks movement and pathing into sealed rectangles", () => {
    const nav = new Navigation(smallGrid());
    nav.setSealed([{ x: 60, y: 20, w: 80, h: 60 }]);
    expect(nav.open(70, 30)).toBe(false);
    expect(nav.open(10, 10)).toBe(true);
    // A path to a point inside the sealed block ends at the boundary instead.
    const path = nav.path({ x: 10, y: 50 }, { x: 100, y: 50 });
    expect(path.length).toBeGreaterThan(0);
    const end = path[path.length - 1];
    expect(nav.open(end.x, end.y)).toBe(true);
    // Direct movement cannot cross into the sealed area.
    const moved = nav.move({ x: 50, y: 50 }, 30, 0);
    expect(moved.x).toBeLessThan(60);
    // Clearing the seal reopens the space.
    nav.setSealed([]);
    expect(nav.open(70, 30)).toBe(true);
  });
});
it("routes from project control through the furnished office to each department", () => {
  // The collision grid is authored alongside the models. Stub only the label textures.
  const noop = () => {};
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({
        fillText: noop,
        fillRect: noop,
        createRadialGradient: () => ({ addColorStop: noop }),
      }),
    }),
  });
  try {
    const { nav } = buildOffice(new Scene());
    const start = { x: 18, y: 10.4 };
    expect(nav.open(start.x, start.y)).toBe(true);
    for (const id of zoneIds) {
      const [, x, z, w] = zones[id];
      const route = nav.path(start, { x: x + w / 2, y: z + 5.43 });
      expect(route.length, id).toBeGreaterThan(0);
      const end = route.at(-1)!;
      expect(zoneAt(end.x, end.y)).toBe(id);
      expect(route.every((p) => nav.open(p.x, p.y))).toBe(true);
    }
    // A long frame cannot take the manager straight through the reception desk.
    expect(nav.move({ x: 16.5, y: 12 }, 0, 6).y).toBeLessThan(15);
  } finally {
    vi.unstubAllGlobals();
  }
});
