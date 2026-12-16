import {
  roomBoard,
  stationTasks,
  type RoomStatus,
} from "../../../packages/world/src/stations";
import { crewPortraits } from "../../../packages/world/src/crew";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  Map,
  Settings,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  LocateFixed,
  ClipboardList,
  MapPin,
  ChevronUp,
  Home,
} from "lucide-react";
import { type RunState, type Task, money, workingDate } from "@aspen/core";
import { dependenciesMet, linkLabel, roomName } from "@aspen/core";
import { departmentInfo, shipRooms } from "../../../packages/world/src/rooms";
import type { WorldHandle } from "@aspen/world";
import { formatDate, useDialogFocus } from "./ui";
import { MenuHints, useControlHints } from "./ControlHints";
import { audioEnabled, shipAmbience } from "./audio";

export function Ship({
  run,
  onHome,
  onSettings,
  onTask,
  onActivities,
  onCalendar,
  world,
  map,
  onMapChange,
  paused,
  moveSpeed,
}: {
  run: RunState;
  onHome: () => void;
  onSettings: () => void;
  onTask: (task: Task) => void;
  onActivities: () => void;
  onCalendar: () => void;
  world: RefObject<WorldHandle | null>;
  map: boolean;
  onMapChange: (open: boolean) => void;
  paused: boolean;
  moveSpeed: number;
}) {
  const parent = useRef<HTMLDivElement>(null),
    mapDialog = useRef<HTMLDivElement>(null),
    callbacks = useRef({ onTask, run }),
    speedRef = useRef(moveSpeed);
  const taskNames = new globalThis.Map(
    run.project.tasks.map((t) => [t.id, t.name]),
  );
  const hints = useControlHints();
  useDialogFocus(mapDialog, map);
  callbacks.current = { onTask, run };
  const [room, setRoom] = useState("Project Control Center"),
    [ready, setReady] = useState(false),
    [showTasks, setShowTasks] = useState(() => window.innerWidth > 760);
  useEffect(() => {
    let disposed = false;
    import("@aspen/world").then(({ createShip }) => {
      if (disposed || !parent.current) return;
      world.current = createShip(
        parent.current,
        setRoom,
        (id) => {
          const task = callbacks.current.run.project.tasks.find(
            (t) => t.id === id,
          );
          if (task) callbacks.current.onTask(task);
        },
        () => setReady(true),
      );
      world.current?.setSpeed(speedRef.current);
    });
    return () => {
      disposed = true;
      world.current?.destroy();
      world.current = null;
    };
  }, []);
  speedRef.current = moveSpeed;
  useEffect(() => {
    world.current?.setSpeed(moveSpeed);
  }, [moveSpeed, world]);
  const board = roomBoard(run);
  const states = Object.fromEntries(
    Object.entries(board).map(([name, entry]) => [name, entry.status]),
  ) as Record<string, RoomStatus>;
  const roomStatus = states[room] || "open";
  const statusLabel: Record<RoomStatus, string> = {
    open: "",
    active: "In progress",
    locked: "Sealed",
    done: "Complete",
  };
  useEffect(() => {
    if (!ready) return;
    const stations = stationTasks(run);
    world.current?.setTasks(stations);
    world.current?.setRooms(board);
    const alarmTask = stations.find((t) => t.decision);
    world.current?.setAlarm(alarmTask ? alarmTask.room : null);
    const steam = new Set<string>();
    for (const t of run.project.tasks) {
      const activity = run.activities[t.id];
      if (activity.status !== "done" && activity.blockedDays >= 2)
        steam.add(roomName(t.room));
    }
    const sparks = new Set<string>();
    if (run.escapedDefects > 0) {
      let added = 0;
      for (const r of shipRooms) {
        if (added >= 3) break;
        const status = board[r.name]?.status || "open";
        if (status === "active") {
          sparks.add(r.name);
          added++;
        }
      }
    }
    world.current?.setHazards({
      overBudget: run.spentCents > run.project.budgetCents,
      steam: [...steam],
      sparks: [...sparks],
    });
  }, [run, ready, world]);
  useLayoutEffect(
    () => world.current?.setPaused(paused),
    [paused, ready, world],
  );
  useEffect(
    () => world.current?.setStationHint(hints.interact),
    [hints.interact, ready, world],
  );
  useEffect(() => {
    world.current?.setAudio(audioEnabled());
    shipAmbience(!paused && ready);
    return () => shipAmbience(false);
  }, [paused, ready]);
  const complete = run.project.tasks.filter(
    (t) => run.activities[t.id].status === "done",
  ).length;
  const pendingEvent = run.project.events.find(
    (e) => e.id === run.pendingEventId,
  );
  const objective = run.project.tasks.find(
    (t) => run.activities[t.id].status !== "done",
  );
  const dept = departmentInfo(room);
  const date = workingDate(
    run.startDate,
    Math.max(1, run.day),
    run.project.workingDays,
  );
  return (
    <div className="ship-screen" data-ready={ready}>
      <div className="ship-content" inert={map}>
        <div
          ref={parent}
          className="ship-canvas"
          aria-label="Aster Works. Use WASD, arrow keys, or a controller to move. Click the floor to walk. Press E or the bottom face button near a project station."
        />
        {!ready && <div className="ship-loading">Boarding Aster Works…</div>}
        <div className="ship-top">
          <div className="progress-shell">
            <img src={crewPortraits[0]} alt="" />
            <span>Project progress</span>
            <div className="progress-track">
              <i
                style={{
                  width: `${(complete / run.project.tasks.length) * 100}%`,
                }}
              />
            </div>
            <b>
              {complete}/{run.project.tasks.length}
            </b>
          </div>
          <div className="ship-round-controls">
            <button
              onClick={() => onMapChange(true)}
              aria-label="Station map"
              title="Station map"
            >
              <Map />
            </button>
            <button onClick={onSettings} aria-label="Settings">
              <Settings />
            </button>
            <button onClick={onHome} aria-label="Project library">
              <Home />
            </button>
          </div>
        </div>
        <aside className={`ship-tasks ${showTasks ? "" : "collapsed"}`}>
          <button
            className="task-heading"
            aria-expanded={showTasks}
            onClick={() => setShowTasks(!showTasks)}
          >
            <ClipboardList size={20} />
            <span>{run.project.title}</span>
            <ChevronUp size={18} />
          </button>
          {showTasks && (
            <>
              <div className="ship-day">
                {run.day === 0 ? "Ready to begin" : `Working day ${run.day}`} ·{" "}
                {formatDate(date)}
              </div>
              <div className="task-list">
                {run.project.tasks.map((t) => (
                  <button
                    key={t.id}
                    className={run.activities[t.id].status}
                    onClick={() => onTask(t)}
                  >
                    <span className="task-dot" />
                    <span className="task-summary">
                      {t.name}
                      <span className="task-dependencies">
                        {t.predecessors.length
                          ? "Depends on "
                          : "No dependencies"}
                        {t.predecessors
                          .map(
                            (link) =>
                              linkLabel(link, taskNames.get(link.id)) +
                              (run.activities[link.id].status === "done"
                                ? " (complete)"
                                : ""),
                          )
                          .join(", ")}
                      </span>
                    </span>
                    <small>
                      {run.activities[t.id].status === "done"
                        ? "Complete"
                        : !dependenciesMet(run, t)
                          ? "Blocked"
                          : `${run.activities[t.id].worked}/${t.duration}d`}
                    </small>
                  </button>
                ))}
              </div>
              <div className="task-list-foot">
                {money(run.spentCents, run.project.currency)} spent · Time is
                paused
                {run.status !== "completed" && (
                  <>
                    <p>
                      Ready activities start when you continue the calendar.
                    </p>
                    <button className="text-button" onClick={onCalendar}>
                      Open project calendar
                    </button>
                  </>
                )}
                <button className="text-button" onClick={onActivities}>
                  View all {run.project.tasks.length} activities
                </button>
              </div>
            </>
          )}
        </aside>
        <div className="ship-instruction">
          <span>
            <kbd>{hints.move}</kbd> Move
          </span>
          <span>
            <kbd>{hints.interact}</kbd> Use station
          </span>
          <span>
            <kbd>{hints.map}</kbd> Map
          </span>
          <span>
            <kbd>{hints.menu}</kbd> Menu
          </span>
        </div>
        <div className="ship-room" title={dept?.blurb}>
          <MapPin size={18} />
          {room}
          {statusLabel[roomStatus] && (
            <span className={`room-status ${roomStatus}`}>
              {statusLabel[roomStatus]}
            </span>
          )}
        </div>
        <div
          className={`ship-objective ${pendingEvent ? "alert" : ""}`}
          role="status"
        >
          <span>
            {pendingEvent
              ? `Decision required: ${pendingEvent.title}`
              : objective
                ? `Objective: ${objective.name}`
                : "All activities complete"}
          </span>
          {dept && <small>{dept.blurb}</small>}
        </div>
        <div className="touch-pad">
          {[
            [0, -1, ArrowUp],
            [-1, 0, ArrowLeft],
            [0, 1, ArrowDown],
            [1, 0, ArrowRight],
          ].map(([x, y, Icon], i) => {
            const C = Icon as typeof ArrowUp;
            return (
              <button
                key={i}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  world.current?.setDirection(x as number, y as number);
                }}
                onPointerUp={() => world.current?.setDirection(0, 0)}
                onPointerCancel={() => world.current?.setDirection(0, 0)}
                aria-label={
                  ["Move up", "Move left", "Move down", "Move right"][i]
                }
              >
                <C />
              </button>
            );
          })}
        </div>
      </div>
      {map && (
        <div
          ref={mapDialog}
          className="ship-map-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Station map"
          tabIndex={-1}
        >
          <header>
            <h2>Aster Works</h2>
            <button
              className="secondary-button"
              onClick={() => onMapChange(false)}
            >
              Close map
            </button>
          </header>
          <div className="map-image-wrap">
            <div className="map-plan">
              <img
                src="/assets/hq-floor.svg"
                alt="Full layout of the Aster Works headquarters"
              />
              {shipRooms.map((station) => {
                const status = states[station.name] || "open";
                return (
                  <span
                    key={station.name}
                    className={`${room === station.name ? "here" : ""} ${status === "locked" || status === "done" ? "sealed" : ""}`}
                    style={{
                      left: (station.x / 4608) * 100 + "%",
                      top: (station.y / 3072) * 100 + "%",
                    }}
                  >
                    {station.name}
                    {status === "locked" && " · sealed"}
                    {status === "done" && " · done"}
                  </span>
                );
              })}
            </div>
            <div className="map-room-buttons">
              {run.project.tasks
                .filter((t) => run.activities[t.id].status !== "done")
                .map((t, index) => {
                  const locked = states[roomName(t.room)] === "locked";
                  return (
                    <button
                      key={t.id}
                      className={locked ? "locked" : ""}
                      data-controller-start={index === 0 ? "" : undefined}
                      onClick={() => {
                        onMapChange(false);
                        world.current?.locate(t.room);
                      }}
                    >
                      <LocateFixed size={15} />
                      {roomName(t.room)} · {t.name}
                      {locked ? " (sealed)" : ""}
                    </button>
                  );
                })}
            </div>
          </div>
          <p>
            Choose an activity to walk to its station. Project time stays
            paused.
          </p>
          <MenuHints />
        </div>
      )}
    </div>
  );
}
