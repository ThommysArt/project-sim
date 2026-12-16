import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Navigation, type NavData } from "./navigation";
import { shipRooms } from "./rooms";

const data = JSON.parse(
  readFileSync(
    new URL("../../../public/assets/navigation.json", import.meta.url),
    "utf8",
  ),
) as NavData;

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

  it("seals a real department so its interior is unreachable", () => {
    const nav = new Navigation(data);
    const commons = shipRooms.find((r) => r.name === "Open Space")!;
    const [x, y, w, h] = commons.box;
    nav.setSealed([{ x, y, w, h }]);
    const cx = x + w / 2,
      cy = y + h / 2;
    expect(nav.open(cx, cy)).toBe(false);
    expect(nav.isSealed(cx, cy)).toBe(true);
    // nearest() must snap outside the sealed room.
    const spot = nav.point(nav.nearest({ x: cx, y: cy }));
    expect(
      spot.x >= x && spot.x < x + w && spot.y >= y && spot.y < y + h,
    ).toBe(false);
    // Pathing to the room centre stops at its doorway/corredge.
    const path = nav.path({ x: cx, y: cy + 400 }, { x: cx, y: cy });
    expect(path.length).toBeGreaterThan(0);
    for (const p of path)
      expect(
        p.x >= x && p.x < x + w && p.y >= y && p.y < y + h,
      ).toBe(false);
  });
});
