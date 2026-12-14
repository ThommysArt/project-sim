import { test, expect } from "vitest";
import { stationTasks } from "./stations";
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
