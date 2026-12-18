import type { RunState, Availability, Task } from "./model";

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
export function activeAllocation(run: RunState, day = run.day + 1) {
  const usage: Record<string, number> = Object.create(null);
  const paused = new Set<string>();
  const continuing = (task: Task) =>
    !!task.autonomousAfterStart &&
    task.resources.some((id) => interval(run, id, day)?.policy === "continue");
  const tasks = run.project.tasks.filter(
    (t) => run.activities[t.id].status === "active",
  );
  if (run.availability?.length)
    tasks.sort((a, b) => Number(continuing(b)) - Number(continuing(a)));
  for (const task of tasks) {
    if (
      task.resources.some(
        (id) =>
          (usage[id] ?? 0) >= capacity(run, id, day) &&
          !(
            task.autonomousAfterStart &&
            interval(run, id, day)?.policy === "continue"
          ),
      )
    ) {
      paused.add(task.id);
    } else for (const id of task.resources) usage[id] = (usage[id] ?? 0) + 1;
  }
  return { usage, paused };
}
export function replayAvailability(run: RunState) {
  return structuredClone(run.availability?.filter((a) => !a.eventId) ?? []);
}
