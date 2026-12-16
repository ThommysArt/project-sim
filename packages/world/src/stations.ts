import type { RunState } from "../../core/src/model";
import { dependenciesMet, roomName } from "../../core/src/index";
import { rooms } from "../../core/src/model";

export type RoomStatus = "open" | "active" | "locked" | "done";

export interface RoomBoardEntry {
  status: RoomStatus;
  done: number;
  total: number;
  // 0..1 share of the room's activities finished or actively worked.
  fill: number;
}

export function stationTasks(run: RunState) {
  const pending = run.project.events.find(
    (event) => event.id === run.pendingEventId,
  )?.taskId;
  // The world renders one marker per room. A decision takes precedence
  // over other unfinished activities that share the same station.
  return run.project.tasks
    .map((task) => {
      const activity = run.activities[task.id];
      return {
        id: task.id,
        name: task.name,
        room: task.room,
        status: activity.status,
        decision: task.id === pending,
        progress:
          activity.status === "done"
            ? 1
            : task.duration > 0
              ? activity.worked / task.duration
              : 0,
        ready: activity.status !== "done" && dependenciesMet(run, task),
      };
    })
    .sort((a, b) => Number(b.decision) - Number(a.decision));
}

// A room is sealed while every remaining activity in it is still blocked by
// unfinished predecessors, active once any of them can start, and closed once
// all of its activities are done. Rooms without activities stay open.
export function roomStates(run: RunState): Record<string, RoomStatus> {
  const board = roomBoard(run);
  return Object.fromEntries(
    Object.entries(board).map(([name, entry]) => [name, entry.status]),
  );
}

export function roomBoard(run: RunState): Record<string, RoomBoardEntry> {
  const byRoom = new Map<
    string,
    {
      total: number;
      open: number;
      reachable: boolean;
      done: number;
      fill: number;
    }
  >();
  for (const task of run.project.tasks) {
    const name = roomName(task.room);
    const activity = run.activities[task.id];
    const entry = byRoom.get(name) ?? {
      total: 0,
      open: 0,
      reachable: false,
      done: 0,
      fill: 0,
    };
    entry.total++;
    if (activity.status === "done") {
      entry.done++;
      entry.fill++;
    } else {
      entry.open++;
      if (activity.status === "active" || dependenciesMet(run, task))
        entry.reachable = true;
      if (activity.status === "active" && task.duration > 0)
        entry.fill += activity.worked / task.duration;
    }
    byRoom.set(name, entry);
  }
  const board: Record<string, RoomBoardEntry> = {};
  for (const room of rooms) {
    const entry = byRoom.get(room);
    board[room] = {
      status: !entry?.total
        ? "open"
        : entry.open === 0
          ? "done"
          : entry.reachable
            ? "active"
            : "locked",
      done: entry?.done ?? 0,
      total: entry?.total ?? 0,
      fill: entry?.total ? Math.min(1, entry.fill / entry.total) : 0,
    };
  }
  return board;
}
