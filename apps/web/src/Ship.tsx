import { Board } from "./Operations";
import { translate } from "./locale";
import { baseline, type StationChange } from "@aspen/core";
import {
  SupplierConversation,
  SupplierOutcome,
  supplierCase,
  roles,
  type Contact,
} from "./Supplier";
import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  Settings,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Pause,
  Network,
  UserRoundPlus,
  ChartNoAxesCombined,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Check,
  LockKeyhole,
  X,
  TriangleAlert,
  MapPin,
  Play,
  MessagesSquare,
  Clock3,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Map,
} from "lucide-react";
import {
  type RunState,
  type Task,
  activityLabel,
  dependenciesMet,
  forecast,
  linkLabel,
  money,
} from "@aspen/core";
import {
  stationTasks,
  officeLayout,
  stationRoom,
  roomStates,
} from "../../../packages/world/src/stations";
import {
  crises,
  newOffice,
  officeReducer,
  productivity,
  restoreOffice,
  type Office,
} from "../../../packages/world/src/crises";
import {
  zones,
  zoneIds,
  stationZone,
  lead,
  type Zone,
  type Person,
} from "../../../packages/world/src/office";
import type { WorldHandle } from "@aspen/world";
import { useDialogFocus } from "./ui";
import { MenuHints, useControlHints } from "./ControlHints";
import {
  audioEnabled,
  setAudioEnabled,
  shipAmbience,
  playSound,
} from "./audio";
export type OfficePanel = null | "stats" | { person: Person };
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const timer = (n: number) =>
  n ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0") : "Overdue";
