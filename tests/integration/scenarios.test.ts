import { expect, it } from "vitest";
import {
  achievement,
  advanceRun,
  seededValue,
  chooseDecision,
  createRun,
  forecast,
  previewDecision,
  teachingCases,
  type RunState,
} from "../../packages/core/src";
import { snapshot, markdown, historyCsv } from "../../apps/web/src/reporting";
import Papa from "papaparse";

for (const project of teachingCases) {
  it(`reconciles every response path for ${project.id}`, () => {
    const expected = project.events.reduce((n, e) => n * e.options.length, 1);
    let reliableWins = 0;
    let overBudget = 0;
    let outcomes = 0;
    function visit(input: RunState, weight = 1): number {
      const run = advanceRun(input, 10000);
      if (run.pendingEventId) {
        const event = project.events.find((e) => e.id === run.pendingEventId)!;
        const before = forecast(run);
        let total = 0;
        for (const option of event.options) {
          const preview = previewDecision(run, option.id);
          const probability = option.risk?.probability ?? 0;
          // Branch on each possible outcome before the engine records the
          // draw. Already committed risks stay queued when the seed changes.
          for (const hit of [false, true]) {
            const chance = hit ? probability : 1 - probability;
            if (!chance) continue;
            let seed = 0;
            while (seededValue(seed, event.id) < probability !== hit) {
              if (++seed > 10000)
                throw Error("No matching seed for " + event.id);
            }
            const next = chooseDecision(
              { ...run, seed },
              event.id,
              option.id,
              true,
            );
            // The committed response must match the preview regardless of
            // the draw. Any realized risk has a separate history entry.
            const decision = next.log.find(
              (l) => l.type === "decision" && l.eventId === event.id,
            );
            expect(decision?.impact).toEqual({
              before: before.day,
              after: preview.day,
              cost: preview.spentCents - before.spentCents,
            });
            total += visit(next, weight * chance);
          }
        }
        return total;
      }
      outcomes++;
      const result = achievement(run);
      if (weight === 1 && result.jointOriginal) reliableWins++;
      if (!result.budget) overBudget += weight;
      expect(run.status).toBe("completed");
      expect(Object.keys(run.decisions)).toHaveLength(project.events.length);
      expect(run.deferredEffects).toEqual([]);
      expect(run.snapshots).toHaveLength(run.day + 1);
      expect(run.snapshots.at(-1)?.spentCents).toBe(run.spentCents);
      for (const task of run.project.tasks) {
        const a = run.activities[task.id];
        expect(a.worked).toBe(task.duration);
        expect(a.finishDay! - a.startDay! + 1).toBe(
          task.duration + (a.pausedDays?.length ?? 0),
        );
        expect(a.spentCents).toBe(task.costCents);
      }
      expect(forecast(run)).toEqual(run);
      const report = snapshot(run, "scenario", outcomes % 2 ? "fr" : "en");
      expect(markdown(report)).not.toMatch(/NaN|undefined|Invalid Date/);
      const csv = Papa.parse(historyCsv(report), { header: true });
      expect(csv.errors).toEqual([]);
      expect(csv.data).toHaveLength(run.log.length);
      return weight;
    }
    const start = createRun(project, project.plannedStartDate ?? "2026-11-25");
    expect(visit(start)).toBeCloseTo(expected);
    // Keep at least two deterministic ways to deliver the original scope.
    // Give each response path equal weight and use its authored risk odds.
    expect(reliableWins).toBeGreaterThanOrEqual(2);
    expect(overBudget / expected).toBeGreaterThan(0.35);
    expect(overBudget / expected).toBeLessThan(0.75);
  }, 60000);
}
