import type { RunState } from "../../core/src/model";

export function stationTasks(run: RunState) {
  const pending = run.project.events.find(
    (event) => event.id === run.pendingEventId,
  )?.taskId;
  // The world renders one marker per room. A decision takes precedence
  // over other unfinished activities that share the same station.
  return run.project.tasks
    .map((task) => ({
      id: task.id,
      name: task.name,
      room: task.room,
      status: run.activities[task.id].status,
      decision: task.id === pending,
    }))
    .sort((a, b) => Number(b.decision) - Number(a.decision));
}
