import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  Rocket,
  CalendarDays,
  ClipboardList,
  Users,
  Wallet,
  ShieldAlert,
  ChartNoAxesCombined,
  Settings,
  FolderOpen,
  Plus,
  Play,
  Upload,
  Check,
  AlertTriangle,
  RotateCcw,
  Download,
  BookOpen,
  Wifi,
  WifiOff,
  Sparkles,
  ArrowLeft,
  MapPin,
} from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  teachingCases,
  baseline,
  money,
  report,
  type ProjectCase,
  type RunState,
  type Task,
  type ImportDraft,
} from "@aspen/core";
import { Ship } from "./Ship";
import { audioEnabled, setAudioEnabled, playSound } from "./audio";
import { Calendar } from "./Calendar";
import { Activities, Resources, Budget, Risks, Reports } from "./Panels";
import { ImportProject } from "./ImportProject";
import { Modal, Loading, today, download, formatDate } from "./ui";

type Tab =
  | "ship"
  | "calendar"
  | "activities"
  | "resources"
  | "budget"
  | "risks"
  | "reports";
const tabs: { id: Tab; label: string; icon: typeof Rocket }[] = [
  { id: "ship", label: "The Skeld", icon: Rocket },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "activities", label: "Activities", icon: ClipboardList },
  { id: "resources", label: "Resources", icon: Users },
  { id: "budget", label: "Budget", icon: Wallet },
  { id: "risks", label: "Risks", icon: ShieldAlert },
  { id: "reports", label: "Reports", icon: ChartNoAxesCombined },
];
function workspaceKey() {
  const stored = localStorage.getItem("aspen.workspace");
  if (stored && /^[a-f0-9]{64}$/.test(stored)) return stored;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  localStorage.setItem("aspen.workspace", key);
  return key;
}

