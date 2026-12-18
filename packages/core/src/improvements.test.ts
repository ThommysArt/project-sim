import { it, expect } from "vitest";
import {
  historyMessage,
  localizedCharter,
  scheduleText,
} from "../../../apps/web/src/locale";
import fr from "../../../apps/web/src/cases.fr.json";
import {
  checkBaseCurrency,
  seededValue,
  currencies,
  currencyScale,
  minorUnits,
  money,
  teachingCases,
  achievement,
  validateCase,
  createRun,
  advanceRun,
  planChange,
  forecast,
  capacity,
  estimate,
  wilson,
  chooseDecision,
  replayAvailability,
  analysisSnapshot,
} from "./index";
const task = {
  id: "A",
  name: "Design",
  duration: 3,
  costCents: 300,
  resources: ["R"],
};
const project = validateCase({
  id: "case",
  title: "Test",
  currency: "EUR",
  deadlineDays: 3,
  budgetCents: 600,
  resources: [{ id: "R", name: "Staff", capacity: 2 }],
  tasks: [task, { ...task, id: "B" }],
});
const start = createRun(project, "2026-01-05");
it("keeps every two-decimal currency and signed variance across a case round trip", () => {
  for (const currency of currencies.filter((c) => currencyScale(c) === 100)) {
    const edited = { ...project, currency, budgetCents: minorUnits(1.005) };
    const restored = validateCase(JSON.parse(JSON.stringify(edited)));
    expect(restored.currency).toBe(currency);
    expect(restored.budgetCents).toBe(101);
    expect(minorUnits(-1.005)).toBe(-101);
    expect(money(-123456, currency, "fr-FR")).toMatch(/-1\s234,56/);
    expect(money(-123456, currency, "en-GB")).toContain("1,234.56");
  }
});
it("covers the authored narratives of every built-in case", () => {
  function check(value: unknown) {
    if (!value || typeof value !== "object") return;
    for (const [key, item] of Object.entries(value)) {
      if (
        item &&
        typeof item === "string" &&
        [
          "title",
          "description",
          "criterion",
          "note",
          "name",
          "sector",
          "category",
          "approver",
        ].includes(key)
      )
        expect(fr).toHaveProperty([item]);
      else check(item);
    }
  }
  for (const c of teachingCases) {
    check(c);
    for (const assumption of c.assumptions)
      expect(fr).toHaveProperty([assumption]);
  }
});
it("separates approved concessions and never reads the hidden supplier outcome", () => {
  const pending = advanceRun(
    createRun(teachingCases[0], start.startDate, 5),
    100,
  );
  const selected = chooseDecision(
    pending,
    "supplier-delay",
    "substitute",
    true,
  );
  const assumptions = {
    seed: 1,
    samples: 25,
    choices: { "calibration-drift": "rework", "client-handover": "hold-date" },
  };
  expect(estimate(selected, assumptions)).toEqual(
    estimate({ ...selected, seed: 42, deferredEffects: [] }, assumptions),
  );
  expect(analysisSnapshot(selected).deferredEffects).toEqual([]);
  let run = advanceRun(selected, 100);
  while (run.pendingEventId)
    run = advanceRun(
      chooseDecision(
        run,
        run.pendingEventId,
        assumptions.choices[
          run.pendingEventId as keyof typeof assumptions.choices
        ],
      ),
      100,
    );
  expect(achievement(run)).toMatchObject({ original: false, amended: true });
});
const absence = {
  resource: "R",
  start: 2,
  seats: 1,
  returnDay: 4,
  reason: "absence",
  policy: "pause",
  cover: false,
} as const;
const action = {
  kind: "availability",
  target: "R",
  interval: absence,
} as const;
it("pauses only excess assignments, preserves effort, cost and FS gates", () => {
  const run = planChange(start, action);
  const d3 = advanceRun(run, 3);
  expect(d3.activities.B.worked).toBe(1);
  expect(d3.spentCents).toBe(400);
  expect(capacity(d3, "R")).toBe(2);
  expect(forecast(run).day).toBe(5);
  expect(forecast(run).spentCents).toBe(600);
  expect(
    forecast(createRun(project, start.startDate, 42, replayAvailability(d3)))
      .day,
  ).toBe(5);
  const gated = createRun(
    {
      ...project,
      tasks: [
        project.tasks[0],
        {
          ...project.tasks[1],
          predecessors: [{ id: "A", type: "FS", lagDays: 0 }],
        },
      ],
    },
    start.startDate,
  );
  expect(
    forecast(
      planChange(gated, { ...action, interval: { ...absence, seats: 2 } }),
    ).activities.B.startDay,
  ).toBe(6);
});
it("blocks unavailable starts until explicit review and caps cover", () => {
  const open = planChange(start, {
    ...action,
    interval: { ...absence, seats: 2, start: 1, returnDay: null },
  });
  const held = advanceRun(open, 50);
  expect(held.day).toBe(1);
  expect(held.activities.A.worked).toBe(0);
  expect(
    advanceRun(planChange(held, { kind: "return", target: "R" }), 50).day,
  ).toBe(4);
  expect(() => analysisSnapshot(open)).toThrow();
  expect(() =>
    planChange(start, {
      ...action,
      interval: { ...absence, policy: "continue" },
    }),
  ).toThrow(/independent/);
  const independent = createRun(
    {
      ...project,
      tasks: project.tasks.map((t) => ({ ...t, autonomousAfterStart: true })),
    },
    start.startDate,
  );
  expect(
    forecast(
      planChange(independent, {
        ...action,
        interval: { ...absence, policy: "continue" },
      }),
    ).day,
  ).toBe(3);
  for (const interval of [
    { ...absence, cover: true },
    { ...absence, reason: "remote" as const },
    { ...absence, reason: "break" as const },
  ]) {
    const run = planChange(start, { ...action, interval });
    expect(forecast(run).day).toBe(3);
    expect(capacity(run, "R", 2)).toBeLessThanOrEqual(2);
  }
});
const policy = { seed: 94, samples: 10, choices: { e: "risk" } };
it("checks deterministic endpoints and Wilson coverage", () => {
  expect(estimate(start, policy).jointOriginal).toBe(10);
  expect(estimate(planChange(start, action), policy).jointOriginal).toBe(0);
  const [low, high] = wilson(50, 100);
  expect(low).toBeCloseTo(0.404, 3);
  expect(high).toBeCloseTo(0.596, 3);
});
it("uses the same trials for coupled cost and delay, without hidden draws", () => {
  const option = {
    id: "risk",
    title: "Option",
    description: "",
    effects: {},
    risk: {
      probability: 0.3,
      description: "Cost and delay",
      effects: {
        immediateCostCents: 1,
        taskChanges: [{ taskId: "A", durationDelta: 1 }],
      },
    },
  };
  const p = validateCase({
    ...project,
    events: [
      {
        id: "e",
        title: "Event",
        taskId: "A",
        category: "Risk",
        description: "",
        options: [option, { ...option, id: "other" }],
      },
    ],
  });
  const run = advanceRun(createRun(p, start.startDate), 10);
  const snapshot = structuredClone(run);
  const results = estimate(run, { ...policy, samples: 1000 });
  expect(results.deadline).toBe(results.budget);
  expect(results.jointOriginal).toBe(results.deadline);
  expect(results.deadline / 1000).toBeCloseTo(0.7, 1);
  expect(estimate({ ...run, seed: 1234 }, policy)).toEqual(
    estimate(run, policy),
  );
  expect(run).toEqual(snapshot);
  const resolved = chooseDecision(run, "e", "risk");
  expect(estimate(resolved, policy).deadline).toBe(
    resolved.spentCents ? 0 : 10,
  );
});
it("preserves legacy hundredths and protects the denomination and scale", () => {
  for (const code of ["JPY", "KWD", "XAF", "BRL", "CNY", "ZAR", "CLF"]) {
    checkBaseCurrency(code);
    const legacy = { ...project, currency: code };
    expect(money(12345, legacy, "en-GB")).toContain("123.45");
    if (currencyScale(code) !== 100)
      expect(() =>
        checkBaseCurrency(
          { ...legacy, minorPerUnit: currencyScale(code) },
          legacy,
        ),
      ).toThrow(/cannot be changed/);
  }
  expect(() => checkBaseCurrency("ZZZ")).toThrow(/Unsupported/);
  checkBaseCurrency("ZZZ", "ZZZ");
  expect(() => validateCase({ ...project, minorPerUnit: 1 })).toThrow(/scale/);
  expect(() => checkBaseCurrency("CAD", "GBP")).toThrow(/cannot be changed/);
});
it("renders complete activity sentences and charters for every teaching case", () => {
  const names = [
    "Valider les exigences et les contrôles de réception",
    "Auditer les données et définir les critères de réception",
    "Relever les dimensions de la salle",
  ];
  teachingCases.forEach((c, i) => {
    const run = advanceRun(createRun(c, start.startDate), 1);
    const first = run.log.find((l) => l.type === "start")!;
    expect(historyMessage(run, first, "fr")).toBe(
      "Début de l’activité « " + names[i] + " ».",
    );
    expect(localizedCharter(run, "fr")).toContain("- " + names[i]);
    expect(localizedCharter(run, "fr")).not.toContain("working days");
  });
  expect(scheduleText("deadline.margin", 1, "fr")).toBe(
    "1 jour ouvré d’avance",
  );
  expect(scheduleText("deadline.margin", -2, "fr")).toBe(
    "2 jours ouvrés de retard",
  );
  expect(
    localizedCharter(
      createRun({ ...project, title: "Design electronics" }, start.startDate),
      "fr",
    ),
  ).toContain("BROUILLON · Charte du projet — Design electronics");
});
it("holds cleared and realized deferred checks fixed at a waiting decision gate", () => {
  for (const seed of [
    5,
    Array.from({ length: 100 }, (_, i) => i + 1).find(
      (n) => seededValue(n, "supplier-delay") >= 0.2,
    )!,
  ]) {
    const selected = chooseDecision(
      advanceRun(createRun(teachingCases[0], start.startDate, seed), 100),
      "supplier-delay",
      "substitute",
      true,
    );
    const run = advanceRun(selected, 100);
    expect(run.pendingEventId).toBe("calibration-drift");
    expect(run.observedRisks).toContain("supplier-delay");
    const legacy = { ...run, observedRisks: undefined };
    expect(analysisSnapshot(legacy).observedRisks).toContain("supplier-delay");
    expect(run.activities.G.status).toBe("waiting");
    expect(run.log.some((l) => l.type === "risk")).toBe(seed === 5);
    const settings = {
      seed: 71,
      samples: 5,
      choices: {
        "calibration-drift": "rework",
        "client-handover": "hold-date",
      },
    };
    const result = estimate(run, settings);
    expect(estimate(legacy, settings)).toEqual(result);
    expect(result.deadline === 0 || result.deadline === settings.samples).toBe(
      true,
    );
    expect(result.budget === 0 || result.budget === settings.samples).toBe(
      true,
    );
    expect(result.original).toBe(0);
    expect(result.amended).toBe(settings.samples);
    expect(
      estimate(
        { ...run, seed: 123, deferredEffects: selected.deferredEffects },
        settings,
      ),
    ).toEqual(result);
    expect(estimate(run, { ...settings, seed: 80 })).toEqual(result);
  }
});
it("recomputes probabilities for mid-run unavailability, cover and return", () => {
  const dayOne = advanceRun(start, 1);
  const paused = planChange(dayOne, action);
  expect(estimate(paused, policy).jointOriginal).toBe(0);
  expect(
    estimate(
      planChange(dayOne, { ...action, interval: { ...absence, cover: true } }),
      policy,
    ).jointOriginal,
  ).toBe(10);
  expect(estimate(advanceRun(paused, 3), policy).jointOriginal).toBe(0);
  expect(estimate(dayOne, policy).jointOriginal).toBe(10);
});

