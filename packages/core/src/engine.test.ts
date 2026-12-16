import { describe, it, expect } from "vitest";
import { teachingCases } from "./cases";
import {
  createRun,
  money,
  dependenciesMet,
  advanceRun,
  chooseDecision,
  baseline,
  report,
  seededValue,
  workingDate,
} from "./engine";
import { validateCase, type ProjectCase, type RunState } from "./model";

const startDate = (project: ProjectCase) =>
  project.id === "laboratory-installation" ? "2026-03-02" : "2026-11-25";

// Resolve every pending event with the supplied option per event id,
// falling back to each event's first option, until the run completes.
const play = (
  project: ProjectCase,
  choices: Record<string, string> = {},
  seed = 42,
): RunState => {
  let run = createRun(project, startDate(project), seed);
  for (let guard = 0; guard < 60 && run.status !== "completed"; guard++) {
    run = advanceRun(run, 10000);
    if (run.status === "completed" || !run.pendingEventId) break;
    const event = run.project.events.find((e) => e.id === run.pendingEventId)!;
    run = chooseDecision(
      run,
      run.pendingEventId,
      choices[run.pendingEventId] ?? event.options[0].id,
      true,
    );
  }
  return run;
};

// Fixed responses for the events that are not under test, so each
// expectation isolates a single decision.
const rest = {
  "sensor-prototype": {
    "calibration-drift": "accredited-lab",
    "client-handover": "overtime",
  },
  "service-migration": {
    "training-venue": "book-alternative",
    "load-test-bottleneck": "scale-out",
    "secrets-exposure": "remediate",
  },
  "laboratory-installation": {
    "layout-dispute": "escalate",
    "equipment-delay": "expedite-order",
    "airflow-nonconformance": "remediate",
    "inspector-availability": "deputy-inspector",
  },
} as const;