export function App({ connected }: { connected: boolean }) {
  const [owner] = useState(workspaceKey),
    [activeId, setActiveId] = useState(
      () => localStorage.getItem("aspen.activeRun") || "",
    ),
    [tab, setTab] = useState<Tab>("ship"),
    [view, setView] = useState<"play" | "library" | "import">("library"),
    [setup, setSetup] = useState<ProjectCase | null>(null),
    [inspect, setInspect] = useState<ProjectCase | null>(null),
    [edit, setEdit] = useState<ProjectCase | undefined>(),
    [task, setTask] = useState<Task | null>(null),
    [settings, setSettings] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [startDate, setStartDate] = useState(today),
    [seed, setSeed] = useState("42"),
    [showDecision, setShowDecision] = useState(true),
    [selectedOption, setSelectedOption] = useState("");
  const library = useQuery(api.projects.library, { owner }),
    records = useQuery(api.projects.runs, { owner });
  const start = useMutation(api.projects.startRun),
    advance = useMutation(api.projects.advance),
    decide = useMutation(api.projects.decide),
    replay = useMutation(api.projects.replay),
    saveCase = useMutation(api.projects.saveCase),
    saveImport = useMutation(api.projects.saveImport);
  const record = records?.find((r) => r._id === activeId),
    run = record?.state as RunState | undefined;
  const projects = [
    ...teachingCases,
    ...(library || []).map((r) => r.document as ProjectCase),
  ];
  const activeEvent = run?.project.events.find(
    (e) => e.id === run.pendingEventId,
  );
  useEffect(() => {
    if (records && activeId && records.some((r) => r._id === activeId))
      setView("play");
  }, [records === undefined]);
  useEffect(() => {
    setSelectedOption("");
    setShowDecision(true);
  }, [run?.pendingEventId]);
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const activate = (id: string) => {
    setActiveId(id);
    localStorage.setItem("aspen.activeRun", id);
    setView("play");
    setTab("ship");
    playSound("select");
  };
  const advanceTo = (targetDay: number) => {
    if (!record || !run) return;
    void act(async () => {
      const next = await advance({
        owner,
        id: record._id,
        expectedVersion: run.version,
        targetDay,
      });
      if (next.status === "completed") playSound("complete");
    });
  };
  const restart = () => {
    if (!record) return;
    void act(async () => {
      const id = await replay({ owner, id: record._id });
      activate(id);
      setTab("calendar");
    });
  };
  const prepareSetup = (project: ProjectCase) => {
    setStartDate(project.plannedStartDate || today());
    setSetup(project);
  };
  const customize = (project: ProjectCase) => {
    setInspect(null);
    setEdit({
      ...structuredClone(project),
      id: crypto.randomUUID(),
      title: project.title + " · custom",
      origin: "authored",
    });
    setView("import");
  };
  const panel = (): ReactNode => {
    if (!run) return null;
    switch (tab) {
      case "calendar":
        return <Calendar run={run} busy={busy} onAdvance={advanceTo} />;
      case "activities":
        return <Activities run={run} onTask={setTask} />;
      case "resources":
        return <Resources run={run} />;
      case "budget":
        return <Budget run={run} />;
      case "risks":
        return <Risks run={run} />;
      case "reports":
        return (
          <Reports
            run={run}
            otherRuns={(records || []).filter((r) => r._id !== activeId) as any}
            onReplay={restart}
          />
        );
      default:
        return null;
    }
  };
  return (
    <div
      className={`app ${view === "play" && tab === "ship" ? "in-ship" : ""}`}
    >
      {view === "play" && run ? (
        <>
          <div
            className={tab === "ship" ? "world-layer" : "world-layer hidden"}
          >
            <Ship
              key={activeId}
              run={run}
              onCalendar={() => setTab("calendar")}
              onHome={() => setView("library")}
              onSettings={() => setSettings(true)}
              onTask={setTask}
              paused={tab !== "ship" || settings || !!task || !!activeEvent}
            />
          </div>
          {tab !== "ship" && (
            <>
              <header className="app-header">
                <button className="brand" onClick={() => setView("library")}>
                  <span className="brand-mark">
                    <Rocket size={21} />
                  </span>
                  <strong>ASPEn</strong>
                </button>
                <div className="header-section">
                  {tabs.find((t) => t.id === tab)?.label}
                </div>
                <span className="header-project">{run.project.title}</span>
                <div className="header-controls">
                  <span
                    className={`connection-badge ${connected ? "online" : ""}`}
                  >
                    {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
                    <span>{connected ? "Local workspace" : "Connecting"}</span>
                  </span>
                  <button
                    className="icon-button"
                    onClick={() => setSettings(true)}
                    aria-label="Settings"
                  >
                    <Settings size={20} />
                  </button>
                </div>
              </header>
              <main className="panel-main">{panel()}</main>
            </>
          )}
          <nav className="bottom-nav" aria-label="Project views">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={tab === id ? "active" : ""}
                onClick={() => setTab(id)}
              >
                <Icon size={19} />
                <span>{label}</span>
                {id === "risks" && activeEvent && <i className="nav-badge" />}
              </button>
            ))}
          </nav>
          {activeEvent && !showDecision && (
            <button
              className="pending-event-button"
              onClick={() => setShowDecision(true)}
            >
              <AlertTriangle size={17} />
              Decision required: {activeEvent.title}
            </button>
          )}
        </>
      ) : view === "import" ? (
        <>
          <SimpleHeader
            onHome={() => setView("library")}
            title={edit ? "Case editor" : "Import a project"}
          />
          <main className="panel-main">
            <ImportProject
              initial={edit}
              onCancel={() => setView("library")}
              onDraft={async (draft) => {
                await saveImport({ owner, draft });
              }}
              onSave={async (project) => {
                await saveCase({ owner, document: project });
                setView("library");
              }}
            />
          </main>
        </>
      ) : (
        <>
          <SimpleHeader
            onHome={() => setView("library")}
            title="Project simulator"
            actions={
              <button
                className="icon-button"
                onClick={() => setSettings(true)}
                aria-label="Local AI and settings"
              >
                <Settings size={21} />
              </button>
            }
          />
          <main className="library-page">
            <div className="library-hero">
              <div className="library-hero-copy">
                <p className="eyebrow">
                  ACCELERATED SIMULATED PROJECT FOR ENGINEERING
                </p>
                <h1>
                  Choose a project.
                  <br />
                  Take the lead.
                </h1>
                <p>
                  Load an approved teaching case or import your own project
                  schedule. Advance the calendar, make decisions and compare
                  your runs.
                </p>
                <div className="button-row">
                  <button
                    className="primary-button"
                    onClick={() => {
                      setEdit(undefined);
                      setView("import");
                    }}
                  >
                    <Upload size={17} />
                    Import your project
                  </button>
                  <a href="#cases" className="secondary-button">
                    Choose a teaching case
                  </a>
                </div>
                <div className="hero-note">
                  <span className="tiny-green-line" />
                  Automatic activities · You control the calendar
                </div>
              </div>
              <div className="hero-ship">
                <img src="/assets/skeld.png" alt="The Skeld spaceship" />
                <span className="hero-ship-label">
                  THE SKELD <small>PROJECT OPERATIONS</small>
                </span>
              </div>
            </div>
            <section id="cases" className="case-library">
              <div className="library-section-heading">
                <div>
                  <p className="eyebrow">CHOOSE YOUR NEXT PROJECT</p>
                  <h2>Ready to begin</h2>
                </div>
                <span>Three approved prototype teaching cases</span>
              </div>
              {!library || !records ? (
                <Loading
                  text={
                    connected
                      ? "Loading your workspace…"
                      : "Connecting to local Convex…"
                  }
                />
              ) : (
                <div className="case-grid">
                  {projects.map((project, i) => {
                    const plan = baseline(project);
                    return (
                      <article key={project.id} className="case-card">
                        <div className={`case-art art-${i % 3}`}>
                          <img
                            src={`/assets/crew-${["cyan", "lime", "yellow"][i % 3]}.png`}
                            alt=""
                          />
                          <span className="case-art-line" />
                          <span>{project.sector}</span>
                        </div>
                        <div className="case-card-body">
                          <span className="eyebrow">
                            {project.origin === "teaching"
                              ? "TEACHING CASE"
                              : "YOUR PROJECT"}
                          </span>
                          <h3>{project.title}</h3>
                          <p>
                            {project.description ||
                              "A project case reviewed by you."}
                          </p>
                          <div className="case-stats">
                            <span>
                              <ClockIcon />
                              {plan.day} baseline days
                            </span>
                            <span>
                              {money(project.budgetCents, project.currency)}{" "}
                              budget
                            </span>
                          </div>
                          <div className="case-card-actions">
                            <button
                              className="text-button"
                              onClick={() => setInspect(project)}
                            >
                              <BookOpen size={15} />
                              Review case
                            </button>
                            <button
                              className="primary-button small"
                              onClick={() => prepareSetup(project)}
                            >
                              Begin
                              <Play size={13} fill="currentColor" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
            {!!records?.length && (
              <section className="recent-runs">
                <div className="library-section-heading">
                  <div>
                    <p className="eyebrow">YOUR SAVED PROGRESS</p>
                    <h2>Resume a project</h2>
                  </div>
                </div>
                {records.map((r) => {
                  const state = r.state as RunState;
                  return (
                    <button
                      className="recent-run"
                      key={r._id}
                      onClick={() => activate(r._id)}
                    >
                      <img src="/assets/crew-cyan.png" alt="" />
                      <div>
                        <strong>{r.title}</strong>
                        <span>
                          {formatDate(state.startDate)} · Seed {state.seed} ·{" "}
                          {state.status === "completed"
                            ? "Completed"
                            : state.pendingEventId
                              ? "Decision pending"
                              : `Day ${state.day}`}
                        </span>
                      </div>
                      <span>
                        {money(state.spentCents, state.project.currency)}
                      </span>
                      <Play size={17} />
                    </button>
                  );
                })}
              </section>
            )}
            <footer className="library-footer">
              <span>ASPEn · ECE Paris · P2027-1</span>
              <span>Local-first project simulation</span>
              <button className="text-button" onClick={() => setSettings(true)}>
                About and asset credits
              </button>
            </footer>
          </main>
        </>
      )}
      {setup && (
        <Modal title="Prepare your run" onClose={() => setSetup(null)}>
          <div className="setup-case">
            <img src="/assets/crew-cyan.png" alt="" />
            <div>
              <p className="eyebrow">{setup.sector}</p>
              <h3>{setup.title}</h3>
            </div>
          </div>
          <p className="muted">
            Activities run automatically when you continue through the calendar.
            Movement never advances project time.
          </p>
          <div className="setup-fields">
            <label>
              Project start date
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <label>
              Replay seed
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
              />
            </label>
          </div>
          <p className="footnote">
            The same case and seed preserve event uncertainty when you replay
            different decisions.
          </p>
          <button
            className="primary-button full"
            disabled={busy || !connected}
            onClick={() =>
              void act(async () => {
                const id = await start({
                  owner,
                  caseId: setup.id,
                  startDate,
                  seed: Number(seed),
                });
                activate(id);
                setSetup(null);
              })
            }
          >
            <Rocket size={18} />
            {busy ? "Starting…" : "Board The Skeld"}
          </button>
        </Modal>
      )}
      {inspect && (
        <Modal title="Project case" wide onClose={() => setInspect(null)}>
          <p className="eyebrow">{inspect.sector}</p>
          <h3 className="case-detail-title">{inspect.title}</h3>
          <p>{inspect.description}</p>
          <div className="case-detail-facts">
            <span>{inspect.deadlineDays} working-day deadline</span>
            <span>
              {money(inspect.budgetCents, inspect.currency)} budget ceiling
            </span>
            <span>{inspect.tasks.length} activities</span>
          </div>
          <h4>Assumptions</h4>
          <ul className="assumption-list">
            {inspect.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Days</th>
                  <th>Cost</th>
                  <th>Predecessors</th>
                </tr>
              </thead>
              <tbody>
                {inspect.tasks.map((t) => (
                  <tr key={t.id}>
                    <td>
                      {t.id} · {t.name}
                    </td>
                    <td>{t.duration}</td>
                    <td>{money(t.costCents, inspect.currency)}</td>
                    <td>{t.predecessors.join(", ") || "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="modal-actions">
            <button
              className="secondary-button"
              onClick={() => customize(inspect)}
            >
              Customize a copy
            </button>
            <button
              className="secondary-button"
              onClick={() =>
                download(
                  `${inspect.id}.json`,
                  JSON.stringify(inspect, null, 2),
                  "application/json",
                )
              }
            >
              <Download size={15} />
              Export case
            </button>
            <button
              className="primary-button"
              onClick={() => {
                prepareSetup(inspect);
                setInspect(null);
              }}
            >
              Begin this case
            </button>
          </div>
        </Modal>
      )}
      {task && run && (
        <Modal title="Project station" onClose={() => setTask(null)}>
          <p className="eyebrow">
            <MapPin size={13} />
            {task.room}
          </p>
          <h3 className="case-detail-title">{task.name}</h3>
          <div className="task-inspect-stats">
            <span>
              Progress
              <strong>
                {run.activities[task.id]?.worked}/{task.duration} days
              </strong>
            </span>
            <span>
              Allocation
              <strong>{money(task.costCents, run.project.currency)}</strong>
            </span>
          </div>
          <dl className="task-inspect-list">
            <dt>Predecessors</dt>
            <dd>
              {task.predecessors
                .map(
                  (id) =>
                    run.project.tasks.find((t) => t.id === id)?.name || id,
                )
                .join(", ") || "None"}
            </dd>
            <dt>Resources</dt>
            <dd>{task.resources.join(", ") || "Unassigned"}</dd>
            <dt>Status</dt>
            <dd>{run.activities[task.id]?.status}</dd>
          </dl>
          <p className="muted">
            This activity progresses automatically when you advance the calendar
            and its dependencies and resources allow it.
          </p>
          <button
            className="primary-button full"
            onClick={() => {
              setTask(null);
              setTab("calendar");
            }}
          >
            Open project calendar
          </button>
        </Modal>
      )}
      {activeEvent && showDecision && view === "play" && (
        <Modal
          title="Project event"
          wide
          onClose={() => setShowDecision(false)}
        >
          <div className="event-heading">
            <div className="event-icon">
              <AlertTriangle size={28} />
            </div>
            <div>
              <p className="eyebrow">
                {activeEvent.category} · Day {run!.day}
              </p>
              <h3>{activeEvent.title}</h3>
            </div>
          </div>
          <p className="event-description">{activeEvent.description}</p>
          <p className="eyebrow">CHOOSE YOUR RESPONSE</p>
          <div className="decision-options">
            {activeEvent.options.map((option) => (
              <button
                key={option.id}
                className={selectedOption === option.id ? "selected" : ""}
                onClick={() => setSelectedOption(option.id)}
              >
                <span className="option-radio">
                  {selectedOption === option.id && <Check size={13} />}
                </span>
                <div>
                  <strong>{option.title}</strong>
                  <p>{option.description}</p>
                </div>
              </button>
            ))}
          </div>
          <div className="modal-actions">
            <p className="footnote">
              Time is paused until you decide. Outcomes are recorded for replay.
            </p>
            <button
              className="primary-button"
              disabled={!selectedOption || busy}
              onClick={() =>
                void act(async () => {
                  await decide({
                    owner,
                    id: record!._id,
                    expectedVersion: run!.version,
                    eventId: activeEvent.id,
                    optionId: selectedOption,
                  });
                  setShowDecision(false);
                })
              }
            >
              {busy ? "Applying…" : "Confirm decision"}
            </button>
          </div>
        </Modal>
      )}
      {settings && (
        <SettingsPanel
          onClose={() => setSettings(false)}
          connected={connected}
        />
      )}
      {error && (
        <div className="toast" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            Dismiss
          </button>
        </div>
      )}
      {!connected && view === "play" && (
        <div className="connection-warning">
          <WifiOff size={14} />
          Local Convex disconnected. Your last confirmed state is shown.
        </div>
      )}
    </div>
  );
}

function SimpleHeader({
  onHome,
  title,
  actions,
}: {
  onHome: () => void;
  title: string;
  actions?: ReactNode;
}) {
  return (
    <header className="app-header">
      <button className="brand" onClick={onHome}>
        <span className="brand-mark">
          <Rocket size={21} />
        </span>
        <strong>ASPEn</strong>
      </button>
      <span className="header-section">{title}</span>
      <span className="header-spacer" />
      {actions}
    </header>
  );
}
function ClockIcon() {
  return <CalendarDays size={15} />;
}
function SettingsPanel({
  onClose,
  connected,
}: {
  onClose: () => void;
  connected: boolean;
}) {
  const [sound, setSound] = useState(audioEnabled),
    [health, setHealth] = useState<any>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const check = () =>
    fetch("/local-api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ status: "offline" }));
  useEffect(() => {
    void check();
  }, []);
  const prepare = async () => {
    setBusy(true);
    setMessage("Preparing the small local extraction model…");
    try {
      const r = await fetch("/local-api/models/prepare", { method: "POST" });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || "Model preparation failed.");
      setMessage(data.message);
      await check();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Local workspace" wide onClose={onClose}>
      <div className="settings-status">
        <span className={connected ? "positive" : "negative"}>
          {connected ? "Convex connected" : "Convex disconnected"}
        </span>
        <span className={health?.status === "ready" ? "positive" : "negative"}>
          {health?.status === "ready"
            ? "Local import service ready"
            : health
              ? "Import service offline"
              : "Checking local service…"}
        </span>
      </div>
      <h3>Small specialist AI</h3>
      <p>
        Project extraction and event classification run on this computer.
        Simulation calculations always use the tested engine.
      </p>
      <div className="model-status">
        <strong>GLiNER2.5 Small</strong>
        <span>Structured extraction · CPU · 74M parameters</span>
        <span>
          {health?.extraction_loaded ? "Loaded locally" : "Loads on demand"}
        </span>
      </div>
      <div className="model-status">
        <strong>PaddleOCR</strong>
        <span>Tiny text detection and recognition · CPU</span>
        <span>{health?.ocr_loaded ? "Loaded locally" : "Loads on demand"}</span>
      </div>
      <button
        className="secondary-button"
        disabled={busy || health?.status !== "ready"}
        onClick={prepare}
      >
        <Sparkles size={16} />
        {busy ? "Preparing…" : "Prepare local extraction model"}
      </button>
      {message && (
        <p className="model-message" role="status">
          {message}
        </p>
      )}
      <h3 className="subheading">Audio</h3>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={sound}
          onChange={(e) => {
            setSound(e.target.checked);
            setAudioEnabled(e.target.checked);
          }}
        />
        Ship ambience, footsteps and interface sounds
      </label>
      <h3 className="subheading">Simulation conventions</h3>
      <p>
        Whole working days, fixed work-package costs, finish-to-start
        dependencies and explicitly defined event effects. Each case contains
        its own reviewed assumptions. Calendar Continue controls time.
      </p>
      <h3 className="subheading">Local data</h3>
      <p>
        Cases and runs persist in the local Convex deployment. This browser’s
        workspace key identifies its records. This is a single-user development
        workspace, without production account authentication.
      </p>
      <h3 className="subheading">Credits and fidelity</h3>
      <p>
        Among Us artwork, characters and The Skeld © Innersloth LLC. This
        educational prototype is unaffiliated with Innersloth. Art and
        navigation references come from public asset archives, recorded in the
        repository’s asset credits. Movement uses original animation artwork
        with a browser runtime. The browser movement and collision
        implementation uses a walkability mask.
      </p>
    </Modal>
  );
}