it.each(["SS", "FF", "SF", "FS"] as const)(
  "checks %s same-day decisions before committing any starts",
  (type) => {
    const p = validateCase({
      ...project,
      tasks: [
        {
          ...task,
          id: "B",
          predecessors: [{ id: "A", type, lagDays: type === "FS" ? -3 : 0 }],
        },
        task,
      ],
      events: [
        {
          id: "gate",
          taskId: "B",
          category: "Change",
          title: "Check",
          description: "",
          options: ["one", "two"].map((id) => ({
            id,
            title: id,
            description: "",
            effects: { immediateCostCents: 100 },
          })),
        },
      ],
    });
    const run = createRun(p, start.startDate);
    const gate = advanceRun(run, 10);
    expect(gate.pendingEventId).toBe("gate");
    expect(gate.day).toBe(0);
    expect(gate.activities).toEqual(run.activities);
    expect(gate.log.map((l) => l.type)).toEqual(["event"]);
    expect(estimate(run, { ...policy, choices: { gate: "one" } }).budget).toBe(
      0,
    );
    const end = advanceRun(chooseDecision(gate, "gate", "one"), 10);
    expect(end.day).toBe(3);
    expect(end.spentCents).toBe(700);
    expect(end.log.filter((l) => l.type === "start")).toHaveLength(2);
  },
);

