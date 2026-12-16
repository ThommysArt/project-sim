import { describe, it, expect } from "vitest";
import { stationTasks } from "../../world/src/stations";
import {
  acceptanceChecklist,
  activityLabel,
  advanceRun,
  blockers,
  chooseDecision,
  contenders,
  createRun,
  forecast,
  report,
  stationChanges,
  teachingCases,
  type RunState,
} from "./index";

const issue = advanceRun(createRun(teachingCases[0], "2026-12-16", 5), 100);
const task = (run: RunState, id: string) =>
  run.project.tasks.find((t) => t.id === id)!;
describe("sensor operations board", () => {
  it("shows staff conflicts separately from unstaffed delivery time", () => {
    const ordered = chooseDecision(issue, "supplier-delay", "wait");
    const work = advanceRun(ordered, 4);
    expect(activityLabel(work, task(work, "C-wait"))).toBe("Waiting");
    expect(blockers(work, task(work, "E"))).toEqual([
      "Engineer assigned to " + task(work, "B").name,
    ]);
    expect(contenders(work, task(work, "B")).map((t) => t.id)).toContain("E");
    expect(blockers(work, task(work, "F"))).toEqual([
      task(work, "C-receive").name,
      task(work, "D").name,
    ]);
    expect(stationChanges(work, work)).toEqual([]);
    expect(stationChanges(ordered, work)).toContainEqual(
      expect.objectContaining({ id: "E", label: "Blocked" }),
    );
    expect(stationChanges(ordered, work).some((c) => c.id === "J")).toBe(false);
  });
  it("tracks the approved change, added rework and acceptance through closure", () => {
    expect(() => chooseDecision(issue, "supplier-delay", "substitute")).toThrow(
      /approval/,
    );
    const ordered = chooseDecision(issue, "supplier-delay", "substitute", true);
    const before = advanceRun(ordered, 13);
    const after = advanceRun(before, 14);
    expect(stationChanges(before, after)).toContainEqual(
      expect.objectContaining({ id: "C-fit", label: "Risk realized", day: 13 }),
    );
    expect(blockers(after, task(after, "G"))).toContain(
      "Correct substitute fit",
    );
    expect(forecast(before).day).toBe(21);
    expect(forecast(after).day).toBe(23);
    const next = advanceRun(after, 100);
    expect(
      stationChanges(ordered, next)
        .filter((c) => c.id === "C-fit")
        .map((c) => c.label),
    ).toEqual(["Risk realized", "Work complete"]);
    let run = ordered;
    for (let i = 0; i < 60; i++) {
      const plan = forecast(run);
      const summary = report(run);
      expect(summary.forecastDays).toBe(plan.day);
      expect(summary.forecastCents).toBe(plan.spentCents);
      for (const station of stationTasks(run)) {
        const t = task(run, station.id);
        expect(station.stationLabel).toBe(activityLabel(run, t));
        expect(station.stationLabel === "Blocked").toBe(
          blockers(run, t).length > 0,
        );
        if (station.status === "done")
          expect(run.activities[t.id].finishDay).toBe(
            plan.activities[t.id].finishDay,
          );
      }
      if (run.status === "completed") break;
      const event = run.project.events.find((e) => e.id === run.pendingEventId);
      run = event
        ? chooseDecision(run, event.id, event.options[0].id, true)
        : advanceRun(run, run.day + 1);
    }
    expect(run.status).toBe("completed");
    expect(acceptanceChecklist(run)[0].status).toBe("Approved concession");
    expect(acceptanceChecklist(run).at(-1)?.status).toBe("Met");
  });
});
