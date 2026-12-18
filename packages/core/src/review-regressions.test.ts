import { describe, expect, it } from "vitest";
import {
  advanceRun,
  previewDecision,
  acceptanceChecklist,
  planChange,
  baseline,
  chooseDecision,
  createRun,
  forecast,
  report,
  workingDate,
  workingDayIndex,
} from "./engine";
import { teachingCases } from "./cases";
import { decisionSummary, effectSummary } from "./decisionSummary";
import type { ProjectCase } from "./model";

function play(project: ProjectCase, choices: Record<string, string>) {
  let run = createRun(project, project.plannedStartDate ?? "2026-12-16", 42);
  for (let guard = 0; guard < 50 && run.status !== "completed"; guard++) {
    run = advanceRun(run, 10000);
    if (run.pendingEventId) {
      const event = run.project.events.find(
        (e) => e.id === run.pendingEventId,
      )!;
      run = chooseDecision(
        run,
        event.id,
        choices[event.id] ?? event.options[0].id,
        true,
      );
    }
  }
  expect(run.status).toBe("completed");
  return run;
}

describe("gameplay review regressions", () => {
  it("counts Friday through Tuesday inclusively and stops on the last productive day", () => {
    const source = teachingCases[0];
    // A uses Friday and Monday. B depends on A and uses Tuesday only.
    const project = {
      ...source,
      events: [],
      tasks: [source.tasks[0], { ...source.tasks[1], duration: 1 }],
    };
    const start = "2026-03-06";
    const monday = advanceRun(createRun(project, start), 2);
    expect(monday.status).toBe("running");
    expect(monday.activities.A).toMatchObject({
      startDay: 1,
      finishDay: 2,
      worked: 2,
    });
    expect(monday.activities.B.startDay).toBeNull();
    expect(forecast(monday).day).toBe(3);
    const done = advanceRun(monday, 3);
    expect(done.status).toBe("completed");
    expect(done.activities.B).toMatchObject({
      startDay: 3,
      finishDay: 3,
      worked: 1,
    });
    expect(workingDate(start, 1, project.workingDays)).toBe(start);
    expect(workingDate(start, done.day, project.workingDays)).toBe(
      "2026-03-10",
    );
    expect(workingDayIndex(start, "2026-03-10", project.workingDays)).toBe(3);
    expect(done.snapshots.at(-1)?.day).toBe(3);
    expect(advanceRun(done, 4)).toEqual(done);
    expect(forecast(done).day).toBe(3);
    expect(report(done).forecastDays).toBe(3);
  });

  it.each([
    ["revise", 6],
    ["escalate", 5],
  ] as const)(
    "gates procurement and preparation on layout approval via %s",
    (option, finish) => {
      const lab = teachingCases[2];
      const pending = advanceRun(createRun(lab, "2026-03-02"), 100);
      expect(pending.pendingEventId).toBe("layout-dispute");
      expect(pending.day).toBe(2);
      expect(advanceRun(pending, 100).activities.B.startDay).toBeNull();
      expect(() =>
        chooseDecision(pending, "layout-dispute", "proceed-risk"),
      ).toThrow();
      const done = play(lab, { "layout-dispute": option });
      expect(done.activities.B.finishDay).toBe(finish);
      for (const id of ["C", "D"])
        expect(done.activities[id].startDay).toBeGreaterThan(finish);
      expect(done.activities.G.status).toBe("done");
    },
  );

  it.each([
    [
      0,
      {
        "supplier-delay": "wait",
        "calibration-drift": "accept-tolerance",
        "client-handover": "partial-delivery",
      },
      22,
      820000,
    ],
    [
      1,
      {
        "developer-absence": "shorten",
        "training-venue": "wait-venue",
        "load-test-bottleneck": "accept-risk",
        "secrets-exposure": "remediate",
      },
      25,
      890000,
    ],
  ] as const)(
    "completed case %i has one immutable actual duration and cost",
    (index, choices, days, cents) => {
      const run = play(teachingCases[index], choices);
      const saved = structuredClone(run);
      expect(run.day).toBe(days);
      expect(run.spentCents).toBe(cents);
      expect(forecast(run)).toEqual(run);
      expect(report(run).forecastDays).toBe(days);
      expect(report(run).forecastCents).toBe(cents);
      expect(forecast(forecast(run))).toEqual(run);
      expect(run).toEqual(saved);
    },
  );

  it("a tolerance concession leaves acceptance effort and allocation intact and records reduced quality", () => {
    let run = advanceRun(createRun(teachingCases[0], "2026-12-16"), 10000);
    run = chooseDecision(run, "supplier-delay", "wait");
    run = advanceRun(run, 10000);
    const before = structuredClone(run);
    expect(() =>
      chooseDecision(run, "calibration-drift", "accept-tolerance"),
    ).toThrow(/approval/);
    run = chooseDecision(run, "calibration-drift", "accept-tolerance", true);
    expect(run.project.tasks).toEqual(before.project.tasks);
    expect(run.spentCents).toBe(before.spentCents);
    expect(
      run.log.some((entry) =>
        entry.message.includes("original accuracy requirement is not met"),
      ),
    ).toBe(true);
  });

  it("the external lab is one activity day quicker than in-house rework", () => {
    const options = teachingCases[0].events.find(
      (event) => event.id === "calibration-drift",
    )!.options;
    const rework = options.find((option) => option.id === "rework")!;
    const lab = options.find((option) => option.id === "accredited-lab")!;
    expect(
      rework.effects.taskChanges[0].durationDelta -
        lab.effects.taskChanges[0].durationDelta,
    ).toBe(1);
  });

  it("laboratory safety deviations cannot bypass corrective work or an explicit safety approval", () => {
    const events = teachingCases[2].events;
    expect(
      events.find((e) => e.id === "layout-dispute")!.options.map((o) => o.id),
    ).toEqual(["revise", "escalate"]);
    expect(
      events
        .find((e) => e.id === "airflow-nonconformance")!
        .options.map((o) => o.id),
    ).toEqual(["remediate", "booster-fan"]);
    const delivery = events.find((e) => e.id === "equipment-delay")!;
    expect(delivery.description).toContain("5 additional working days");
    expect(delivery.options[0].effects.taskChanges[0].durationDelta).toBe(5);
  });

  it("exposes deterministic changes, concessions and conditional risks without sampling an outcome", () => {
    const project = teachingCases[0];
    const partial = project.events
      .find((e) => e.id === "client-handover")!
      .options.find((o) => o.id === "partial-delivery")!;
    const summary = decisionSummary(project, partial);
    expect(summary.immediate.join(" ")).toContain("-1 working day");
    expect(summary.immediate.join(" ")).toContain("-200");
    expect(summary.immediate.join(" ")).toContain("Customer representative");
    expect(summary.risk?.probability).toBe("25%");
    expect(summary.risk?.timing).toContain("Complete customer acceptance");
    expect(summary.risk?.effects.join(" ")).toContain("+400");
    const rewire = teachingCases[2].events.find((e) => e.id === "rewiring")!
      .options[0];
    const text = effectSummary(teachingCases[2], rewire.effects).join(" ");
    expect(text).toContain("New activity: Rewire the room, 3 working days");
    expect(text).toContain(
      "dependencies replaced by Obtain workstation equipment, Rewire the room",
    );
  });
});

