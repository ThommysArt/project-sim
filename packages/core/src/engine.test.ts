import { describe, it, expect } from "vitest";
import { teachingCases } from "./cases";
import {
  createRun,
  dependenciesMet,
  advanceRun,
  chooseDecision,
  baseline,
  seededValue,
  workingDate,
} from "./engine";
import { validateCase } from "./model";

const finish = (index: number, option: string, seed = 42) => {
  let run = advanceRun(
    createRun(teachingCases[index], "2026-11-24", seed),
    1000,
  );
  expect(run.pendingEventId).not.toBeNull();
  run = chooseDecision(run, run.pendingEventId!, option);
  return advanceRun(run, 1000);
};
describe("approved teaching cases", () => {
  it.each([
    [0, 18, 680000],
    [1, 17, 510000],
    [2, 16, 640000],
  ])("baseline %i uses dependencies and exact costs", (index, days, cost) => {
    const run = baseline(teachingCases[index]);
    expect(run.day).toBe(days);
    expect(run.spentCents).toBe(cost);
  });
  it.each([
    ["wait", 19, 680000],
    ["expedite", 18, 740000],
  ])("supplier %s produces approved outcome", (option, days, cost) => {
    const run = finish(0, option as string);
    expect(run.day).toBe(days);
    expect(run.spentCents).toBe(cost);
  });
  it.each([
    ["wait", 19, 510000],
    ["cover", 17, 580000],
  ])("absence %s produces approved outcome", (option, days, cost) => {
    const run = finish(1, option as string);
    expect(run.day).toBe(days);
    expect(run.spentCents).toBe(cost);
  });
  it.each([
    ["internal", 18, 730000],
    ["external", 16, 760000],
    ["extended", 17, 750000],
  ])("rewiring %s produces approved outcome", (option, days, cost) => {
    const run = finish(2, option as string);
    expect(run.day).toBe(days);
    expect(run.spentCents).toBe(cost);
    expect(run.activities.G.status).toBe("done");
  });
  it("freezes probabilistic outcomes and exposes them at the affected task", () => {
    for (const hit of [true, false]) {
      let seed = 0;
      while (seededValue(seed, "supplier-delay") < 0.2 !== hit) seed++;
      let run = advanceRun(
        createRun(teachingCases[0], "2026-11-24", seed),
        1000,
      );
      run = chooseDecision(run, "supplier-delay", "substitute");
      expect(run.log.some((l) => l.type === "risk")).toBe(false);
      const final = advanceRun(run, 1000);
      expect(final.day).toBe(hit ? 21 : 19);
      expect(final.spentCents).toBe(hit ? 745000 : 705000);
      expect(advanceRun(run, 1000)).toEqual(final);
    }
  });
  it("records escaped defects even after mandatory recovery", () => {
    for (const hit of [true, false]) {
      let seed = 0;
      while (seededValue(seed, "developer-absence") < 0.5 !== hit) seed++;
      const run = finish(1, "shorten", seed);
      expect(run.day).toBe(hit ? 20 : 17);
      expect(run.spentCents).toBe(hit ? 560000 : 470000);
      expect(run.escapedDefects).toBe(hit ? 1 : 0);
    }
  });
});
describe("simulation invariants", () => {
  it("keeps checks behind assembly and acceptance behind successful checks", () => {
    const project = teachingCases[0];
    expect(project.tasks.find((t) => t.id === "F")!.predecessors).toEqual([
      { id: "E", type: "FS", lagDays: 0 },
    ]);
    expect(project.tasks.find((t) => t.id === "G")!.predecessors).toEqual([
      { id: "F", type: "FS", lagDays: 0 },
    ]);
    let run = createRun(project, "2026-11-24");
    while (run.status !== "completed") {
      const before = run;
      run = advanceRun(run, run.day + 1, { ignoreEvents: true });
      for (const [task, predecessor] of [
        ["F", "E"],
        ["G", "F"],
      ]) {
        if (before.activities[predecessor].status !== "done")
          expect(run.activities[task].worked).toBe(0);
      }
    }
    expect(run.activities.F.startDay!).toBeGreaterThan(
      run.activities.E.finishDay!,
    );
    expect(run.activities.G.startDay!).toBeGreaterThan(
      run.activities.F.finishDay!,
    );
  });
  it("keeps procurement independent of a one-day design slip", () => {
    const project = teachingCases[0];
    const plan = baseline(project);
    expect(plan.activities.C.startDay).toBe(plan.activities.B.startDay);
    expect(plan.activities.D.startDay!).toBeGreaterThan(
      plan.activities.B.finishDay!,
    );
    const delayed = structuredClone(project);
    delayed.tasks.find((t) => t.id === "B")!.duration++;
    const slipped = baseline(delayed);
    expect(slipped.activities.C.startDay).toBe(plan.activities.C.startDay);
    expect(slipped.activities.C.finishDay).toBe(plan.activities.C.finishDay);
    expect(slipped.activities.D.startDay).toBe(plan.activities.D.startDay! + 1);
    expect(slipped.activities.E.startDay!).toBeGreaterThan(
      slipped.activities.C.finishDay!,
    );
    expect(slipped.activities.E.startDay!).toBeGreaterThan(
      slipped.activities.D.finishDay!,
    );
  });
  it.each(["C", "D"])(
    "keeps assembly blocked until the last day of %s is complete",
    (last) => {
      const project = structuredClone(teachingCases[0]);
      project.tasks.find((t) => t.id === last)!.duration = last === "C" ? 9 : 6;
      const start = createRun(project, "2026-11-24");
      expect(
        project.tasks
          .filter((task) => dependenciesMet(start, task))
          .map((t) => t.id),
      ).toEqual(["A"]);
      const assembly = project.tasks.find((t) => t.id === "E")!;
      const before = advanceRun(start, 10, { ignoreEvents: true });
      expect(before.activities[last].worked).toBe(
        project.tasks.find((t) => t.id === last)!.duration - 1,
      );
      expect(before.activities[last === "C" ? "D" : "C"].status).toBe("done");
      expect(dependenciesMet(before, assembly)).toBe(false);
      const complete = advanceRun(before, 11, { ignoreEvents: true });
      expect(dependenciesMet(complete, assembly)).toBe(true);
      expect(complete.activities.E.worked).toBe(0);
      const final = advanceRun(complete, 30, { ignoreEvents: true });
      expect(final.activities.E.startDay).toBe(12);
      for (const task of project.tasks)
        for (const link of task.predecessors) {
          expect(final.activities[task.id].startDay!).toBeGreaterThan(
            final.activities[link.id].finishDay!,
          );
        }
    },
  );
  it("rejects deferred risk effects that invalidate the project", () => {
    const project = validateCase({
      id: "bad-risk",
      title: "Bad risk",
      currency: "USD",
      budgetCents: 1000000,
      deadlineDays: 10,
      resources: [{ id: "R", name: "R", capacity: 1 }],
      tasks: [
        {
          id: "A",
          name: "A",
          duration: 5,
          costCents: 50000,
          predecessors: [],
          resources: ["R"],
          room: "Planning",
        },
      ],
      events: [
        {
          id: "e",
          title: "E",
          description: "",
          taskId: "A",
          category: "test",
          options: [
            {
              id: "x",
              title: "X",
              description: "",
              effects: {
                taskChanges: [],
                immediateCostCents: 0,
                escapedDefects: 0,
                note: "",
              },
              risk: {
                probability: 1,
                atTaskId: "A",
                description: "bad",
                effects: {
                  taskChanges: [{ taskId: "A", durationDelta: -10 }],
                  immediateCostCents: 0,
                  escapedDefects: 0,
                  note: "",
                },
              },
            },
            {
              id: "y",
              title: "Y",
              description: "",
              effects: {
                taskChanges: [],
                immediateCostCents: 0,
                escapedDefects: 0,
                note: "",
              },
            },
          ],
        },
      ],
    });
    let run = advanceRun(createRun(project, "2026-01-05", 1), 1000);
    run = chooseDecision(run, "e", "x");
    expect(() => advanceRun(run, 1000)).toThrow(/duration|Too small/);
  });
  it("honors finish-to-start lag in working days", () => {
    const project = validateCase({
      id: "lagged",
      title: "Lagged",
      currency: "USD",
      budgetCents: 1000000,
      deadlineDays: 30,
      resources: [{ id: "R", name: "R", capacity: 2 }],
      tasks: [
        {
          id: "A",
          name: "A",
          duration: 2,
          costCents: 100,
          predecessors: [],
          resources: ["R"],
          room: "Planning",
        },
        {
          id: "B",
          name: "B",
          duration: 2,
          costCents: 100,
          predecessors: [{ id: "A", lagDays: 3 }],
          resources: [],
          room: "Planning",
        },
        {
          id: "C",
          name: "C",
          duration: 1,
          costCents: 100,
          predecessors: ["A"],
          resources: [],
          room: "Planning",
        },
      ],
    });
    const run = baseline(project);
    expect(run.activities.A.finishDay).toBe(2);
    expect(run.activities.C.startDay).toBe(3);
    expect(run.activities.B.startDay).toBe(6);
  });
  it("honors start-to-start, finish-to-finish, and lead links", () => {
    const project = validateCase({
      id: "typed",
      title: "Typed links",
      currency: "USD",
      budgetCents: 1000000,
      deadlineDays: 30,
      resources: [],
      tasks: [
        {
          id: "A",
          name: "A",
          duration: 4,
          costCents: 100,
          predecessors: [],
          resources: [],
          room: "Planning",
        },
        {
          id: "B",
          name: "B",
          duration: 2,
          costCents: 100,
          predecessors: [{ id: "A", type: "SS", lagDays: 1 }],
          resources: [],
          room: "Planning",
        },
        {
          id: "C",
          name: "C",
          duration: 3,
          costCents: 100,
          predecessors: [{ id: "B", type: "FF", lagDays: 1 }],
          resources: [],
          room: "Planning",
        },
        {
          id: "D",
          name: "D",
          duration: 1,
          costCents: 100,
          predecessors: [{ id: "A", type: "FS", lagDays: -2 }],
          resources: [],
          room: "Planning",
        },
      ],
    });
    const run = baseline(project);
    // A runs days 1-4. SS+1 lets B start on day 2 and finish on day 3.
    expect(run.activities.A.startDay).toBe(1);
    expect(run.activities.B.startDay).toBe(2);
    expect(run.activities.B.finishDay).toBe(3);
    // FF+1 requires C to finish on day 4, so with duration 3 it starts day 2.
    expect(run.activities.C.startDay).toBe(2);
    expect(run.activities.C.finishDay).toBe(4);
    // FS-2 is a two-day lead: D may start on day 3, before A completes.
    expect(run.activities.D.startDay).toBe(3);
    expect(run.activities.D.finishDay).toBe(3);
  });
  it("stops before a decision activity progresses", () => {
    const run = advanceRun(createRun(teachingCases[0], "2026-11-24"), 1000);
    expect(run.day).toBe(2);
    expect(run.activities.C.worked).toBe(0);
    expect(advanceRun(run, 1000)).toEqual(run);
  });
  it("does not mutate a run and does not permit nonpending choices", () => {
    const run = createRun(teachingCases[0], "2026-11-24");
    const saved = structuredClone(run);
    advanceRun(run, 3);
    expect(run).toEqual(saved);
    expect(() => chooseDecision(run, "supplier-delay", "wait")).toThrow();
  });
  it("serializes activities sharing a resource and reports blocking", () => {
    const project = structuredClone(teachingCases[0]);
    project.events = [];
    project.tasks = [
      {
        ...project.tasks[0],
        id: "A",
        predecessors: [],
        duration: 2,
        costCents: 101,
      },
      {
        ...project.tasks[0],
        id: "B",
        predecessors: [],
        duration: 2,
        costCents: 102,
      },
    ];
    const run = baseline(project);
    expect(run.day).toBe(4);
    expect(run.spentCents).toBe(203);
    expect(run.activities.B.blockedDays).toBe(2);
  });
  it("rejects dependency cycles and missing resources", () => {
    const p = structuredClone(teachingCases[0]);
    p.tasks[0].predecessors = [{ id: "G", type: "FS", lagDays: 0 }];
    expect(() => validateCase(p)).toThrow(/cycle/);
    p.tasks[0].predecessors = [];
    p.tasks[0].resources = ["missing"];
    expect(() => validateCase(p)).toThrow(/resource/);
  });
  it("skips weekends without changing the source date timezone", () => {
    expect(workingDate("2026-11-27", 2)).toBe("2026-11-30");
  });
  it("preserves explicit earliest-start dates and moves weekend starts to the next working day", () => {
    const p = structuredClone(teachingCases[0]);
    p.events = [];
    p.tasks = [{ ...p.tasks[0], notBeforeDate: "2026-11-28" }];
    const run = advanceRun(createRun(p, "2026-11-25"), 1000);
    expect(run.activities.A.startDay).toBe(4);
    expect(run.activities.A.finishDay).toBe(5);
  });
  it("rejects impossible calendar dates", () => {
    expect(() => createRun(teachingCases[0], "2026-02-31")).toThrow(
      /valid project/,
    );
  });
  it("records an immediate decision payment in the current day's cost snapshot", () => {
    const pending = advanceRun(createRun(teachingCases[0], "2026-11-25"), 1000);
    const chosen = chooseDecision(pending, "supplier-delay", "expedite");
    expect(chosen.day).toBe(pending.day);
    expect(chosen.snapshots.at(-1)?.spentCents).toBe(chosen.spentCents);
    expect(chosen.spentCents - pending.spentCents).toBe(60000);
    expect(pending.snapshots.at(-1)?.spentCents).toBe(pending.spentCents);
  });
});