describe("approved teaching cases", () => {
  it.each([
    [0, 20, 840000],
    [1, 22, 810000],
    [2, 20, 990000],
  ])("baseline %i uses dependencies and exact costs", (index, days, cost) => {
    const run = baseline(teachingCases[index]);
    expect(run.day).toBe(days);
    expect(run.spentCents).toBe(cost);
  });
  it.each([
    ["wait", 23, 1000000],
    ["expedite", 20, 1060000],
    ["substitute", 21, 1025000],
  ])("supplier %s produces approved outcome", (option, days, cost) => {
    const run = play(teachingCases[0], {
      "supplier-delay": option,
      ...rest["sensor-prototype"],
    });
    expect(run.day).toBe(days);
    expect(run.spentCents).toBe(cost);
    expect(run.status).toBe("completed");
  });
  it.each([
    ["wait", 23, 1010000],
    ["cover", 21, 1080000],
  ])("absence %s produces approved outcome", (option, days, cost) => {
    const run = play(teachingCases[1], {
      "developer-absence": option,
      ...rest["service-migration"],
    });
    expect(run.day).toBe(days);
    expect(run.spentCents).toBe(cost);
  });
  it("shortened verification trades schedule for a possible escaped defect", () => {
    const hit = play(
      teachingCases[1],
      { "developer-absence": "shorten", ...rest["service-migration"] },
      42,
    );
    expect(hit.day).toBe(24);
    expect(hit.spentCents).toBe(1060000);
    expect(hit.escapedDefects).toBe(1);
    const miss = play(
      teachingCases[1],
      { "developer-absence": "shorten", ...rest["service-migration"] },
      1,
    );
    expect(miss.day).toBe(21);
    expect(miss.spentCents).toBe(970000);
    expect(miss.escapedDefects).toBe(0);
  });
  it.each([
    ["internal", 25, 1410000, "Technician", 3, 90000],
    ["external", 24, 1440000, "Electrician", 1, 120000],
    ["extended", 24, 1430000, "Technician", 2, 110000],
  ])(
    "rewiring %s produces approved outcome",
    (option, days, cost, resource, duration, taskCost) => {
      const run = play(teachingCases[2], {
        rewiring: option,
        ...rest["laboratory-installation"],
      });
      expect(run.day).toBe(days);
      expect(run.spentCents).toBe(cost);
      const rewire = run.project.tasks.find((t) => t.id === "R")!;
      expect(rewire.duration).toBe(duration);
      expect(rewire.costCents).toBe(taskCost);
      expect(rewire.resources).toEqual([resource]);
      expect(rewire.predecessors).toEqual([
        { id: "D", type: "FS", lagDays: 0 },
      ]);
      expect(run.project.tasks.find((t) => t.id === "E")!.predecessors).toEqual(
        [
          { id: "C", type: "FS", lagDays: 0 },
          { id: "R", type: "FS", lagDays: 0 },
        ],
      );
      expect(run.activities.M.status).toBe("done");
    },
  );
  it("freezes probabilistic outcomes and exposes them at the affected task", () => {
    for (const hit of [true, false]) {
      let seed = 0;
      while (seededValue(seed, "supplier-delay") < 0.2 !== hit) seed++;
      let run = advanceRun(
        createRun(teachingCases[0], "2026-11-25", seed),
        1000,
      );
      run = chooseDecision(run, "supplier-delay", "substitute", true);
      // The substitute always adds one compatibility day; the deferred risk
      // only lands when the checks task becomes ready.
      expect(run.project.tasks.find((t) => t.id === "G")!.duration).toBe(4);
      expect(run.log.some((l) => l.type === "risk")).toBe(false);
      const final = play(
        teachingCases[0],
        {
          "supplier-delay": "substitute",
          ...rest["sensor-prototype"],
        },
        seed,
      );
      // Final duration nets the substitute (+1), the deferred risk (+2 on a
      // hit) and the accredited-lab response (+1: one less than in-house +2).
      expect(final.project.tasks.find((t) => t.id === "G")!.duration).toBe(5);
      expect(final.activities["C-fit"]?.worked ?? 0).toBe(hit ? 2 : 0);
      if (hit)
        expect(final.activities.G.startDay!).toBeGreaterThan(
          final.activities["C-fit"].finishDay!,
        );
      expect(final.log.some((l) => l.type === "risk")).toBe(hit);
      expect(final.day).toBe(hit ? 23 : 21);
      expect(final.spentCents).toBe(hit ? 1065000 : 1025000);
      expect(advanceRun(final, 1000)).toEqual(final);
    }
  });
  it("records escaped defects even after mandatory recovery", () => {
    for (const hit of [true, false]) {
      let seed = 0;
      while (seededValue(seed, "developer-absence") < 0.5 !== hit) seed++;
      const run = play(
        teachingCases[1],
        { "developer-absence": "shorten", ...rest["service-migration"] },
        seed,
      );
      expect(run.escapedDefects).toBe(hit ? 1 : 0);
      expect(run.log.some((l) => l.type === "risk")).toBe(hit);
    }
  });
  it("resolves chained events one after another", () => {
    // The procurement delay and the rewiring discovery both become ready on
    // the same working day in the laboratory case.
    let run = advanceRun(createRun(teachingCases[2], "2026-03-02"), 1000);
    const days: number[] = [];
    const seen: string[] = [];
    for (let guard = 0; guard < 10 && run.pendingEventId; guard++) {
      seen.push(run.pendingEventId);
      days.push(run.day);
      run = chooseDecision(
        run,
        run.pendingEventId,
        run.project.events.find((e) => e.id === run.pendingEventId)!.options[0]
          .id,
      );
      run = advanceRun(run, 10000);
    }
    expect(seen).toEqual([
      "layout-dispute",
      "equipment-delay",
      "rewiring",
      "airflow-nonconformance",
      "inspector-availability",
    ]);
    // equipment-delay and rewiring interrupt the same working day.
    expect(days[1]).toBe(days[2]);
    expect(run.status).toBe("completed");
  });
  it("keeps added activities out of the baseline plan", () => {
    const run = play(teachingCases[2], {
      rewiring: "internal",
      ...rest["laboratory-installation"],
    });
    expect(run.original.tasks.some((t) => t.id === "R")).toBe(false);
    expect(run.project.tasks.some((t) => t.id === "R")).toBe(true);
    const plan = baseline(run.original, run.startDate);
    expect(plan.activities.R).toBeUndefined();
  });
  it("honours typed links and calendar release dates", () => {
    const project = teachingCases[1];
    const cutover = project.tasks.find((t) => t.id === "J")!;
    expect(cutover.predecessors).toContainEqual({
      id: "F",
      type: "FS",
      lagDays: 1,
    });
    const training = project.tasks.find((t) => t.id === "K")!;
    expect(training.predecessors).toContainEqual({
      id: "E",
      type: "SS",
      lagDays: 1,
    });
    const plan = baseline(project);
    // The soak gap keeps cutover behind the security review even when the
    // verification tail is the long pole.
    expect(plan.activities.J.startDay!).toBeGreaterThan(
      plan.activities.I.finishDay!,
    );
    const lab = teachingCases[2];
    const staffTraining = lab.tasks.find((t) => t.id === "J")!;
    expect(staffTraining.notBeforeDate).toBe("2026-03-25");
    const run = createRun(lab, "2026-03-02");
    expect(run.activities.J.releaseDay).toBe(18);
    expect(baseline(lab).activities.J.startDay).toBe(18);
  });
  it("surfaces resource contention as bottlenecks in the report", () => {
    const run = play(teachingCases[2], rest["laboratory-installation"]);
    const summary = report(run);
    expect(
      summary.bottlenecks.some((b) => b.task === "Run airflow and noise tests"),
    ).toBe(true);
  });
});
describe("simulation invariants", () => {
  it("keeps checks behind assembly and acceptance behind successful checks", () => {
    const project = teachingCases[0];
    expect(project.tasks.find((t) => t.id === "G")!.predecessors).toEqual([
      { id: "F", type: "FS", lagDays: 0 },
      { id: "E", type: "FS", lagDays: 0 },
    ]);
    expect(project.tasks.find((t) => t.id === "J")!.predecessors).toEqual([
      { id: "I", type: "FS", lagDays: 0 },
    ]);
    let run = createRun(project, "2026-11-25");
    while (run.status !== "completed") {
      const before = run;
      run = advanceRun(run, run.day + 1, { ignoreEvents: true });
      for (const [task, predecessor] of [
        ["G", "F"],
        ["G", "E"],
        ["J", "I"],
      ]) {
        if (before.activities[predecessor].status !== "done")
          expect(run.activities[task].worked).toBe(0);
      }
    }
    expect(run.activities.G.startDay!).toBeGreaterThan(
      run.activities.F.finishDay!,
    );
    expect(run.activities.J.startDay!).toBeGreaterThan(
      run.activities.I.finishDay!,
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
    expect(slipped.activities.F.startDay!).toBeGreaterThan(
      slipped.activities.C.finishDay!,
    );
    expect(slipped.activities.F.startDay!).toBeGreaterThan(
      slipped.activities.D.finishDay!,
    );
  });
  it.each(["C-receive", "D"])(
    "keeps assembly blocked until the last day of %s is complete",
    (last) => {
      const project = structuredClone(teachingCases[0]);
      project.tasks.find((t) => t.id === last)!.duration =
        last === "C-receive" ? 5 : 6;
      const start = createRun(project, "2026-11-25");
      expect(
        project.tasks
          .filter((task) => dependenciesMet(start, task))
          .map((t) => t.id),
      ).toEqual(["A"]);
      const assembly = project.tasks.find((t) => t.id === "F")!;
      const before = advanceRun(start, 10, { ignoreEvents: true });
      expect(before.activities[last].worked).toBe(
        project.tasks.find((t) => t.id === last)!.duration - 1,
      );
      expect(
        before.activities[last === "C-receive" ? "D" : "C-receive"].status,
      ).toBe("done");
      expect(dependenciesMet(before, assembly)).toBe(false);
      const complete = advanceRun(before, 11, { ignoreEvents: true });
      expect(dependenciesMet(complete, assembly)).toBe(true);
      expect(complete.activities.F.worked).toBe(0);
      const final = advanceRun(complete, 30, { ignoreEvents: true });
      expect(final.activities.F.startDay).toBe(12);
      for (const task of project.tasks)
        for (const link of task.predecessors) {
          const id = typeof link === "string" ? link : link.id;
          expect(final.activities[task.id].startDay!).toBeGreaterThan(
            final.activities[id].finishDay!,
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
          room: "Project Control Center",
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
          room: "Project Control Center",
        },
        {
          id: "B",
          name: "B",
          duration: 2,
          costCents: 100,
          predecessors: [{ id: "A", lagDays: 3 }],
          resources: [],
          room: "Project Control Center",
        },
        {
          id: "C",
          name: "C",
          duration: 1,
          costCents: 100,
          predecessors: ["A"],
          resources: [],
          room: "Project Control Center",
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
          room: "Project Control Center",
        },
        {
          id: "B",
          name: "B",
          duration: 2,
          costCents: 100,
          predecessors: [{ id: "A", type: "SS", lagDays: 1 }],
          resources: [],
          room: "Project Control Center",
        },
        {
          id: "C",
          name: "C",
          duration: 3,
          costCents: 100,
          predecessors: [{ id: "B", type: "FF", lagDays: 1 }],
          resources: [],
          room: "Project Control Center",
        },
        {
          id: "D",
          name: "D",
          duration: 1,
          costCents: 100,
          predecessors: [{ id: "A", type: "FS", lagDays: -2 }],
          resources: [],
          room: "Project Control Center",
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
    const run = advanceRun(createRun(teachingCases[0], "2026-11-25"), 1000);
    expect(run.day).toBe(2);
    expect(run.activities.C.worked).toBe(0);
    expect(advanceRun(run, 1000)).toEqual(run);
  });
  it("does not mutate a run and does not permit nonpending choices", () => {
    const run = createRun(teachingCases[0], "2026-11-25");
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
    p.tasks[0].predecessors = [{ id: "J", type: "FS", lagDays: 0 }];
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
  it("every teaching case completes under its cheapest and costliest decision profiles", () => {
    for (const project of teachingCases) {
      const profiles = [
        Object.fromEntries(project.events.map((e) => [e.id, e.options[0].id])),
        Object.fromEntries(
          project.events.map((e) => [e.id, e.options[e.options.length - 1].id]),
        ),
      ];
      for (const choices of profiles) {
        for (const seed of [0, 42]) {
          const run = play(project, choices, seed);
          expect(run.status, project.id).toBe("completed");
          expect(run.pendingEventId).toBeNull();
          expect(Object.keys(run.decisions)).toHaveLength(
            project.events.length,
          );
          const summary = report(run);
          expect(summary.forecastDays).toBe(run.day);
          expect(summary.forecastCents).toBe(run.spentCents);
          expect(summary.slippage).toBe(
            summary.forecastDays - summary.baselineDays,
          );
          expect(run.snapshots.at(-1)?.spentCents).toBe(run.spentCents);
        }
      }
    }
  });
});

it("formats euro plans for France without discarding cents or changing imported currencies", () => {
  expect(money(1050000)).toMatch(/^10\s500\s€$/);
  expect(money(-123456)).toMatch(/^-1\s234,56\s€$/);
  expect(money(70000, "USD")).toContain("$");
});