function loadOffice(key: string): Office {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return restoreOffice(JSON.parse(saved));
  } catch {
    /* An unavailable storage area should still allow an in-memory shift. */
  }
  return newOffice();
}
interface Props {
  inspection?: Zone;
  changes: StationChange[];
  highlighted: boolean;
  approval: boolean;
  onDecision: () => void;
  onReview: () => void;
  run: RunState;
  saveKey: string;
  panel: OfficePanel;
  onPanel: (p: OfficePanel) => void;
  selectedResponse: string;
  onSupplier: (contact: Contact) => void;
  onPause: () => void;
  onHome: () => void;
  onSettings: () => void;
  onTask: (t: Task) => void;
  onActivities: () => void;
  onResources: () => void;
  onBudget: () => void;
  onCalendar: () => void;
  world: RefObject<WorldHandle | null>;
  map: boolean;
  onMapChange: (open: boolean) => void;
  paused: boolean;
  moveSpeed: number;
  minorIssues: 0 | 1 | 2 | 4;
}
export function Ship({
  inspection,
  changes,
  highlighted,
  approval,
  onDecision,
  onReview,
  run,
  saveKey,
  panel,
  onPanel,
  selectedResponse,
  onSupplier,
  onPause,
  onHome,
  onSettings,
  onTask,
  onActivities,
  onResources,
  onBudget,
  onCalendar,
  world,
  map,
  onMapChange,
  paused,
  moveSpeed,
  minorIssues,
}: Props) {
  const [savedOffice, dispatch] = useReducer(
    (state: Office, action: Parameters<typeof officeReducer>[1]) => {
      if (!state.upgrades.length) return officeReducer(state, action);
      // Preserve the saved list without granting legacy clock or morale bonuses.
      return {
        ...officeReducer({ ...state, upgrades: [] }, action),
        upgrades: state.upgrades,
      };
    },
    saveKey,
    loadOffice,
  );
  const shiftsEnabled = !!minorIssues && run.status !== "completed";
  // Keep old local saves intact, but leave retired upgrades out of play.
  const office = useMemo(
    () => (shiftsEnabled ? { ...savedOffice, upgrades: [] } : newOffice()),
    [savedOffice, shiftsEnabled],
  );
  const [ready, setReady] = useState(false),
    [unavailable, setUnavailable] = useState(false);
  const [room, setRoom] = useState("Project Control Center"),
    [expanded, setExpanded] = useState(() => window.innerWidth > 760);
  const [sound, setSound] = useState(audioEnabled),
    [full, setFull] = useState(false);
  const [showTasks, setShowTasks] = useState(false),
    [advice, setAdvice] = useState(false);
  const parent = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDivElement>(null);
  const hints = useControlHints();
  const person =
    panel && typeof panel === "object" && "person" in panel
      ? panel.person
      : null;
  const incident = office.active.find(
    (c) => crises[c.id].zone === person?.zone,
  );

  const departmentTasks = person
    ? run.project.tasks.filter(
        (t) => stationZone(stationRoom(run, t)) === person.zone,
      )
    : [];
  const pending = run.project.events.find((e) => e.id === run.pendingEventId);
  const contact =
    person && Object.hasOwn(roles, person.zone)
      ? (person.zone as Contact)
      : null;
  const consulting =
    contact && supplierCase(run) && pending?.id === "supplier-delay";
  const reviewing =
    contact === "lobby" &&
    supplierCase(run) &&
    !!run.decisions["supplier-delay"];
  const related =
    departmentTasks.find((t) => t.id === pending?.taskId) ??
    departmentTasks.find((t) => run.activities[t.id].status === "active") ??
    departmentTasks.find(
      (t) => run.activities[t.id].status !== "done" && dependenciesMet(run, t),
    ) ??
    departmentTasks.find((t) => run.activities[t.id].status !== "done");
  const major = !!pending && pending.taskId === related?.id;
  const crisis = !major && incident ? crises[incident.id] : undefined;
  const resolution = Object.entries(office.responses).find(
    ([id]) => crises[+id].zone === person?.zone,
  );
  const answer =
    resolution && crises[+resolution[0]].choices[resolution[1].choice];
  const complete = run.project.tasks.filter(
    (t) => run.activities[t.id].status === "done",
  ).length;
  const operations = run.project.origin === "teaching";
  const plan = useMemo(
    () => (operations ? forecast(run) : null),
    [run, operations],
  );
  const original = useMemo(
    () => (operations ? baseline(run.original, run.startDate) : null),
    [run.original, operations, run.startDate],
  );
  const budget =
    supplierCase(run) && plan && original
      ? ([
          ["Variance to plan", plan.spentCents - original.spentCents],
          ["Headroom", run.project.budgetCents - plan.spentCents],
          ["Forecast", plan.spentCents],
        ] as const)
      : ([
          ["Budget", run.project.budgetCents],
          ["Remaining", run.project.budgetCents - run.spentCents],
          ["Spent", run.spentCents],
        ] as const);
  const tasks = new globalThis.Map(
    run.project.tasks.map((t) => [t.id, t.name]),
  );
  const states = roomStates(run);
  const [layout] = useState(() => officeLayout(run));
  const roster = zoneIds.filter(
    (id) =>
      run.project.tasks.some((t) => stationZone(stationRoom(run, t)) === id) ||
      office.active.some((c) => crises[c.id].zone === id),
  );
  const projection = useMemo(
    () => (person ? forecast(run) : null),
    [run, person],
  );
  const assignment = related && projection?.activities[related.id];
  const briefing =
    related && assignment
      ? related.name +
        " · " +
        (run.activities[related.id].status === "done"
          ? "Completed"
          : "Forecast") +
        " D" +
        assignment.startDay +
        "–D" +
        assignment.finishDay +
        ". " +
        (assignment.blockedDays
          ? assignment.blockedDays +
            " days waiting for shared resources. Review priority in the project station."
          : related.supplierWait
            ? "Supplier time reserves no buyer."
            : "Required: " + (related.resources.join(", ") || "no staff") + ".")
      : "No unfinished assignment in this department.";
  const talk = (person: Person) => {
    const assignments = stationTasks(run).filter(
      (t) => stationZone(t.room) === person.zone,
    );
    const away = assignments.find((t) => t.empty);
    if (away && !assignments.some((t) => !t.empty && t.status === "active")) {
      onTask(run.project.tasks.find((t) => t.id === away.id)!);
      return;
    }
    if (operations && !shiftsEnabled) {
      if (
        pending?.id === "supplier-delay" &&
        Object.hasOwn(roles, person.zone)
      ) {
        onSupplier(person.zone as Contact);
        return;
      }
      if (
        person.zone === "client" &&
        pending?.options.some((o) => o.effects.acceptanceChange)
      ) {
        onDecision();
        return;
      }
      const jobs = run.project.tasks.filter(
        (t) => stationZone(stationRoom(run, t)) === person.zone,
      );
      const current =
        jobs.find((t) => t.id === pending?.taskId) ??
        jobs.find((t) => run.activities[t.id].status === "active") ??
        jobs.find((t) => activityLabel(run, t) === "Ready") ??
        jobs.find((t) => run.activities[t.id].status !== "done") ??
        jobs.at(-1);
      if (current) {
        onTask(current);
        return;
      }
    }
    setAdvice(false);
    onPanel({ person });
    playSound("select");
  };
  const callbacks = useRef({ onTask, talk, run });
  callbacks.current = { onTask, talk, run };
  const close = () => {
    onMapChange(false);
    onPanel(null);
  };
  const busy = !!(panel || map);
  useDialogFocus(dialog, busy);
  useEffect(() => {
    let disposed = false;
    import("@aspen/world")
      .then(({ createShip }) => {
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
          (n) => callbacks.current.talk(n),
          Object.fromEntries(
            Object.entries(layout).map(([id, m]) => [
              id,
              { ...m, label: translate(m.label) },
            ]),
          ),
          translate,
          saveKey + ".position",
        );
      })
      .catch(() => {
        if (!disposed) setUnavailable(true);
      });
    return () => {
      disposed = true;
      world.current?.destroy();
      world.current = null;
    };
  }, [world, layout]);
  useEffect(() => {
    world.current?.setTasks(
      stationTasks(run).map((t) => ({
        ...t,
        changed: highlighted && changes.some((c) => c.id === t.id),
        approval: operations && approval && t.room === "Client Meeting Room",
      })),
    );
  }, [ready, run, world, changes, highlighted, approval, operations]);
  useEffect(() => {
    world.current?.inspect(inspection);
  }, [ready, inspection, world]);
  useEffect(() => {
    world.current?.setSpeed(moveSpeed);
  }, [ready, moveSpeed, world]);
  useLayoutEffect(() => {
    world.current?.setPaused(paused || (busy && !person));
    world.current?.setFocus(person);
  }, [ready, paused, busy, person, world]);
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  useEffect(() => {
    setSound(audioEnabled());
  }, [paused]);
  useEffect(() => {
    world.current?.setAudio(sound);
    shipAmbience(sound && ready && !paused);
    return () => shipAmbience(false);
  }, [ready, paused, sound, world]);
  useEffect(() => {
    world.current?.setOffice(office);
    try {
      localStorage.setItem(saveKey, JSON.stringify(savedOffice));
    } catch {
      /* Storage may be disabled. */
    }
  }, [office, savedOffice, saveKey, ready, world]);
  useEffect(() => {
    if (
      pending ||
      !office.active.length ||
      paused ||
      (busy && !person) ||
      (!ready && !unavailable)
    )
      return;
    const interval = setInterval(() => {
      if (!document.hidden) dispatch({ type: "tick" });
    }, 1000);
    return () => clearInterval(interval);
  }, [pending, paused, busy, person, ready, unavailable, office.active.length]);
  const [notice, setNotice] = useState("");
  const latest = savedOffice.history[0];
  const previous = useRef(latest);
  useEffect(() => {
    if (!latest || latest === previous.current) return;
    previous.current = latest;
    setNotice(latest);
    const timeout = setTimeout(() => setNotice(""), 4800);
    return () => clearTimeout(timeout);
  }, [latest]);
  const urgent = !!office.active.length;
  const showCrises = urgent && !showTasks && !pending;
  const starter = () => {
    if (!minorIssues || run.status === "completed") return;
    dispatch({ type: "start", count: minorIssues });
    setShowTasks(false);
    setExpanded(true);
    playSound("select");
  };
  const startLabel = office.shift ? "Next shift" : "Start shift";
  const title =
    pending && !person
      ? pending.title
      : crisis
        ? "Minor issue · " + crisis.title
        : person
          ? zones[person.zone][4]
          : urgent
            ? office.active.length +
              " minor " +
              (office.active.length === 1 ? "issue" : "issues")
            : run.project.title;
  return (
    <div
      className={operations ? "ship-screen ops-office" : "ship-screen"}
      data-ready={ready}
      data-focus={!!person}
    >
      <div className="ship-content" inert={busy}>
        <div
          className="ship-canvas"
          inert={paused}
          ref={parent}
          aria-label="Aster Works. Click the floor to walk or select a colleague to talk."
        />
        {!ready && (
          <div className="ship-loading">
            {unavailable
              ? "3D view unavailable. Open Departments to speak to the team."
              : "Building Aster Works…"}
          </div>
        )}
        <header className="office-bar">
          <div className="wallet">
            {budget.map(([label, amount]) => {
              const variance = label === "Variance to plan";
              const value =
                (variance && amount > 0 ? "+" : "") +
                money(amount, run.project.currency);
              return (
                <button
                  key={label}
                  onClick={onBudget}
                  title={label + " · " + value}
                >
                  <small>{label}</small>
                  <b
                    className={
                      (variance ? amount > 0 : amount < 0)
                        ? "over-budget"
                        : undefined
                    }
                  >
                    {value}
                  </b>
                </button>
              );
            })}
            <button className="progress-shell" onClick={onActivities}>
              <i
                style={{
                  width: (100 * complete) / run.project.tasks.length + "%",
                }}
              />
              <span>
                Task Progress{" "}
                <b>
                  {complete}/{run.project.tasks.length}
                </b>
              </span>
            </button>
          </div>
          <div
            className={
              "ribbon" +
              (person
                ? " scene"
                : pending
                  ? " urgent"
                  : urgent
                    ? " minor urgent"
                    : "")
            }
          >
            <strong>{operations ? run.project.title : title}</strong>
            {operations && !pending && (
              <span>
                D{run.day} ·{" "}
                {run.status === "completed"
                  ? "Work complete"
                  : "Paused · Finish D" + plan?.day}
              </span>
            )}
            {pending && !person && <span>Project decision required</span>}
            {run.status !== "completed" &&
              run.availability?.some(
                (a) =>
                  a.start <= run.day + 1 &&
                  (!a.returnDay || a.returnDay > run.day + 1),
              ) && (
                <span className="availability-day">
                  Availability for next working day D{run.day + 1}
                </span>
              )}
          </div>
          <div className="office-controls">
            <button aria-label="Settings" onClick={onSettings}>
              <Settings />
            </button>
            <button
              aria-label={sound ? "Mute audio" : "Enable audio"}
              onClick={() => {
                setAudioEnabled(!sound);
                setSound(!sound);
              }}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            {document.fullscreenEnabled && (
              <button
                aria-label={full ? "Exit fullscreen" : "Fullscreen"}
                onClick={() =>
                  void (
                    full
                      ? document.exitFullscreen()
                      : document.documentElement.requestFullscreen()
                  ).catch(() => {})
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
            <button aria-label="Pause" onClick={onPause}>
              <Pause fill="currentColor" />
            </button>
          </div>
        </header>
        <div className="office-menu">
          <button aria-label="Station map" onClick={() => onMapChange(true)}>
            <Network />
            <span>Departments</span>
            <ChevronRight />
          </button>
          <button onClick={onResources}>
            <UserRoundPlus />
            <span>Project team</span>
            <ChevronRight />
          </button>
          {shiftsEnabled && (
            <button onClick={() => onPanel("stats")}>
              <ChartNoAxesCombined />
              <span>Shift stats</span>
              <ChevronRight />
            </button>
          )}
        </div>
        <aside className="ship-tasks">
          {pending && !busy && (
            <button
              className="major-issue"
              onClick={() =>
                operations
                  ? onDecision()
                  : onTask(
                      run.project.tasks.find((t) => t.id === pending.taskId)!,
                    )
              }
            >
              <TriangleAlert size={18} />
              <span>
                Decision required · {pending.title}
                <br />
                {tasks.get(pending.taskId)}
              </span>
            </button>
          )}
          <button
            className="task-heading"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <ClipboardList />
            <span>
              {showCrises
                ? "Minor issues"
                : operations
                  ? "Project board"
                  : "Active tasks"}
            </span>
            <ChevronUp
              style={{ transform: expanded ? "" : "rotate(180deg)" }}
            />
          </button>
          {expanded && (
            <>
              {showCrises ? (
                <div className="crisis-list">
                  {office.active.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => talk(lead(crises[c.id].zone))}
                    >
                      <TriangleAlert />
                      {crises[c.id].warning} <b>{timer(c.remaining)}</b>
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  {operations ? (
                    <Board
                      run={run}
                      changes={changes}
                      onTask={onTask}
                      onDecision={onDecision}
                      onReview={onReview}
                    />
                  ) : (
                    <div className="task-list">
                      {run.project.tasks.map((t) => {
                        const done = run.activities[t.id].status === "done",
                          blocked = !dependenciesMet(run, t);
                        const label = activityLabel(run, t);
                        const dependencies = t.predecessors
                          .map(
                            (link) =>
                              linkLabel(link, tasks.get(link.id)) +
                              (run.activities[link.id].status === "done"
                                ? " (complete)"
                                : ""),
                          )
                          .join(", ");
                        return (
                          <button
                            key={t.id}
                            title={
                              t.name +
                              " · " +
                              (dependencies || "No dependencies")
                            }
                            onClick={() => onTask(t)}
                            className={done ? "done" : ""}
                          >
                            {done ? (
                              <Check />
                            ) : blocked ? (
                              <LockKeyhole />
                            ) : (
                              <i />
                            )}
                            <span>
                              {t.name}
                              <span className="task-dependencies">
                                {dependencies
                                  ? "Depends on " + dependencies
                                  : "No dependencies"}
                              </span>
                            </span>
                            <small>
                              {done
                                ? "Complete"
                                : label === "Blocked" || label === "Waiting"
                                  ? label
                                  : run.activities[t.id].worked +
                                    "/" +
                                    t.duration +
                                    "d"}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="task-list-foot">
                    <button
                      onClick={onCalendar}
                      aria-label="Open project calendar"
                      title="Ready activities start when you continue the calendar."
                    >
                      <span className="ship-day">Working day {run.day}</span>
                      <span className="task-dependencies">
                        Ready activities start when you continue the calendar.
                      </span>
                    </button>
                    <button onClick={onActivities}>
                      View all {run.project.tasks.length} activities
                    </button>
                  </div>
                </>
              )}
              {shiftsEnabled &&
                !pending &&
                (urgent ? (
                  <button
                    className="shift-action"
                    onClick={() => setShowTasks(!showTasks)}
                  >
                    {showCrises ? "Project tasks" : "Minor issues"}
                  </button>
                ) : (
                  <button className="shift-action" onClick={starter}>
                    <Play size={14} fill="currentColor" />
                    {startLabel} · {minorIssues} minor{" "}
                    {minorIssues === 1 ? "issue" : "issues"}
                  </button>
                ))}
            </>
          )}
        </aside>
        {shiftsEnabled && notice && !pending && (
          <div className="office-notice" role="status">
            {notice}
            <button onClick={() => setNotice("")} aria-label="Dismiss update">
              <X size={15} />
            </button>
          </div>
        )}
        <div className="office-location">
          <button
            className="ship-room"
            onClick={() => world.current?.overview()}
            title="Reset camera"
          >
            <MapPin size={14} />
            {room}
          </button>
          <div className="ship-instruction">
            <span>{hints.move} Move</span>{" "}
            <span>{hints.interact} Interact</span> <span>{hints.map} Map</span>
          </div>
        </div>
        <div className="touch-pad">
          {[ArrowUp, ArrowLeft, ArrowDown, ArrowRight].map((Icon, i) => (
            <button
              key={i}
              aria-label={
                ["Move up", "Move left", "Move down", "Move right"][i]
              }
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                world.current?.setDirection([0, -1, 0, 1][i], [-1, 0, 1, 0][i]);
              }}
              onLostPointerCapture={() => world.current?.setDirection(0, 0)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      {busy && (
        <div
          className={person ? "office-scene" : "office-scrim"}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          ref={dialog}
          aria-label={
            person ? person.name : map ? "Station map" : "Shift stats"
          }
        >
          {person && crisis && (
            <div className="scene-alert">
              <TriangleAlert />
              {crisis.warning}
              <small>
                {crisis.penalty} · {timer(incident!.remaining)}
              </small>
            </div>
          )}
          <section className={person ? "conversation" : "office-window"}>
            <header>
              <strong>
                {person
                  ? person.name +
                    " · " +
                    (consulting && contact
                      ? roles[contact]
                      : related?.resources.join(", ") || zones[person.zone][0])
                  : map
                    ? "Departments"
                    : "Shift stats"}
              </strong>
              <button aria-label={map ? "Close map" : "Close"} onClick={close}>
                <X size={19} />
              </button>
            </header>
            {map ? (
              <>
                <div className="map-plan">
                  {roster.map((id) => (
                    <button
                      key={id}
                      onClick={() => {
                        onMapChange(false);
                        talk(lead(id));
                      }}
                    >
                      <MessagesSquare size={16} />
                      {layout[id]?.label ?? zones[id][0]}
                      <small>{lead(id).name}</small>
                    </button>
                  ))}
                </div>
                <h3>
                  <Map size={19} /> Walk to a station ·{" "}
                  <span className="here">{room}</span>
                </h3>
                <div className="station-grid">
                  {Object.entries(states)
                    .filter(([name]) => !!layout[stationZone(name)!])
                    .map(([name, state]) => (
                      <button
                        key={name}
                        onClick={() => {
                          close();
                          world.current?.locate(name);
                        }}
                      >
                        {layout[stationZone(name)!]?.label}
                        <small>
                          {roster.includes(stationZone(name)!)
                            ? state
                            : "Inactive"}
                        </small>
                      </button>
                    ))}
                </div>
                <p>
                  Click a colleague to talk, or walk to a station and press{" "}
                  {hints.interact} to inspect its project activity.
                </p>
                <div className="station-grid">
                  {shiftsEnabled && !pending && !urgent && (
                    <button
                      onClick={() => {
                        close();
                        starter();
                      }}
                    >
                      {startLabel}
                    </button>
                  )}
                  {shiftsEnabled && (
                    <button
                      onClick={() => {
                        close();
                        onPanel("stats");
                      }}
                    >
                      Shift stats
                    </button>
                  )}
                </div>
                <MenuHints />
              </>
            ) : person ? (
              <>
                {consulting && contact ? (
                  <>
                    <SupplierConversation
                      run={run}
                      contact={contact}
                      selected={selectedResponse}
                    />
                    <button onClick={() => onSupplier(contact)}>
                      Compare responses
                    </button>
                    <button
                      onClick={() =>
                        talk(
                          lead(
                            contact === "lobby"
                              ? "legal"
                              : contact === "legal"
                                ? "it"
                                : "lobby",
                          ),
                        )
                      }
                    >
                      {contact === "lobby"
                        ? "Consult buyer"
                        : contact === "legal"
                          ? "Consult engineering"
                          : "Return to project control"}
                    </button>
                    <button onClick={close}>Back to office</button>
                  </>
                ) : reviewing ? (
                  <>
                    <SupplierOutcome run={run} compact />
                    <button onClick={() => onSupplier("lobby")}>
                      Review supplier execution
                    </button>
                    <button onClick={close}>Back to office</button>
                  </>
                ) : (
                  <>
                    <p>
                      {advice && crisis
                        ? crisis.advice
                        : major
                          ? pending.description
                          : crisis?.question || answer?.result || briefing}
                    </p>
                    {related && (
                      <button
                        className={major ? "major-issue" : ""}
                        onClick={() => {
                          close();
                          onTask(related);
                        }}
                      >
                        {pending?.taskId === related.id
                          ? "Decision required · " + pending.title
                          : "Project station"}{" "}
                        · {related.name}
                      </button>
                    )}
                    {crisis && incident ? (
                      <>
                        <div className="mood-bar">
                          {crisis.zone === "hr" ? "Team morale" : "Team trust"}{" "}
                          <meter
                            min={0}
                            max={100}
                            value={
                              crisis.zone === "hr"
                                ? office.morale
                                : office.trust
                            }
                          />
                          {crisis.zone === "hr" ? office.morale : office.trust}%
                        </div>
                        {crisis.choices.map((o, i) => {
                          const locked =
                            incident.choice !== undefined &&
                            incident.choice !== i;
                          return (
                            <button
                              key={i}
                              data-controller-start={i === 0 ? "" : undefined}
                              disabled={locked}
                              onClick={() => {
                                dispatch({
                                  type: "respond",
                                  id: incident.id,
                                  choice: i,
                                });
                                playSound(
                                  incident.step + 1 === o.steps
                                    ? "complete"
                                    : "select",
                                );
                              }}
                            >
                              {o.label}
                              {o.steps > 1
                                ? " (" + incident.step + "/" + o.steps + ")"
                                : ""}
                              <small>
                                {signed(o.morale)} morale · {signed(o.trust)}{" "}
                                trust
                              </small>
                            </button>
                          );
                        })}
                        <button
                          className="ask"
                          onClick={() => {
                            setAdvice(!advice);
                            dispatch({ type: "talk", name: person.name });
                          }}
                        >
                          {advice ? "Review situation" : "Ask for advice"}
                        </button>
                      </>
                    ) : (
                      <>
                        {answer && (
                          <div className="outcome">
                            <Check size={18} />
                            {answer.label} · Resolved
                          </div>
                        )}
                        {!shiftsEnabled ? null : !office.talked.includes(
                            person.name,
                          ) ? (
                          <button
                            onClick={() =>
                              dispatch({ type: "talk", name: person.name })
                            }
                          >
                            Check in <small>+2 trust</small>
                          </button>
                        ) : (
                          <p>Thanks for checking in!</p>
                        )}
                        <button onClick={close}>Back to office</button>
                      </>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <div className="office-metrics">
                  <span>
                    Morale <b>{office.morale}%</b>
                  </span>
                  <span>
                    Trust <b>{office.trust}%</b>
                  </span>
                  <span>
                    Productivity <b>{productivity(office)}%</b>
                  </span>
                  <span>
                    Resolved <b>{office.finished.length}</b>
                  </span>
                </div>
                <p>
                  Optional shifts use real seconds. These scores do not change
                  project duration, costs, team capacity or reports.
                </p>
                <button
                  onClick={() => {
                    close();
                    onBudget();
                  }}
                >
                  Review project budget
                </button>
                {shiftsEnabled && !pending && !urgent && (
                  <button
                    onClick={() => {
                      starter();
                      close();
                    }}
                  >
                    <Clock3 size={16} />
                    {startLabel}
                  </button>
                )}
                <h3>Office history</h3>
                {office.history.length ? (
                  office.history.map((line, i) => <p key={i}>{line}</p>)
                ) : (
                  <p>No incidents yet.</p>
                )}
                <button
                  onClick={() => {
                    close();
                    onHome();
                  }}
                >
                  Project library
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