it("checks a deferred risk unlocked by a same-day start exactly once", () => {
  const p = validateCase({
    ...project,
    tasks: [
      task,
      { ...task, id: "B", predecessors: [{ id: "A", type: "SS", lagDays: 0 }] },
    ],
    events: [
      {
        id: "e",
        taskId: "A",
        title: "Risk",
        category: "Risk",
        description: "",
        options: ["risk", "other"].map((id) => ({
          id,
          title: id,
          description: "",
          effects: {},
          risk: {
            atTaskId: "B",
            probability: 1,
            description: "Delay",
            effects: {
              immediateCostCents: 100,
              taskChanges: [{ taskId: "B", waitDays: 1 }],
            },
          },
        })),
      },
    ],
  });
  const selected = chooseDecision(
    advanceRun(createRun(p, start.startDate), 10),
    "e",
    "risk",
  );
  expect(estimate(selected, policy).budget).toBe(0);
  const end = advanceRun(selected, 10);
  expect(end.activities.B.startDay).toBe(2);
  expect(end.spentCents).toBe(700);
  expect(end.observedRisks).toEqual(["e"]);
  expect(end.deferredEffects).toEqual([]);
  expect(end.log.filter((l) => l.type === "risk")).toHaveLength(1);
});

it("uses missing seats for independent work before consuming staffed seats", () => {
  const run = createRun(
    {
      ...project,
      tasks: [
        { ...project.tasks[0], autonomousAfterStart: true },
        project.tasks[1],
      ],
    },
    start.startDate,
  );
  const planned = planChange(run, {
    ...action,
    interval: { ...absence, policy: "continue" },
  });
  expect(forecast(planned).day).toBe(3);
});

