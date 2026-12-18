import { activityLabel, dependenciesMet } from "./engine";
import type { RunState, Task } from "./model";
import { capacity, interval, lost } from "./availability";

export function blockers(run: RunState, task: Task) {
  if (activityLabel(run, task) !== "Blocked") return [];
  const waiting = task.predecessors.filter(
    (link) => !dependenciesMet(run, { ...task, predecessors: [link] }),
  );
  if (waiting.length)
    return waiting.map(
      (link) => run.project.tasks.find((t) => t.id === link.id)!.name,
    );
  return task.resources.flatMap((id) => {
    if (lost(interval(run, id))) return [id + " · Unavailable"];
    const occupied = run.project.tasks.filter(
      (t) =>
        t.resources.includes(id) && run.activities[t.id].status === "active",
    );
    return occupied.length >= capacity(run, id)
      ? [id + " assigned to " + occupied.map((t) => t.name).join(", ")]
      : [];
  });
}

export function contenders(run: RunState, task: Task) {
  return run.project.tasks.filter(
    (t) =>
      t.id !== task.id &&
      run.activities[t.id].status === "waiting" &&
      run.activities[t.id].releaseDay <= run.day + 1 &&
      dependenciesMet(run, t) &&
      t.resources.some((id) => task.resources.includes(id)),
  );
}

export type StationChange = {
  id: string;
  label: string;
  day: number;
  reason: string;
};
export function stationChanges(
  before: RunState,
  after: RunState,
): StationChange[] {
  const changes: StationChange[] = [];
  for (const entry of after.log.slice(before.log.length)) {
    if (entry.type !== "risk") continue;
    const event = after.project.events.find((e) => e.id === entry.eventId);
    const selected = event?.options.find(
      (o) => o.id === after.decisions[event.id],
    );
    const id =
      selected?.risk?.effects.addTasks[0]?.id ??
      selected?.risk?.atTaskId ??
      event?.taskId;
    if (id)
      changes.push({
        id,
        label: "Risk realized",
        day: entry.day,
        reason: entry.message,
      });
  }
  for (const task of after.project.tasks) {
    const previousTask = before.project.tasks.find((t) => t.id === task.id);
    const prev = before.activities[task.id],
      now = after.activities[task.id];
    const status = activityLabel(after, task);
    const cause = blockers(after, task).join(", ");
    if (
      prev &&
      previousTask &&
      activityLabel(before, previousTask) === status &&
      blockers(before, previousTask).join(", ") === cause &&
      prev.worked === now.worked
    )
      continue;
    changes.push({
      id: task.id,
      label: status === "Complete" ? "Work complete" : status,
      day: now.finishDay ?? after.day,
      reason: cause
        ? "Waiting for " + cause
        : status === "Working"
          ? now.worked + " of " + task.duration + " working days"
          : task.supplierWait && status === "Waiting"
            ? "Supplier lead time reserves no buyer."
            : "",
    });
  }
  return changes;
}
