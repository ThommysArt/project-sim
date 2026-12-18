import { it, expect } from "vitest";
import {
  advanceRun,
  forecast,
  createRun,
  validateCase,
  seededValue,
  capacity,
} from "./index";

it("reconciles daily and batch dispatch across mixed links, partial staffing and working calendars", () => {
  const count = Number(process.env.ASPEN_STRESS_CASES ?? 40);
  for (let seed = 1; seed <= count; seed++) {
    let draw = 0;
    const pick = (max: number) =>
      Math.floor(seededValue(seed, "test/" + draw++) * max);
    const tasks = Array.from({ length: 8 }, (_, i) => ({
      id: String(i),
      name: "Task " + i,
      duration: 1 + pick(5),
      costCents: pick(100000),
      resources: [pick(2) ? "A" : "B"],
      predecessors: i
        ? [
            {
              id: String(pick(i)),
              type: ["SS", "FS", "SF", "FF"][pick(4)],
              lagDays: pick(3),
            },
          ]
        : [],
    })).reverse();
    const project = validateCase({
      id: "case",
      title: "Schedule",
      budgetCents: 1000000,
      deadlineDays: 50,
      currency: "KWD",
      minorPerUnit: 1000,
      overheadCents: 123,
      workingDays: [0, 2, 4, 6],
      tasks,
      resources: ["A", "B"].map((id) => ({ id, name: id, capacity: 2 })),
    });
    const run = createRun(
      project,
      "2028-02-26",
      seed,
      ["A", "B"].map((resource) => ({
        resource,
        start: 2 + pick(4),
        returnDay: 7 + pick(3),
        seats: 1 + pick(2),
        reason: "absence",
        policy: "pause",
        cover: false,
      })),
    );
    const end = advanceRun(run, 100);
    const plan = forecast(run);
    let daily = run;
    while (daily.day < end.day) daily = advanceRun(daily, daily.day + 1);
    const check = (ok: boolean, why: string) => {
      if (!ok) throw Error("Seed " + seed + " " + why);
    };
    check(end.status === "completed", "incomplete");
    expect(end.activities).toEqual(daily.activities);
    expect(end.snapshots).toEqual(plan.snapshots);
    expect(end.spentCents).toBe(
      tasks.reduce((sum, t) => sum + t.costCents, end.day * 123),
    );
    for (const t of tasks) {
      const a = end.activities[t.id];
      const link = t.predecessors[0];
      if (!link) continue;
      const before = end.activities[link.id];
      const lag = link.lagDays;
      const first = link.type[0] === "S" ? before.startDay! : before.finishDay!;
      const second = link.type[1] === "S" ? a.startDay! : a.finishDay!;
      check(
        second >= first + lag + Number(link.type === "FS"),
        link.type + " constraint on " + t.id,
      );
    }
    for (let day = 1; day <= end.day; day++)
      for (const id of ["A", "B"]) {
        const used = tasks.filter((t) => {
          const a = end.activities[t.id];
          return (
            t.resources.includes(id) &&
            a.startDay! <= day &&
            a.finishDay! >= day &&
            !a.pausedDays?.includes(day)
          );
        }).length;
        check(used <= capacity(run, id, day), "over capacity");
      }
  }
}, 120000);
