import { test, expect } from "@playwright/test";

test("original world loads and routes to a legacy station", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on(
    "pageerror",
    (error) => (failures.push(error.message), console.log(error.message)),
  );
  page.on("response", (response) => {
    if (response.url().includes("/assets/") && response.status() >= 400)
      failures.push(response.url());
  });
  await page.goto("/");
  await page.setContent(
    '<div id="world" style="width:1200px;height:850px"></div>',
  );
  await page.evaluate(async () => {
    // @ts-expect-error Vite serves the source module for this isolated world check.
    const { createShip } = await import("/packages/world/src/index.ts");
    const state = window as any;
    state.rooms = [];
    state.world = createShip(
      document.querySelector("#world"),
      (room: string) => state.rooms.push(room),
      () => {},
      () => (state.ready = true),
    );
    state.world.setAudio(false);
    state.world.setTasks([
      {
        id: "legacy",
        room: "Admin",
        name: "Legacy station",
        status: "pending",
      },
    ]);
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).ready), { timeout: 30000 })
    .toBe(true);
  // World callbacks verify a route across the map, including alias compatibility.
  await page.evaluate(() => (window as any).world.locate("Admin"));
  await expect
    .poll(() => page.evaluate(() => (window as any).rooms), { timeout: 30000 })
    .toEqual(expect.arrayContaining(["Project Control Center"]));
  await page.evaluate(() => (window as any).world.setPaused(true));
  await page.keyboard.down("KeyD");
  await page.keyboard.up("KeyD");
  expect(failures).toEqual([]);
  await page.evaluate(() => (window as any).world.destroy());
});
