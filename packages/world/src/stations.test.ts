import { test, expect } from "vitest";
import { roomStates, stationTasks } from "./stations";
import { teachingCases } from "../../core/src/cases";
import { advanceRun, createRun, chooseDecision } from "../../core/src/engine";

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
  for (const room of [
    "Finance & Resources",
    "Engineering & Innovation Lab",
    "Human Resources",
    "Break Room",
    "Open Space",
    "Executive Management",
  ])
    expect(initial[room]).toBe("locked");
  expect(initial["Client Meeting Room"]).toBe("open");

  const progressed = advanceRun(start, 2);
  const mid = roomStates(progressed);
  // Once the requirements activity finishes, electronics design, procurement
  // and the enclosure design all become reachable in parallel.
  expect(mid["Project Control Center"]).toBe("active");
  expect(mid["Finance & Resources"]).toBe("active");
  expect(mid["Engineering & Innovation Lab"]).toBe("active");
  // Downstream departments remain sealed; the unused meeting room stays open.
  expect(mid["Human Resources"]).toBe("locked");
  expect(mid["Break Room"]).toBe("locked");
  expect(mid["Open Space"]).toBe("locked");
  expect(mid["Executive Management"]).toBe("locked");
  expect(mid["Client Meeting Room"]).toBe("open");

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
  for (const room of [
    "Project Control Center",
    "Finance & Resources",
    "Engineering & Innovation Lab",
    "Human Resources",
    "Break Room",
    "Open Space",
    "Executive Management",
  ])
    expect(final[room]).toBe("done");
  expect(final["Client Meeting Room"]).toBe("open");
});
