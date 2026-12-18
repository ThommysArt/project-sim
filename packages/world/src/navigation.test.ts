import { Matrix4, Scene } from "three";
import { Kit } from "./bricks";
import { figure } from "./figure";
import { afterEach, beforeEach, vi } from "vitest";
import { buildOffice } from "./interior";
import { officeLayout } from "./stations";
import { teachingCases, createRun } from "../../core/src/index";
import { lead } from "./office";
import {
  zones,
  zoneIds,
  zoneAt,
  manager,
  team,
  conversationSpot,
} from "./office";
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
describe("Furnished office", () => {
  beforeEach(() => {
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
  });
  afterEach(() => vi.unstubAllGlobals());
  it.each(teachingCases)(
    "keeps every packed station reachable in $id",
    (project) => {
      const layout = officeLayout(createRun(project, "2026-01-05"));
      const { plan, nav } = buildOffice(new Scene(), layout);
      const start = { x: 18, y: 10.4 };
      expect(nav.open(start.x, start.y)).toBe(true);
      expect(plan!.right - plan!.left).toBeLessThan(36);
      for (const room of plan!.rooms) {
        const { id, center, top } = room;
        const route = nav.path(start, { x: center, y: top + 5.25 });
        expect(route.length, id).toBeGreaterThan(0);
        expect(
          route.every((p) => nav.open(p.x, p.y)),
          id,
        ).toBe(true);
        expect(plan!.zone(route.at(-1)!.x, route.at(-1)!.y), id).toBe(id);
        const spot = plan!.conversation(lead(id));
        expect(nav.open(spot.x, spot.z), id).toBe(true);
        expect(nav.open(spot.managerX, spot.managerZ), id).toBe(true);
      }
    },
  );

  it("routes from project control through the furnished office to each department", () => {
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
  });

  it("keeps conversations clear of the furniture and seated staff aligned with their chairs", () => {
    const { nav } = buildOffice(new Scene());
    for (const person of [...team, manager]) {
      const spot = conversationSpot(person);
      if (person.seated && !spot.atDesk) {
        expect
          .soft([spot.x, spot.z], person.name)
          .toEqual([person.x, person.z]);
      } else {
        expect.soft(nav.open(spot.x, spot.z), person.name).toBe(true);
      }
      expect
        .soft(nav.open(spot.managerX, spot.managerZ), person.name)
        .toBe(true);
      expect
        .soft(zoneAt(spot.managerX, spot.managerZ), person.name)
        .toBe(person.zone);
    }
  });

  it("keeps the moving contact shadow above the studs and steady through turns", () => {
    const actors = new Kit();
    const player = figure(actors);
    const matrix = new Matrix4();
    for (const angle of [0, Math.PI / 2, Math.PI, -0.5]) {
      player.base.position.set(18 + angle, 0, 10.4);
      player.base.rotation.y = angle;
      player.pose(angle, 2 * angle, "calm");
      actors.update();
      actors.batches.get("shade")!.getMatrixAt(0, matrix);
      expect(matrix.elements[12]).toBeCloseTo(player.base.position.x);
      expect(matrix.elements[13]).toBeGreaterThan(0.053);
      expect(matrix.elements[14]).toBeCloseTo(player.base.position.z);
      expect(matrix.elements[2]).toBeCloseTo(0);
      expect(matrix.elements[0]).toBeGreaterThan(0);
    }
    actors.dispose();
  });
});
