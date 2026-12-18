import { lazy, Suspense, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import {
  activityLabel,
  type ActivityState,
  type RunState,
  type Task,
} from "@aspen/core";
import "./schedule.css";

const NetworkDiagram = lazy(() => import("./NetworkDiagram"));

export type ChartProps = {
  run: RunState;
  projection: RunState;
  onTask: (task: Task) => void;
};

export function dayRange(a: ActivityState) {
  if (a.startDay === null || a.finishDay === null) return "Unscheduled";
  return a.startDay === a.finishDay
    ? `D${a.startDay}`
    : `D${a.startDay}–D${a.finishDay}`;
}

export function ScheduleChart({
  view,
  ...props
}: ChartProps & { plan: RunState; view: "Gantt chart" | "Network diagram" }) {
  const [zoom, setZoom] = useState(100);
  const workspace = useRef<HTMLDivElement>(null);
  function fitNetwork() {
    const area = workspace.current;
    const diagram = area?.querySelector<HTMLElement>(".network-map");
    if (!area || !diagram) return;
    const scale = Math.min(
      1,
      area.clientWidth / diagram.offsetWidth,
      (window.innerHeight * 0.65) / diagram.offsetHeight,
    );
    setZoom(Math.max(1, Math.floor(scale * 100)));
  }
  const gantt = view === "Gantt chart";
  return (
    <section className="schedule" aria-label={view}>
      <div className="schedule-key">
        <strong>
          {props.run.status === "completed" ? "Actual" : "Forecast"} · Working
          days
        </strong>
        {gantt && <span className="baseline-key">Baseline</span>}
        <span className="waiting">Pending</span>
        <span className="active">In progress</span>
        <span className="done">Complete</span>
        <div>
          {!gantt && <button onClick={fitNetwork}>Fit diagram</button>}
          <button
            aria-label="Zoom out"
            disabled={zoom <= 20}
            onClick={() => setZoom(Math.max(20, zoom - 20))}
          >
            <Minus size={16} />
          </button>
          <button aria-label="Reset zoom" onClick={() => setZoom(100)}>
            {zoom}%
          </button>
          <button
            aria-label="Zoom in"
            disabled={zoom >= 180}
            onClick={() => setZoom(Math.min(180, zoom + 20))}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div
        className="schedule-scroll"
        ref={workspace}
        tabIndex={0}
        role="region"
        aria-label={view + " workspace"}
      >
        {gantt ? (
          <Gantt {...props} zoom={zoom} />
        ) : (
          <Suspense fallback={<p>Drawing dependencies…</p>}>
            <NetworkDiagram {...props} zoom={zoom} />
          </Suspense>
        )}
      </div>
      {!gantt && (
        <p>
          Arrows point from predecessor to successor. Unmarked links are
          finish-to-start. S means start, F means finish, and +/− days indicate
          lag or lead.
        </p>
      )}
    </section>
  );
}

function Gantt({
  run,
  plan,
  projection,
  onTask,
  zoom,
}: ChartProps & { plan: RunState; zoom: number }) {
  const days = Math.max(1, plan.day, projection.day, run.day);
  // Bound the tick count even for long imported schedules.
  const dayWidth = (Math.min(42, 1800 / days) * zoom) / 100;
  const step = Math.ceil((days > 999 ? 52 : 36) / dayWidth);
  const position = (a: ActivityState) => ({
    left: ((a.startDay! - 1) / days) * 100 + "%",
    width: ((a.finishDay! - a.startDay! + 1) / days) * 100 + "%",
  });
  const ticks = Math.ceil(days / step);
  return (
    <div
      className="gantt-grid"
      style={{ minWidth: `calc(var(--name) + ${days * dayWidth}px)` }}
    >
      <div className="gantt-head">
        <strong>
          Activity · {run.day ? "Day " + run.day : "Before start"}
        </strong>
        <div>
          {Array.from({ length: ticks }, (_, i) => (
            <span key={i} style={{ left: ((i * step) / days) * 100 + "%" }}>
              D{i * step + 1}
            </span>
          ))}
        </div>
      </div>
      {run.project.tasks.map((task) => {
        const a = projection.activities[task.id],
          b = plan.activities[task.id];
        const status = activityLabel(run, task);
        const detail = `${task.name} · ${status} · ${dayRange(a)} · ${b ? "Baseline " + dayRange(b) : "Added by decision"}`;
        return (
          <button
            key={task.id}
            title={detail}
            aria-label={detail}
            onClick={() => onTask(task)}
          >
            <span className="gantt-name">
              <strong>{task.name}</strong>
              <small>
                {dayRange(a)} · {status}
              </small>
            </span>
            <span
              className="gantt-track"
              style={{ backgroundSize: (step / days) * 100 + "% 100%" }}
            >
              {b?.startDay != null && b.finishDay !== null && (
                <i className="baseline-key" style={position(b)} />
              )}
              {a.startDay !== null && a.finishDay !== null && (
                <i
                  className={run.activities[task.id].status}
                  style={position(a)}
                />
              )}
              {run.day > 0 && (
                <span
                  className="gantt-now"
                  style={{ left: (run.day / days) * 100 + "%" }}
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
