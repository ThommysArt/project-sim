import { test, expect } from "vitest";
import { roomStates, stationTasks } from "./stations";
import { teachingCases } from "../../core/src/cases";
import { advanceRun, createRun, chooseDecision } from "../../core/src/engine";

test("only a pending decision marks a station as urgent, including shared rooms", () => {
  const start = createRun(teachingCases[0], "2026-11-24");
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
  const start = createRun(teachingCases[0], "2026-11-24");
  const initial = roomStates(start);
  // Only "Agree requirements" has no predecessors, so only the control center
  // is active. Several legacy rooms now share each department.
  expect(initial["Project Control Center"]).toBe("active");
  expect(initial["Finance & Resources"]).toBe("locked");
  expect(initial["Engineering & Innovation Lab"]).toBe("locked");
  expect(initial["Break Room"]).toBe("locked");
  // Departments without any activity are never sealed.
  expect(initial["Open Space"]).toBe("open");
  expect(initial["Executive Management"]).toBe("open");
  expect(initial["Client Meeting Room"]).toBe("open");

  const progressed = advanceRun(start, 2);
  const mid = roomStates(progressed);
  // Once the requirements activity finishes, procurement opens up while
  // firmware design keeps the control center busy.
  expect(mid["Project Control Center"]).toBe("active");
  expect(mid["Finance & Resources"]).toBe("active");
  // Firmware still waits on the electronics design, so the lab stays sealed.
  expect(mid["Engineering & Innovation Lab"]).toBe("locked");
  // Downstream departments remain sealed.
  expect(mid["Human Resources"]).toBe("locked");
  expect(mid["Break Room"]).toBe("locked");

  let finished = advanceRun(progressed, 100);
  if (finished.pendingEventId)
    finished = chooseDecision(finished, finished.pendingEventId, "wait");
  finished = advanceRun(finished, 100);
  const final = roomStates(finished);
  for (const room of [
    "Project Control Center",
    "Finance & Resources",
    "Engineering & Innovation Lab",
    "Human Resources",
    "Break Room",
  ])
    expect(final[room]).toBe("done");
  expect(final["Open Space"]).toBe("open");
  expect(final["Executive Management"]).toBe("open");
});