describe("planning and control", () => {
  it("charges overhead once per day and frees the buyer through supplier delay", () => {
    const p = { ...teachingCases[0], overheadCents: 10000 };
    const run = play(p, { "supplier-delay": "wait" });
    const lead = run.project.tasks.find((t) => t.supplierWait)!;
    expect(lead.duration).toBe(9);
    expect(lead.resources).toEqual([]);
    expect(run.activities[lead.id].spentCents).toBe(0);
    expect(
      run.project.tasks
        .filter((t) => t.resources.includes("Buyer"))
        .map((t) => t.duration),
    ).toEqual([1, 1]);
    expect(run.spentCents).toBe(
      play(teachingCases[0], { "supplier-delay": "wait" }).spentCents +
        run.day * 10000,
    );
    expect(report(run).baselineCents).toBe(1040000);
  });
  it("keeps concessions separate from sampled defects and does not simulate a warranty recall", () => {
    const run = play(teachingCases[0], {
      "supplier-delay": "wait",
      "calibration-drift": "accept-tolerance",
      "client-handover": "partial-delivery",
    });
    expect(
      acceptanceChecklist(run).filter(
        (c) => c.status === "Approved concession",
      ),
    ).toHaveLength(2);
    expect(run.escapedDefects).toBe(0);
    expect(run.activities.J.worked).toBe(2);
    expect(report(run).varianceCents).toBe(-20000);
    expect(report(run).budgetVarianceCents).toBe(-120000);
    expect(
      run.log
        .filter((l) => l.impact)
        .reduce((sum, l) => sum + l.impact!.cost, 0),
    ).toBe(-20000);
  });
  it("distinguishes absorbed contention from delay and lets priority change dispatch", () => {
    const start = createRun({ ...teachingCases[0], events: [] }, "2026-03-02");
    const normal = advanceRun(start, 100);
    expect(normal.activities.E.waits?.[0]).toMatchObject({
      holders: ["B"],
      resource: "Engineer",
      days: 3,
      finishGain: 0,
      priorityGain: -3,
      competing: true,
    });
    const preferred = planChange(start, { kind: "priority", target: "E" });
    const changed = advanceRun(preferred, 100);
    expect(changed.activities.E.startDay).toBe(3);
    expect(changed.activities.B.startDay).toBe(6);
    expect(changed.day).toBe(normal.day + 3);
    expect(preferred.log[0].impact?.after).toBe(changed.day);
    const ready = advanceRun(start, 2);
    expect(
      planChange(ready, { kind: "defer", target: "C" }).activities.C.releaseDay,
    ).toBe(4);
    expect(() => planChange(ready, { kind: "defer", target: "B" })).toThrow(
      /delay/,
    );
    expect(() =>
      planChange(normal, { kind: "priority", target: "E" }),
    ).toThrow();
  });
  it("prepaid cover prevents the absence decision without increasing capacity", () => {
    const start = createRun(teachingCases[1], "2026-03-02");
    const reserve = { kind: "reserve", target: "developer-absence" } as const;
    const changed = planChange(start, reserve);
    expect(changed.spentCents).toBe(70000);
    expect(changed.project.resources).toEqual(start.project.resources);
    expect(changed.day).toBe(0);
    expect(advanceRun(changed, 100).pendingEventId).not.toBe(reserve.target);
    expect(() => planChange(changed, reserve)).toThrow();
    expect(forecast(changed).day).toBe(baseline(start.project).day);
  });
});

