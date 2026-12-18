import type { RunState, Task } from "../../core/src/model";
import {
  activityLabel,
  dependenciesMet,
  roomName,
  capacity,
  interval,
  lost,
} from "../../core/src/index";
import { stationZone, zones, type Zone } from "./office";
import { teachingCases } from "../../core/src/cases";
import { rooms } from "../../core/src/model";

export type RoomStatus = "open" | "active" | "locked" | "done";

export interface RoomBoardEntry {
  status: RoomStatus;
  done: number;
  total: number;
  // 0..1 share of the room's activities finished or actively worked.
  fill: number;
}

const decisionRooms = new Map<string, Task["room"]>([
  ["Resources", "Human Resources"],
  ["Client", "Client Meeting Room"],
  ["Supply chain", "Finance & Resources"],
  ["Quality", "Engineering & Innovation Lab"],
  ["Performance", "Engineering & Innovation Lab"],
  ["Security", "Engineering & Innovation Lab"],
  ["Site conditions", "Engineering & Innovation Lab"],
]);

export type Layout = Partial<
  Record<Zone, { label: string; seats: number; reserved: boolean }>
>;
// Use canonical room assignments, never translated job titles, as capabilities.
export function officeLayout(run: RunState) {
  const project = run.original;
  const layout: Layout = {
    lobby: {
      label:
        project.origin === "imported"
          ? "Project Control Center · General work area"
          : "Project Control Center",
      seats: 1,
      reserved: false,
    },
  };
  function include(room: string, reserved = false) {
    const zone = stationZone(room) ?? "lobby";
    if (layout[zone]) return;
    const labels: Partial<Record<Zone, string>> = {
      it:
        project.id === "service-migration"
          ? "Platform & security"
          : project.id === "laboratory-installation"
            ? "Site engineering"
            : "Engineering",
      dev:
        project.id === "sensor-prototype"
          ? "Firmware"
          : project.id === "service-migration"
            ? "Development"
            : "General work area",
      legal: "Procurement",
      client: "Customer contact",
      hr: "Training & people",
      exec: "Approval",
    };
    const assigned = new Set(
      project.tasks
        .filter((t) => stationZone(t.room) === zone)
        .flatMap((t) => t.resources),
    );
    const seats = project.resources
      .filter((r) => assigned.has(r.id))
      .reduce((n, r) => n + r.capacity, 0);
    layout[zone] = {
      label: reserved ? "Reserved" : (labels[zone] ?? zones[zone][4]),
      seats: Math.max(1, seats),
      reserved,
    };
  }
  for (const task of project.tasks)
    include(stationRoom({ ...run, project, pendingEventId: null }, task));
  for (const e of project.events) {
    if (e.criterion || e.options.some((o) => o.effects.acceptanceChange))
      include("Client Meeting Room");
    const room = decisionRooms.get(e.category);
    if (room) include(room, true);
    for (const o of e.options)
      for (const t of [
        ...o.effects.addTasks,
        ...(o.risk?.effects.addTasks ?? []),
      ])
        include(t.room, true);
  }
  return layout;
}

// A decision belongs to the team that can resolve it. Once resolved, the
// activity returns to its normal station without changing the saved plan.
export function stationRoom(run: RunState, task: Task) {
  const event = run.project.events.find(
    (e) => e.id === run.pendingEventId && e.taskId === task.id,
  );
  const decisionRoom = event && decisionRooms.get(event.category);
  if (decisionRoom) return decisionRoom;
  // Older teaching runs contain the previous office layout. Always respect
  // explicit stations on imported and authored activities.
  if (run.project.origin === "teaching") {
    const current = teachingCases.find((c) => c.id === run.project.id);
    const activity = current?.tasks.find(
      (t) => t.id === task.id && t.name === task.name,
    );
    if (activity) return activity.room;
  }
  return roomName(task.room);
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
      const affected =
        task.resources.find((id) => lost(interval(run, id))) ??
        task.resources.find((id) => interval(run, id));
      const a = affected ? interval(run, affected) : undefined;
      const available = affected ? capacity(run, affected) : 0;
      const badge =
        a && activity.status !== "done"
          ? a.cover
            ? "✓ Cover"
            : a.reason === "remote"
              ? "⌂ Remote"
              : a.reason === "break"
                ? "☕ Break"
                : available
                  ? "◐ " +
                    available +
                    "/" +
                    run.project.resources.find((r) => r.id === affected)!
                      .capacity
                  : "⊘ Unavailable"
          : undefined;
      return {
        resources: task.resources.map((id) => ({
          id,
          capacity: run.project.resources.find((r) => r.id === id)!.capacity,
          remaining: capacity(run, id),
        })),
        badge,
        empty:
          !!badge &&
          ((!!lost(a) && !available) ||
            ((a?.reason === "remote" || a?.reason === "break") &&
              a.seats ===
                run.project.resources.find((r) => r.id === affected)
                  ?.capacity)),
        id: task.id,
        name: task.name,
        room: stationRoom(run, task),
        status: activity.status,
        stationLabel:
          run.project.origin === "teaching"
            ? activityLabel(run, task)
            : undefined,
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
    const name = stationRoom(run, task);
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
