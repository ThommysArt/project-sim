import {
  useEffect,
  useLayoutEffect,
  useReducer,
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
  FastForward,
  Network,
  UserRoundPlus,
  Wrench,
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
  dependenciesMet,
  linkLabel,
  roomName,
} from "@aspen/core";
import { stationTasks, roomStates } from "../../../packages/world/src/stations";
import {
  crises,
  newOffice,
  officeReducer,
  productivity,
  price,
  shop,
  type Item,
  type Office,
} from "../../../packages/world/src/crises";
import {
  zones,
  zoneIds,
  lead,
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
import { OfficeIcon } from "./OfficeIcons";

export type OfficePanel =
  null | "staff" | "stats" | "shop" | { person: Person } | { item: Item };
const dollars = (n: number) => "$" + n.toLocaleString("en-US");
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const timer = (n: number) =>
  n ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0") : "Overdue";
function loadOffice(key: string): Office {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch {
    /* An unavailable storage area should still allow an in-memory shift. */
  }
  return newOffice();
}
interface Props {
  run: RunState;
  saveKey: string;
  panel: OfficePanel;
  onPanel: (p: OfficePanel) => void;
  onPause: () => void;
  onHome: () => void;
  onSettings: () => void;
  onTask: (t: Task) => void;
  onActivities: () => void;
  onCalendar: () => void;
  world: RefObject<WorldHandle | null>;
  map: boolean;
  onMapChange: (open: boolean) => void;
  paused: boolean;
  moveSpeed: number;
}
export function Ship({
  run,
  saveKey,
  panel,
  onPanel,
  onPause,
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
}: Props) {
  const [office, dispatch] = useReducer(officeReducer, saveKey, loadOffice);
  const [ready, setReady] = useState(false),
    [unavailable, setUnavailable] = useState(false);
  const [room, setRoom] = useState("Project Control Center"),
    [expanded, setExpanded] = useState(() => window.innerWidth > 760);
  const [speed, setSpeed] = useState(1),
    [sound, setSound] = useState(audioEnabled),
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
  const item =
    panel && typeof panel === "object" && "item" in panel ? panel.item : null;
  const incident = office.active.find(
    (c) => crises[c.id].zone === person?.zone,
  );
  const crisis = incident && crises[incident.id];
  const departmentTasks = person
    ? run.project.tasks.filter(
        (t) => roomName(t.room) === zones[person.zone][0],
      )
    : [];
  const pending = run.project.events.find((e) => e.id === run.pendingEventId);
  const related =
    departmentTasks.find((t) => t.id === pending?.taskId) ??
    departmentTasks.find((t) => run.activities[t.id].status !== "done");
  const resolution = Object.entries(office.responses).find(
    ([id]) => crises[+id].zone === person?.zone,
  );
  const answer =
    resolution && crises[+resolution[0]].choices[resolution[1].choice];
  const complete = run.project.tasks.filter(
    (t) => run.activities[t.id].status === "done",
  ).length;
  const level = 3 + Math.floor(office.finished.length / 4);
  const tasks = new globalThis.Map(
    run.project.tasks.map((t) => [t.id, t.name]),
  );
  const states = roomStates(run);
  const talk = (person: Person) => {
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
  }, [world]);
  useEffect(() => {
    world.current?.setTasks(stationTasks(run));
  }, [ready, run, world]);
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
    dispatch({ type: "project", done: complete });
  }, [complete]);
  useEffect(() => {
    world.current?.setOffice(office);
    try {
      localStorage.setItem(saveKey, JSON.stringify(office));
    } catch {
      /* Storage may be disabled. */
    }
  }, [office, saveKey, ready, world]);
  useEffect(() => {
    if (paused || (busy && !person) || (!ready && !unavailable)) return;
    const interval = setInterval(() => {
      if (!document.hidden) dispatch({ type: "tick" });
    }, 1000 / speed);
    return () => clearInterval(interval);
  }, [paused, busy, person, ready, unavailable, speed]);
  const [notice, setNotice] = useState("");
  const latest = office.history[0];
  const previous = useRef(latest);
  useEffect(() => {
    if (!latest || latest === previous.current) return;
    previous.current = latest;
    setNotice(latest);
    const timeout = setTimeout(() => setNotice(""), 4800);
    return () => clearTimeout(timeout);
  }, [latest]);
  const urgent = !!office.active.length;
  const showCrises = urgent && !showTasks;
  const starter = () => {
    dispatch({ type: "start" });
    setShowTasks(false);
    setExpanded(true);
    playSound("select");
  };
  const startLabel = office.shift ? "Next shift" : "Start shift";
  const isShop = item || panel === "shop" || panel === "staff";
  const title = crisis
    ? (office.shift % 3 === 1 ? "Alert " : "Case ") +
      ((incident!.id % 4) + 1) +
      " · " +
      crisis.title
    : person
      ? zones[person.zone][4]
      : urgent
        ? office.active.length +
          " active " +
          (office.active.length === 1 ? "crisis" : "crises") +
          "!"
        : "Manage your office";
  return (
    <div className="ship-screen" data-ready={ready} data-focus={!!person}>
      <div className="ship-content" inert={busy}>
        <div
          className="ship-canvas"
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
            <button onClick={() => onPanel("stats")} aria-label="Office cash">
              <OfficeIcon id="cash" />
              {dollars(office.cash)}
            </button>
            <button onClick={() => onPanel("stats")} className="rank">
              <span>
                <OfficeIcon id="level" />
                {level}
              </span>
              Level {level} · {level >= 5 ? "Senior " : ""}Project Manager
            </button>
            <button onClick={() => onPanel("shop")} aria-label="Office gems">
              <OfficeIcon id="gems" />
              {office.gems}
            </button>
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
            className={"ribbon" + (person ? " scene" : urgent ? " urgent" : "")}
          >
            <strong>{title}</strong>
            {urgent && !person && <span>Manage your projects</span>}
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
            <button
              className="speed"
              title="Office clock speed"
              onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)}
            >
              <FastForward size={15} fill="currentColor" />
              Speed {speed}x
            </button>
          </div>
        </header>
        <div className="office-menu">
          <button aria-label="Station map" onClick={() => onMapChange(true)}>
            <Network />
            <span>Departments</span>
            <ChevronRight />
          </button>
          <button onClick={() => onPanel("staff")}>
            <UserRoundPlus />
            <span>Hire staff</span>
            <ChevronRight />
          </button>
          <button onClick={() => onPanel("shop")}>
            <Wrench />
            <span>Upgrades</span>
            <ChevronRight />
          </button>
          <button onClick={() => onPanel("stats")}>
            <ChartNoAxesCombined />
            <span>Stats</span>
            <ChevronRight />
          </button>
        </div>
        <aside className="ship-tasks">
          <button
            className="task-heading"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <ClipboardList />
            <span>Active {showCrises ? "crises" : "tasks"}</span>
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
                  <div className="task-list">
                    {run.project.tasks.map((t) => {
                      const done = run.activities[t.id].status === "done",
                        blocked = !dependenciesMet(run, t);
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
                            t.name + " · " + (dependencies || "No dependencies")
                          }
                          onClick={() => onTask(t)}
                          className={done ? "done" : ""}
                        >
                          {done ? <Check /> : blocked ? <LockKeyhole /> : <i />}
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
                              : blocked
                                ? "Blocked"
                                : run.activities[t.id].worked +
                                  "/" +
                                  t.duration +
                                  "d"}
                          </small>
                        </button>
                      );
                    })}
                  </div>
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
              {urgent ? (
                <button
                  className="shift-action"
                  onClick={() => setShowTasks(!showTasks)}
                >
                  {showCrises ? "Project tasks" : "Active crises"}
                </button>
              ) : (
                <button className="shift-action" onClick={starter}>
                  <Play size={14} fill="currentColor" />
                  {startLabel} · 4 {office.shift % 3 ? "cases" : "alerts"}
                </button>
              )}
            </>
          )}
        </aside>
        <div className="office-dock">
          {(
            [
              "desk",
              "hire",
              urgent ? "budget" : "boost",
              urgent ? "pizza" : "coffee",
            ] as Item[]
          ).map((k) => (
            <button key={k} onClick={() => onPanel({ item: k })}>
              <OfficeIcon id={k} />
              {shop[k][0]}
              {office.upgrades.includes(k) && <Check className="installed" />}
            </button>
          ))}
          <div className="earnings">
            {office.earnings.length ? (
              office.earnings.map((n, i) => (
                <span key={i}>
                  <OfficeIcon id="cash" />+{n}
                </span>
              ))
            ) : (
              <span>
                <OfficeIcon id="cash" />+{Math.round(productivity(office) / 2)}
              </span>
            )}
          </div>
        </div>
        {notice && !pending && (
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
            person
              ? person.name
              : map
                ? "Station map"
                : isShop
                  ? "Office upgrades"
                  : "Office stats"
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
                  ? person.name + " · " + person.role
                  : map
                    ? "Departments"
                    : panel === "stats"
                      ? "Office stats"
                      : panel === "staff"
                        ? "Hire staff"
                        : "Upgrades"}
              </strong>
              <button aria-label={map ? "Close map" : "Close"} onClick={close}>
                <X size={19} />
              </button>
            </header>
            {map ? (
              <>
                <div className="map-plan">
                  {zoneIds.map((id) => (
                    <button
                      key={id}
                      onClick={() => {
                        onMapChange(false);
                        talk(lead(id));
                      }}
                    >
                      <MessagesSquare size={16} />
                      {zones[id][4]}
                      <small>{lead(id).name}</small>
                    </button>
                  ))}
                </div>
                <h3>
                  <Map size={19} /> Walk to a station ·{" "}
                  <span className="here">{room}</span>
                </h3>
                <div className="station-grid">
                  {Object.entries(states).map(([name, state]) => (
                    <button
                      key={name}
                      onClick={() => {
                        close();
                        world.current?.locate(name);
                      }}
                    >
                      {name}
                      <small>{state}</small>
                    </button>
                  ))}
                </div>
                <p>
                  Click a colleague to talk, or walk to a station and press{" "}
                  {hints.interact} to inspect its project activity.
                </p>
                <div className="station-grid">
                  {!urgent && (
                    <button
                      onClick={() => {
                        close();
                        starter();
                      }}
                    >
                      {startLabel}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      close();
                      onPanel("shop");
                    }}
                  >
                    Upgrades
                  </button>
                  <button
                    onClick={() => {
                      close();
                      onPanel("stats");
                    }}
                  >
                    Stats
                  </button>
                </div>
                <MenuHints />
              </>
            ) : person ? (
              <>
                <p>
                  {advice && crisis
                    ? crisis.advice
                    : crisis?.question || answer?.result || person.line}
                </p>
                {crisis && incident ? (
                  <>
                    <div className="mood-bar">
                      {crisis.zone === "hr" ? "Team morale" : "Team trust"}{" "}
                      <meter
                        min={0}
                        max={100}
                        value={
                          crisis.zone === "hr" ? office.morale : office.trust
                        }
                      />
                      {crisis.zone === "hr" ? office.morale : office.trust}%
                    </div>
                    {crisis.choices.map((o, i) => {
                      const locked =
                        incident.choice !== undefined && incident.choice !== i;
                      return (
                        <button
                          key={i}
                          data-controller-start={i === 0 ? "" : undefined}
                          disabled={
                            locked ||
                            (!incident.step && office.cash + o.cash < 0)
                          }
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
                            {incident.step && !locked && o.cash < 0
                              ? "Paid · "
                              : o.cash
                                ? (o.cash > 0 ? "+" : "−") +
                                  dollars(Math.abs(o.cash)) +
                                  " · "
                                : ""}
                            {signed(o.morale)} morale · {signed(o.trust)} trust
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
                        {answer.label} · Resolved · +{resolution![1].reward}{" "}
                        gems
                      </div>
                    )}
                    {!office.talked.includes(person.name) ? (
                      <button
                        onClick={() =>
                          dispatch({ type: "talk", name: person.name })
                        }
                      >
                        Check in <small>+2 trust · +5 gems</small>
                      </button>
                    ) : (
                      <p>Thanks for checking in!</p>
                    )}
                    {related && (
                      <button
                        onClick={() => {
                          close();
                          onTask(related);
                        }}
                      >
                        {pending?.taskId === related.id
                          ? "Decision required"
                          : "Project station"}{" "}
                        · {related.name}
                      </button>
                    )}
                    <button onClick={close}>Back to office</button>
                  </>
                )}
              </>
            ) : isShop ? (
              <div className="shop-grid">
                {(item
                  ? [item]
                  : panel === "staff"
                    ? ["hire" as const]
                    : (Object.keys(shop) as Item[])
                ).map((k) => {
                  const [name, cost, description] = shop[k],
                    currency = price(k);
                  return (
                    <article key={k}>
                      <OfficeIcon id={k} />
                      <strong>{name}</strong>
                      <p>{description}</p>
                      <button
                        disabled={
                          office.upgrades.includes(k) ||
                          office[currency] < cost ||
                          (k === "boost" && !!office.boost)
                        }
                        onClick={() => {
                          dispatch({ type: "shop", item: k });
                          playSound("complete");
                          close();
                        }}
                      >
                        {office.upgrades.includes(k)
                          ? "Installed"
                          : k === "boost" && office.boost
                            ? office.boost + "s remaining"
                            : (office[currency] < cost ? "Need " : "Buy · ") +
                              (currency === "cash"
                                ? dollars(cost)
                                : cost + " gems")}
                      </button>
                    </article>
                  );
                })}
              </div>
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
                  Every ten office seconds your team earns cash based on
                  productivity. Trust of 80% cuts late fees from $500 to $100.
                  Completed project activities earn $100 each.
                </p>
                <p>
                  Office funds and shifts are saved on this browser. Calendar
                  controls project time and project costs stay separate.
                </p>
                {!urgent && (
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
