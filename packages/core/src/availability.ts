import type { RunState, Availability, Task, RunLog } from "./model";

export function interval(run: RunState, id: string, day = run.day + 1) {
  const active = run.availability?.filter(
    (a) =>
      a.resource === id &&
      a.start <= day &&
      (a.returnDay === null || day < a.returnDay),
  );
  return active?.find((a) => lost(a) > 0) ?? active?.[0];
}
export function lost(a?: Availability) {
  return a && !a.cover && a.reason !== "remote" && a.reason !== "break"
    ? a.seats
    : 0;
}
export function capacity(run: RunState, id: string, day = run.day + 1) {
  const pool = run.project.resources.find((r) => r.id === id);
  return (pool?.capacity ?? 1) - lost(interval(run, id, day));
}
export function reviewDue(run: RunState) {
  return run.availability?.find(
    (a) => a.returnDay === null && a.start <= run.day && lost(a) > 0,
  );
}
// Continuing assignments have first claim on their original slots. Cover
// replaces missing slots and never increases the size of the resource pool.
function allocateSeats(run: RunState, day: number, held: Set<string>) {
  const usage: Record<string, number> = Object.create(null);
  const paused = new Set(held);
  // An autonomous assignment can keep its own unavailable seat. Never
  // consume a staffed seat for it while an eligible missing seat is free.
  const independent = new Map<string, number>();
  const canContinue = (task: Task, id: string) => {
    const a = interval(run, id, day);
    return (
      task.autonomousAfterStart &&
      a?.policy === "continue" &&
      (independent.get(id) ?? 0) < lost(a)
    );
  };
  for (const task of run.project.tasks) {
    if (held.has(task.id) || run.activities[task.id].status !== "active")
      continue;
    if (
      task.resources.some(
        (id) =>
          (usage[id] ?? 0) >= capacity(run, id, day) && !canContinue(task, id),
      )
    ) {
      paused.add(task.id);
      continue;
    }
    for (const id of task.resources) {
      if (canContinue(task, id))
        independent.set(id, (independent.get(id) ?? 0) + 1);
      else usage[id] = (usage[id] ?? 0) + 1;
    }
  }
  return { usage, paused };
}
export function earliestFinish(
  run: RunState,
  task: Task,
  day: number,
  paused?: ReadonlySet<string>,
) {
  const activity = run.activities[task.id];
  if (activity.finishDay !== null) return activity.finishDay;
  const remaining = task.duration - activity.worked;
  return (
    Math.max(day, activity.startDay ?? day) +
    remaining -
    1 +
    (paused?.has(task.id) ? 1 : 0)
  );
}

// A finish-to-finish link remains binding after both tasks have started.
// If the predecessor loses time, withhold work that would finish too early
// and release its seats. Repeat for chains in any case order.
export function activeAllocation(run: RunState, day = run.day + 1) {
  const held = new Set<string>();
  let allocation = allocateSeats(run, day, held);
  if (!run.availability?.length) return allocation;
  for (;;) {
    const count = held.size;
    for (const task of run.project.tasks) {
      const current = run.activities[task.id];
      if (current.status !== "active" || allocation.paused.has(task.id))
        continue;
      const finish = day + task.duration - current.worked - 1;
      for (const link of task.predecessors) {
        if (link.type !== "FF") continue;
        const prior = run.project.tasks.find((t) => t.id === link.id)!;
        const earliest = earliestFinish(run, prior, day, allocation.paused);
        if (finish < earliest + link.lagDays) held.add(task.id);
      }
    }
    if (held.size === count) return allocation;
    allocation = allocateSeats(run, day, held);
  }
}
export function replayAvailability(run: RunState) {
  return structuredClone(run.availability?.filter((a) => !a.eventId) ?? []);
}

// A return updates the live interval. Earlier evidence must still describe
// what was known at the time, including in saves created before this field.
export function historyInterval(run: RunState, entry: RunLog) {
  if (entry.interval) return entry.interval;
  const resource = entry.parameters?.resource;
  const day = entry.parameters?.start;
  if (entry.messageId === "availability.return")
    return run.availability?.find(
      (a) => !a.eventId && a.resource === resource && a.returnDay === day,
    );
  if (entry.messageId === "availability.set") {
    const original = run.availability?.find(
      (a) => !a.eventId && a.resource === resource && a.start === day,
    );
    if (
      original &&
      run.log.some(
        (l) =>
          l.messageId === "availability.return" &&
          l.parameters?.resource === resource &&
          l.parameters?.start === original.returnDay,
      )
    )
      return { ...original, returnDay: null };
    return original;
  }
  if (entry.type === "decision" && entry.eventId)
    return run.availability?.find((a) => a.eventId === entry.eventId);
}
