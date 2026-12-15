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
  // Only "Agree requirements" has no predecessors, so only Planning is open.
  expect(initial["Planning"]).toBe("active");
  expect(initial["Stores"]).toBe("locked");
  expect(initial["Mission Control"]).toBe("locked");
  expect(initial["Commons"]).toBe("locked");
  // Rooms without any activity are never sealed.
  expect(initial["Observatory"]).toBe("open");

  const progressed = advanceRun(start, 2);
  const mid = roomStates(progressed);
  // Once the requirements activity finishes, its successors' rooms unlock.
  expect(mid["Planning"]).toBe("done");
  expect(mid["Stores"]).toBe("active");
  expect(mid["Mission Control"]).toBe("active");
  // Firmware still waits on the electronics design, so Power stays sealed.
  expect(mid["Power"]).toBe("locked");
  // Downstream rooms remain sealed.
  expect(mid["Protection Lab"]).toBe("locked");
  expect(mid["Commons"]).toBe("locked");

  let finished = advanceRun(progressed, 100);
  if (finished.pendingEventId)
    finished = chooseDecision(finished, finished.pendingEventId, "wait");
  finished = advanceRun(finished, 100);
  const final = roomStates(finished);
  for (const room of [
    "Planning",
    "Mission Control",
    "Stores",
    "Power",
    "Protection Lab",
    "Clinic",
    "Commons",
  ])
    expect(final[room]).toBe("done");
  expect(final["Observatory"]).toBe("open");
});
