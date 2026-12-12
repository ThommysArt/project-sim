import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { Navigation } from "./navigation";

describe("ship navigation", () => {
  const nav = new Navigation(
    JSON.parse(readFileSync("public/assets/navigation.json", "utf8")),
  );
  const layout = JSON.parse(
    readFileSync("public/assets/aster-layout.json", "utf8"),
  );
  const spawn = { x: 675, y: 540 };
  it("connects every Aster Works station through walkable floor", () => {
    expect(nav.open(spawn.x, spawn.y)).toBe(true);
    for (const target of layout.rooms) {
      expect(nav.open(target.x, target.y)).toBe(true);
      if (target.x === spawn.x && target.y === spawn.y) continue;
      const path = nav.path(spawn, target);
      expect(path.length).toBeGreaterThan(0);
      expect(path.every((p) => nav.open(p.x, p.y))).toBe(true);
      expect(
        Math.hypot(path.at(-1)!.x - target.x, path.at(-1)!.y - target.y),
      ).toBeLessThan(18);
    }
  });
  it("blocks the outer hull, furniture corners and room walls", () => {
    for (const [x, y] of [
      [0, 0],
      [100, 100],
      [395 * 3, 400 * 3],
      [100 * 3, 110 * 3],
    ])
      expect(nav.open(x, y)).toBe(false);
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
