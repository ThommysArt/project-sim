import { crewPortraits } from "../../../packages/world/src/crew";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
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
import { roomName } from "@aspen/core";
import { shipRooms } from "../../../packages/world/src/rooms";
import type { WorldHandle } from "@aspen/world";
import type { ControllerSettings } from "../../../packages/world/src/controller";
import { formatDate } from "./ui";
import { audioEnabled, shipAmbience } from "./audio";

export function Ship({
  run,
  onCalendar,
  onHome,
  onSettings,
  onTask,
  controller,
  paused,
}: {
  run: RunState;
  onCalendar: () => void;
  onHome: () => void;
  onSettings: () => void;
  onTask: (task: Task) => void;
  controller: ControllerSettings;
  paused: boolean;
}) {
  const parent = useRef<HTMLDivElement>(null),
    world = useRef<WorldHandle | null>(null),
    readyRef = useRef(false),
    callbacks = useRef({ onTask, run });
  callbacks.current = { onTask, run };
  const [room, setRoom] = useState("Commons"),
    [ready, setReady] = useState(false),
    [map, setMap] = useState(false),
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
        () => {
          readyRef.current = true;
          setReady(true);
          world.current?.setTasks(
            callbacks.current.run.project.tasks.map((t) => ({
              ...t,
              status: callbacks.current.run.activities[t.id].status,
            })),
          );
        },
      );
    });
    return () => {
      disposed = true;
      world.current?.destroy();
      world.current = null;
      readyRef.current = false;
    };
  }, []);
  useEffect(() => {
    if (ready)
      world.current?.setTasks(
        run.project.tasks.map((t) => ({
          ...t,
          status: run.activities[t.id].status,
        })),
      );
  }, [run, ready]);
  useEffect(
    () => world.current?.setPaused(paused || map),
    [paused, map, ready],
  );
  useEffect(() => world.current?.setController(controller), [controller, ready]);
  useEffect(() => {
    world.current?.setAudio(audioEnabled());
    shipAmbience(!paused && ready);
    return () => shipAmbience(false);
  }, [paused, ready]);
  const complete = run.project.tasks.filter(
    (t) => run.activities[t.id].status === "done",
  ).length;
  const date = workingDate(
    run.startDate,
    Math.max(1, run.day),
    run.project.workingDays,
  );
  return (
    <div className="ship-screen" data-ready={ready}>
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
            onClick={() => setMap(true)}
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
                  <span>{t.name}</span>
                  <small>
                    {run.activities[t.id].status === "done"
                      ? "Complete"
                      : `${run.activities[t.id].worked}/${t.duration}d`}
                  </small>
                </button>
              ))}
            </div>
            <div className="task-list-foot">
              {money(run.spentCents, run.project.currency)} spent · Time is
              paused
            </div>
          </>
        )}
      </aside>
      <div className="ship-instruction">
        <kbd>W A S D</kbd>
        <span>Move</span>
        <kbd>E</kbd>
        <span>Use station</span>
        <span className="click-tip">Click the floor to walk</span>
      </div>
      <div className="ship-room">
        <MapPin size={18} />
        {room}
      </div>
      <div className="ship-use">
        <span>Advance project time</span>
        <button onClick={onCalendar} className="use-button">
          <CalendarDays />
          <strong>CALENDAR</strong>
        </button>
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
      {map && (
        <div className="ship-map-overlay">
          <header>
            <h2>Aster Works</h2>
            <button className="secondary-button" onClick={() => setMap(false)}>
              Close map
            </button>
          </header>
          <div className="map-image-wrap">
            <div className="map-plan">
              <img
                src="/assets/station.webp"
                alt="Full layout of Aster Works"
              />
              {shipRooms.map((station) => (
                <span
                  key={station.name}
                  className={room === station.name ? "here" : ""}
                  style={{
                    left: (station.x / 4608) * 100 + "%",
                    top: (station.y / 3072) * 100 + "%",
                  }}
                >
                  {station.name}
                </span>
              ))}
            </div>
            <div className="map-room-buttons">
              {run.project.tasks
                .filter((t) => run.activities[t.id].status !== "done")
                .map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setMap(false);
                      world.current?.locate(t.room);
                    }}
                  >
                    <LocateFixed size={15} />
                    {roomName(t.room)} · {t.name}
                  </button>
                ))}
            </div>
          </div>
          <p>
            Choose an activity to walk to its station. Project time stays
            paused.
          </p>
        </div>
      )}
    </div>
  );
}
