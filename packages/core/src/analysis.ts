import {
  forecast,
  acceptanceChecklist,
  advanceRun,
  chooseDecision,
  seededValue,
} from "./engine";
import { lost } from "./availability";
import type { RunState } from "./model";

// Each trial changes just one duration. Forecast dispatches against the
// actual calendar, capacity and prior work, without sampling future events.
export function finishDrivers(input: RunState) {
  if (input.status === "completed") return [];
  const run = structuredClone({ ...input, seed: 0, deferredEffects: [] });
  const finish = forecast(run).day;
  const result: string[] = [];
  for (const task of run.project.tasks) {
    if (run.activities[task.id].status === "done") continue;
    task.duration++;
    if (forecast(run).day > finish) result.push(task.id);
    task.duration--;
  }
  return result;
}

export function achievement(run: RunState) {
  const checks = acceptanceChecklist(run);
  const original = checks.every((c) => c.status === "Met");
  const amended = checks.every(
    (c) => c.status === "Met" || c.status === "Approved concession",
  );
  const deadline = run.day <= run.project.deadlineDays;
  const budget = run.spentCents <= run.project.budgetCents;
  return {
    deadline,
    budget,
    original,
    amended,
    jointOriginal: deadline && budget && original,
    jointAmended: deadline && budget && amended,
  };
}
export function wilson(count: number, n: number) {
  const z = 1.959963984540054,
    p = count / n,
    den = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / den;
  return [Math.max(0, mid - half), Math.min(1, mid + half)];
}
export type Assumptions = {
  seed: number;
  samples: number;
  choices: Record<string, string>;
};
export function analysisSnapshot(input: RunState): RunState {
  const snapshot = structuredClone({ ...input, seed: 0, deferredEffects: [] });
  // Older saves did not mark a successful check. A later decision at the
  // same gate proves that the check ran, even if its activity hasn't started.
  const observed = new Set(snapshot.observedRisks);
  for (const event of snapshot.project.events) {
    const option = event.options.find(
      (o) => o.id === snapshot.decisions[event.id],
    );
    const gate = option?.risk?.atTaskId;
    if (!gate || observed.has(event.id)) continue;
    const decision = snapshot.log.findIndex(
      (l) => l.type === "decision" && l.eventId === event.id,
    );
    if (
      decision >= 0 &&
      snapshot.log
        .slice(decision + 1)
        .some(
          (l) =>
            (l.type === "risk" && l.eventId === event.id) ||
            (l.type === "event" &&
              snapshot.project.events.some(
                (e) => e.id === l.eventId && e.taskId === gate,
              )),
        )
    )
      observed.add(event.id);
  }
  snapshot.observedRisks = [...observed];
  if (snapshot.availability?.some((a) => a.returnDay === null && lost(a)))
    throw Error("Confirm the return date before analysis.");
  return snapshot;
}
export function estimate(
  input: RunState,
  { seed, samples, choices }: Assumptions,
) {
  if (
    !Number.isSafeInteger(seed) ||
    !Number.isInteger(samples) ||
    samples < 1 ||
    samples > 10000 ||
    input.status === "completed"
  )
    throw Error("Invalid analysis settings.");
  const base = analysisSnapshot(input);
  const counts = {
    deadline: 0,
    budget: 0,
    original: 0,
    amended: 0,
    jointOriginal: 0,
    jointAmended: 0,
  };
  for (let i = 0; i < samples; i++) {
    let trial = structuredClone(base);
    // Match each event draw across alternative policies, independent of order.
    trial.seed = Math.floor(seededValue(seed, "analysis/" + i) * 4294967296);
    for (const event of trial.project.events) {
      const option = event.options.find(
        (o) => o.id === trial.decisions[event.id],
      );
      const risk = option?.risk;
      if (
        risk?.atTaskId &&
        trial.activities[risk.atTaskId]?.status === "waiting" &&
        !trial.observedRisks?.includes(event.id) &&
        seededValue(trial.seed, event.id) < risk.probability
      ) {
        trial.deferredEffects.push({
          taskId: risk.atTaskId,
          effects: risk.effects,
          eventId: event.id,
          message: risk.description,
        });
      }
    }
    while (trial.status !== "completed") {
      trial = advanceRun(trial, 10000);
      if (!trial.pendingEventId) {
        if (trial.status !== "completed")
          throw Error("The scenario cannot finish.");
        break;
      }
      const id = trial.pendingEventId;
      if (!choices[id])
        throw Error("Select a response for each unresolved event.");
      trial = chooseDecision(trial, id, choices[id], true);
    }
    const result = achievement(trial);
    for (const key of Object.keys(counts) as (keyof typeof counts)[])
      counts[key] += Number(result[key]);
  }
  return counts;
}
