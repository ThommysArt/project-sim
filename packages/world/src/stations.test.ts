import { stationZone } from "./office";
import { test, expect } from "vitest";
import { roomStates, stationTasks, officeLayout } from "./stations";
import { teachingCases } from "../../core/src/cases";
import { advanceRun, createRun, chooseDecision } from "../../core/src/engine";
test("layouts use assignments, not translated roles, and reserve branch work", () => {
  const [sensor, migration, lab] = teachingCases.map((c) =>
    createRun(c, "2026-01-05"),
  );
  expect(officeLayout(lab).dev).toBeUndefined();
  expect(officeLayout(sensor).marketing).toBeUndefined();
  expect(officeLayout(migration).dev).toBeDefined();
  const before = officeLayout(sensor);
  sensor.original.resources.forEach((r) => (r.name = "autre fonction"));
  expect(officeLayout(sensor)).toEqual(before);
  expect(
    officeLayout(
      chooseDecision(
        advanceRun(sensor, 100),
        "supplier-delay",
        "substitute",
        true,
      ),
    ),
  ).toEqual(before);
});

test("only a pending decision marks a station as urgent, including shared rooms", () => {
  const start = createRun(teachingCases[0], "2026-11-25");
  expect(stationTasks(start).filter((t) => t.decision)).toHaveLength(0);
  const waiting = advanceRun(start, 100);
  const components = waiting.project.tasks.find((t) => t.id === "C")!;
  waiting.project.tasks.unshift({
    ...waiting.project.tasks.pop()!,
    room: components.room,
  });
  const stations = stationTasks(waiting);
  expect(stations.filter((t) => t.decision).map((t) => t.id)).toEqual(["C"]);
  expect(stations.find((t) => t.room === components.room)?.id).toBe("C");
  const resolved = chooseDecision(waiting, "supplier-delay", "wait");
  expect(stationTasks(resolved).filter((t) => t.decision)).toHaveLength(0);
});

test("rooms stay sealed until their activities become reachable, then close", () => {
  const start = createRun(teachingCases[0], "2026-11-25");
  const initial = roomStates(start);
  // Only "Agree requirements" has no predecessors, so only the control center
  // is active. Every department with scheduled work is still sealed, while
  // departments the project never uses stay open.
  expect(initial["Project Control Center"]).toBe("active");
  const downstream = [
    "Finance & Resources",
    "Engineering & Innovation Lab",
    "Open Space",
    "Client Meeting Room",
  ];
  const unused = ["Human Resources", "Break Room", "Executive Management"];
  for (const room of downstream) expect(initial[room]).toBe("locked");
  for (const room of unused) expect(initial[room]).toBe("open");

  const progressed = advanceRun(start, 2);
  const mid = roomStates(progressed);
  // Once the requirements activity finishes, electronics design, procurement
  // and the enclosure design all become reachable in parallel.
  expect(mid["Project Control Center"]).toBe("done");
  expect(mid["Finance & Resources"]).toBe("active");
  expect(mid["Engineering & Innovation Lab"]).toBe("active");
  expect(mid["Open Space"]).toBe("locked");
  expect(mid["Client Meeting Room"]).toBe("locked");
  for (const room of unused) expect(mid[room]).toBe("open");

  let finished = advanceRun(progressed, 100);
  while (finished.pendingEventId) {
    const event = finished.project.events.find(
      (e) => e.id === finished.pendingEventId,
    )!;
    finished = chooseDecision(
      finished,
      finished.pendingEventId,
      event.options[0].id,
    );
    finished = advanceRun(finished, 100);
  }
  const final = roomStates(finished);
  for (const room of ["Project Control Center", ...downstream])
    expect(final[room]).toBe("done");
  for (const room of unused) expect(final[room]).toBe("open");
});

test("staff availability goes to HR and the activity returns to development after cover", () => {
  const run = advanceRun(createRun(teachingCases[1], "2026-11-25"), 100);
  expect(run.pendingEventId).toBe("developer-absence");
  const task = run.project.tasks.find((t) => t.id === "D")!;
  task.room = "Engineering & Innovation Lab"; // Previously saved teaching run
  const decision = stationTasks(run)[0];
  expect(decision).toMatchObject({
    id: "D",
    decision: true,
    room: "Human Resources",
  });
  expect(stationZone(decision.room)).toBe("hr");
  expect(roomStates(run)["Human Resources"]).toBe("active");
  const resolved = chooseDecision(run, "developer-absence", "cover");
  expect(resolved.spentCents - run.spentCents).toBe(70000);
  expect(
    stationZone(stationTasks(resolved).find((t) => t.id === "D")!.room),
  ).toBe("dev");
  expect(roomStates(resolved)["Human Resources"]).toBe("open");
  expect(task.room).toBe("Engineering & Innovation Lab");
});

test("custom project work retains the station set by its author", () => {
  const run = createRun(
    { ...teachingCases[0], origin: "imported" },
    "2026-11-25",
  );
  run.project.tasks[0].room = "Executive Management";
  expect(stationTasks(run)[0].room).toBe("Executive Management");
});