it("keeps supplier previews speculative and schedules a failed fit before checks", () => {
  const id = "supplier-delay";
  const start = advanceRun(createRun(teachingCases[0], "2026-12-16", 5), 100);
  const original = structuredClone(start);
  for (const [option, day, spentCents] of [
    ["wait", 23, 840000],
    ["expedite", 20, 900000],
    ["substitute", 21, 865000],
  ] as const) {
    const plan = previewDecision(start, option);
    expect([plan.day, plan.spentCents]).toEqual([day, spentCents]);
  }
  expect(start).toEqual(original);
  expect(() => chooseDecision(start, id, "substitute")).toThrow(/approval/);
  const chosen = chooseDecision(start, id, "substitute", true);
  expect(chosen.version).toBe(start.version + 1);
  expect(chosen.day).toBe(start.day);
  expect(chosen.spentCents - start.spentCents).toBe(25000);
  expect(chosen.log.slice(-2).map((l) => l.type)).toEqual(["note", "decision"]);
  expect(chosen.log.at(-2)?.approvedBy).toContain("Nia");
  expect(() => chooseDecision(chosen, id, "substitute", true)).toThrow(
    /pending/,
  );
  expect(chosen.activities["C-fit"]).toBeUndefined();
  const next = advanceRun(chosen, 100);
  expect(next.pendingEventId).toBe("calibration-drift");
  expect(next.activities["C-fit"]).toMatchObject({
    worked: 2,
    startDay: 14,
    finishDay: 15,
  });
  expect(next.activities.G.startDay).toBeNull();
  expect(next.log.filter((l) => l.type === "risk")).toHaveLength(1);
  expect(forecast(next)).toMatchObject({ day: 23, spentCents: 905000 });
});