it("resolves upstream decisions first even when the downstream event is listed first", () => {
  const p = validateCase({
    ...project,
    tasks: [
      task,
      { ...task, id: "B", predecessors: [{ id: "A", type: "SS", lagDays: 0 }] },
    ],
    events: ["B", "A"].map((id) => ({
      id,
      taskId: id,
      title: id,
      category: "Schedule",
      description: "",
      options: ["wait", "start"].map((option) => ({
        id: option,
        title: option,
        description: "",
        effects: {
          taskChanges: [{ taskId: id, waitDays: option === "wait" ? 2 : 0 }],
        },
      })),
    })),
  });
  const first = advanceRun(createRun(p, start.startDate), 10);
  expect(first.pendingEventId).toBe("A");
  const second = advanceRun(chooseDecision(first, "A", "wait"), 10);
  expect(second.pendingEventId).toBe("B");
  expect(second.day).toBe(2);
  expect(second.activities.A.startDay).toBeNull();
});

it("keeps finish-to-finish successors behind an interrupted predecessor without charging paused work", () => {
  const linked = validateCase({
    ...project,
    tasks: [
      {
        ...task,
        id: "C",
        resources: [],
        predecessors: [{ id: "B", type: "FF", lagDays: 0 }],
      },
      {
        ...task,
        id: "B",
        resources: [],
        predecessors: [{ id: "A", type: "FF", lagDays: 0 }],
      },
      task,
      {
        ...task,
        id: "D",
        duration: 1,
        resources: [],
        predecessors: [{ id: "A", type: "FF", lagDays: 0 }],
      },
    ],
  });
  const dayOne = advanceRun(createRun(linked, start.startDate), 1);
  const interrupted = planChange(dayOne, {
    ...action,
    interval: { ...absence, seats: 2 },
  });
  const end = advanceRun(interrupted, 20);
  expect(end.activities.A.finishDay).toBe(5);
  for (const id of ["B", "C", "D"])
    expect(end.activities[id].finishDay).toBe(5);
  expect(end.activities.D.startDay).toBe(5);
  expect(end.spentCents).toBe(1200);
  expect(forecast(interrupted).activities).toEqual(end.activities);
});
