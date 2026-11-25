import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { Navigation } from "./navigation";

describe("ship navigation", () => {
  const nav = new Navigation(
    JSON.parse(readFileSync("public/assets/navigation.json", "utf8")),
  );
  const spawn = nav.point(nav.nearest({ x: 3315, y: 1040 }));
  it("finds walkable routes between the Cafeteria and each operational room", () => {
    for (const target of [
      { x: 3900, y: 1850 },
      { x: 2460, y: 2210 },
      { x: 2380, y: 1400 },
      { x: 5460, y: 1430 },
      { x: 960, y: 1530 },
      { x: 1450, y: 2480 },
    ]) {
      const path = nav.path(spawn, target);
      expect(path.length).toBeGreaterThan(0);
      expect(path.every((p) => nav.open(p.x, p.y))).toBe(true);
    }
  });
  it("does not tunnel into a blocked cell during a long movement step", () => {
    const test = new Navigation({
      width: 160,
      height: 32,
      cols: 5,
      rows: 1,
      cell: 32,
      grid: "11011",
    });
    const point = test.move({ x: 16, y: 16 }, 140, 0);
    expect(point.x).toBeLessThan(64);
    expect(test.open(point.x, point.y)).toBe(true);
  });
  it("does not route through a disconnected section", () => {
    const test = new Navigation({
      width: 160,
      height: 32,
      cols: 5,
      rows: 1,
      cell: 32,
      grid: "11011",
    });
    expect(test.path({ x: 16, y: 16 }, { x: 140, y: 16 })).toEqual([]);
  });
});
