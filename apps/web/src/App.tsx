import { stationZone } from "../../../packages/world/src/office";
import { stationRoom } from "../../../packages/world/src/stations";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Compass,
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
  Map,
} from "lucide-react";
import {
  teachingCases,
  baseline,
  money,
  report,
  type ProjectCase,
  type RunState,
  type Task,
} from "@aspen/core";
import { dependenciesMet, linkLabel } from "@aspen/core";
import {
  loadControllerSettings,
  playControllerFeedback,
  saveControllerSettings,
  type ControllerCommand,
  type ControllerFeedback,
  type ControllerSettings as ControllerPreferences,
} from "../../../packages/world/src/controller";
import type { WorldHandle } from "@aspen/world";
import { MenuHints, NavigationHints } from "./ControlHints";
import { useGameNavigation } from "./useGameNavigation";
import { Ship, type OfficePanel } from "./Ship";
import { ControllerSettings } from "./ControllerSettings";
import { audioEnabled, setAudioEnabled, playSound } from "./audio";
import {
  loadWorldSettings,
  saveWorldSettings,
  type WorldSettings,
} from "./worldSettings";
import { ReleaseToast } from "./ReleaseToast";
import { Calendar } from "./Calendar";
import { Closure } from "./Closure";
import { reviewDue, lost } from "@aspen/core";
import "./learning.css";
import { Preferences } from "./Preferences";
import { useLanguage, protectContent } from "./locale";
import { charterText } from "@aspen/core";
import { translate } from "./locale";
import { type PlanAction, planChange } from "@aspen/core";
import { Investigation, StationEvidence, ChangeList } from "./Operations";
import { stationChanges, type StationChange } from "@aspen/core";
import {
  Approval,
  SupplierComparison,
  SupplierOutcome,
  supplierCase,
  type Contact,
} from "./Supplier";
import { DecisionBudget, DecisionEffects } from "./DecisionEffects";
import { Activities, Resources, Budget, Risks, Reports } from "./Panels";
import { ImportProject } from "./ImportProject";
import { Modal, projectArt, Loading, today, download, formatDate } from "./ui";
import type { Workspace } from "./workspace";

type Tab =
  | "ship"
  | "calendar"
  | "activities"
  | "resources"
  | "budget"
  | "risks"
  | "reports";
const tabs: { id: Tab; label: string; icon: typeof Compass }[] = [
  { id: "ship", label: "Aster Works", icon: Compass },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "activities", label: "Activities", icon: ClipboardList },
  { id: "resources", label: "Resources", icon: Users },
  { id: "budget", label: "Budget", icon: Wallet },
  { id: "risks", label: "Risks", icon: ShieldAlert },
  { id: "reports", label: "Reports", icon: ChartNoAxesCombined },
];
export function App({
  workspace,
  workspaceControls,
}: {
  workspace: Workspace;
  workspaceControls?: ReactNode;
}) {
  const {
    mode,
    connected,
    activeRunKey,
    library,
    records,
    start,
    advance,
    decide,
    plan: savePlan,
    replay,
    saveCase,
  } = workspace;
  const [activeId, setActiveId] = useState(
      () => localStorage.getItem(activeRunKey) || "",
    ),
    [tab, setTab] = useState<Tab>("ship"),
    [view, setView] = useState<"play" | "library" | "import">("library"),
    [setup, setSetup] = useState<ProjectCase | null>(null),
    [inspect, setInspect] = useState<ProjectCase | null>(null),
    [edit, setEdit] = useState<ProjectCase | undefined>(),
    [task, setTask] = useState<Task | null>(null),
    [settings, setSettings] = useState(false),
    [officePanel, setOfficePanel] = useState<OfficePanel>(null),
    [map, setMap] = useState(false),
    [pause, setPause] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [startDate, setStartDate] = useState(today),
    [seed, setSeed] = useState("42"),
    [showDecision, setShowDecision] = useState(true),
    [contact, setContact] = useState<Contact>("lobby"),
    [reviewSupply, setReviewSupply] = useState(false),
    [approved, setApproved] = useState(false),
    [selectedOption, setSelectedOption] = useState("");
  const [controller, setController] = useState(loadControllerSettings);
  const [ending, setEnding] = useState(false);
  const [overnight, setOvernight] = useState(false);
  const [worldSettings, setWorldSettings] = useState(loadWorldSettings);
  const app = useRef<HTMLDivElement>(null);
  const world = useRef<WorldHandle | null>(null);
  const controllerRef = useRef(controller);
  const updateController = useCallback((settings: ControllerPreferences) => {
    controllerRef.current = settings;
    setController(settings);
    saveControllerSettings(settings);
  }, []);
  const updateWorldSettings = useCallback((settings: WorldSettings) => {
    setWorldSettings(settings);
    saveWorldSettings(settings);
  }, []);
  const closeSettings = useCallback(() => setSettings(false), []);
  const record = records?.find((r) => r._id === activeId),
    run = record?.state;
  const projects = [
    ...teachingCases,
    ...(library || []).map((r) => r.document),
  ];
  const language = useLanguage();
  protectContent([...projects, ...(run ? [run.project] : [])]);
  const activeEvent = run?.project.events.find(
    (e) => e.id === run.pendingEventId,
  );
  const concession = activeEvent?.options.find((o) => o.id === selectedOption)
    ?.effects.acceptanceChange;
  const operations = run?.project.origin === "teaching";
  const episode = !!run && supplierCase(run);
  const supplierPending = episode && activeEvent?.id === "supplier-delay";
  const supplied = episode && !!run.decisions["supplier-delay"];
  const choose = (id: string) => {
    if (selectedOption !== id) {
      setApproved(false);
      if (contact === "client") setContact("lobby");
    }
    setSelectedOption(id);
  };
  const [changes, setChanges] = useState<StationChange[]>([]);
  const [flash, setFlash] = useState(false);
  const [consult, setConsult] = useState(false);
  const [updates, setUpdates] = useState(false);
  useEffect(() => {
    setChanges([]);
    setFlash(false);
    setUpdates(false);
  }, [activeId]);
  useEffect(() => {
    if (!flash || overnight) return;
    const timer = setTimeout(() => setFlash(false), 3200);
    return () => clearTimeout(timer);
  }, [flash, overnight, changes]);
  const meet = (id: Contact) => {
    setContact(id);
    setConsult(true);
    setShowDecision(true);
    setReviewSupply(false);
    setTask(null);
    setUpdates(false);
  };
  const selectTask = (t: Task) => {
    setTask(t);
    setShowDecision(false);
    setReviewSupply(false);
    setUpdates(false);
    setOfficePanel(null);
  };
  const review = () => {
    setShowDecision(false);
    setReviewSupply(true);
    setUpdates(false);
    setTask(null);
  };
  const openEvent = () => {
    setReviewSupply(false);
    setTask(null);
    setUpdates(false);
    setShowDecision(true);
  };
  const playing = view === "play" && !!run;
  const overlay = overnight
    ? "overnight"
    : settings
      ? "settings"
      : playing && updates
        ? "changes"
        : playing && supplied && reviewSupply
          ? "supply"
          : playing && activeEvent && showDecision
            ? "event"
            : playing && task
              ? "station"
              : inspect
                ? "inspect"
                : setup
                  ? "setup"
                  : playing && map && tab === "ship"
                    ? "map"
                    : playing && pause
                      ? "pause"
                      : playing && tab === "ship" && officePanel
                        ? "office"
                        : null;
  const investigating =
    operations &&
    !!overlay &&
    ["changes", "supply", "event", "station"].includes(overlay);
  const dismiss = () => {
    setUpdates(false);
    setReviewSupply(false);
    setTask(null);
    setShowDecision(false);
  };
  const roaming = playing && tab === "ship" && !overlay;
  const openShipMap = () => {
    setPause(false);
    setTab("ship");
    setMap(true);
  };
  const switchTab = (direction: number) => {
    setTab((current) => {
      const index = tabs.findIndex((entry) => entry.id === current);
      return tabs[(index + direction + tabs.length) % tabs.length].id;
    });
  };
  const goBack = (): ControllerFeedback | undefined => {
    switch (overlay) {
      case "settings":
        closeSettings();
        break;
      case "changes":
        setUpdates(false);
        break;
      case "supply":
        setReviewSupply(false);
        break;
      case "event":
        setShowDecision(false);
        break;
      case "station":
        setTask(null);
        break;
      case "inspect":
        setInspect(null);
        break;
      case "setup":
        setSetup(null);
        break;
      case "office":
        setOfficePanel(null);
        break;
      case "map":
        setMap(false);
        break;
      case "pause":
        setPause(false);
        break;
      default:
        if (view === "import") setView("library");
        else if (playing && tab !== "ship") setTab("ship");
        else if (roaming) setPause(true);
        else return;
    }
    return "back";
  };
  const onCommand = (
    command: ControllerCommand,
  ): ControllerFeedback | undefined => {
    const reportDialog =
      document.querySelector<HTMLDialogElement>(".pm-document[open]");
    if (reportDialog) {
      if (command === "back") {
        reportDialog.close();
        return "back";
      }
      return;
    }
    if (overnight) {
      setOvernight(false);
      return;
    }
    switch (command) {
      case "back":
        return goBack();
      case "menu":
        if (overlay === "settings" || overlay === "pause") return goBack();
        if (overlay) return;
        if (playing) setPause(true);
        else setSettings(true);
        return "confirm";
      case "map":
        if (overlay === "map") return goBack();
        if (!roaming) return;
        openShipMap();
        return "confirm";
      case "previousTab":
      case "nextTab":
        if (!playing || overlay) return;
        switchTab(command === "previousTab" ? -1 : 1);
        return "tab";
      case "interact":
        if (roaming && world.current?.interact()) return "station";
    }
  };
  const hints = useGameNavigation({
    root: app,
    settings: controller,
    screen:
      overlay === "setup"
        ? `setup:${connected}`
        : (overlay ?? (playing ? `play:${tab}` : view)),
    roaming,
    onMove: (x, y) => world.current?.setControllerDirection(x, y),
    onCommand,
  });
  useEffect(() => {
    if (records && activeId && run) {
      setView("play");
      const saved = sessionStorage.getItem(activeRunKey + ".view." + activeId);
      if (saved) {
        try {
          const context = JSON.parse(saved);
          if (tabs.some((t) => t.id === context.tab)) setTab(context.tab);
          if (context.taskId)
            setTask(
              run.project.tasks.find((t) => t.id === context.taskId) ?? null,
            );
        } catch {
          /* Ignore obsolete navigation preferences. */
        }
      }
    }
  }, [records === undefined]);
  useEffect(() => {
    if (playing)
      sessionStorage.setItem(
        activeRunKey + ".view." + activeId,
        JSON.stringify({ tab, taskId: task?.id }),
      );
  }, [playing, tab, task?.id, activeId]);
  useEffect(() => {
    setConsult(false);
    setContact("lobby");
    setReviewSupply(false);
    setApproved(false);
    setSelectedOption("");
    setShowDecision(true);
  }, [activeId, run?.pendingEventId]);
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
    setEnding(false);
    setActiveId(id);
    localStorage.setItem(activeRunKey, id);
    setView("play");
    setTab("ship");
    setTask(null);
    setOfficePanel(null);
    setMap(false);
    setPause(false);
    playSound("select");
  };
  const playRunFeedback = (before: RunState, after: RunState) => {
    const entries = after.log.slice(before.log.length);
    if (entries.some((entry) => entry.type === "risk"))
      void playControllerFeedback(controllerRef.current, "risk");
    else if (entries.some((entry) => entry.type === "event"))
      void playControllerFeedback(controllerRef.current, "event");
  };
  useEffect(() => {
    if (!overnight) return;
    const scene = world.current;
    const duration = 4200;
    scene?.setOvernight(duration);
    const timer = window.setTimeout(() => setOvernight(false), duration);
    return () => {
      clearTimeout(timer);
      scene?.setOvernight(0);
    };
  }, [overnight]);
  const advanceTo = (targetDay: number) => {
    if (!record || !run) return;
    if (reviewDue(run)) {
      setTask(null);
      setTab("resources");
      return;
    }
    void act(async () => {
      const next = await advance({
        id: record._id,
        expectedVersion: run.version,
        targetDay,
      });
      if (operations) {
        const diff = stationChanges(run, next);
        setChanges(diff);
        setFlash(
          diff.length > 0 &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        );
      }
      if (
        next.status !== "completed" &&
        targetDay === run.day + 1 &&
        next.day > run.day &&
        world.current &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        setOvernight(true);
      playRunFeedback(run, next);
      if (next.status === "completed" && run.status !== "completed") {
        setFlash(false);
        setUpdates(false);
        setEnding(true);
      }
      if (reviewDue(next)) setTab("resources");
    });
  };
  const restart = () => {
    if (!record) return;
    void act(async () => {
      const id = await replay({ id: record._id });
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
  const onPlan = (action: PlanAction) => {
    if (!record || !run || busy) return;
    void act(async () => {
      await savePlan({ id: record._id, expectedVersion: run.version, action });
      setTask(null);
    });
  };
  const panel = (): ReactNode => {
    if (!run) return null;
    switch (tab) {
      case "calendar":
        return (
          <Calendar
            changeSummary={
              changes.filter((c) => c.label === "Risk realized").length
                ? "Risk realized · " + changes[0].reason
                : changes.filter((c) => c.label === "Work complete").length +
                  " completed · " +
                  changes.filter((c) => c.label === "Blocked").length +
                  " blockers changed"
            }
            onChanges={
              operations && changes.length ? () => setUpdates(true) : undefined
            }
            onBriefing={
              supplied && !activeEvent ? () => setReviewSupply(true) : undefined
            }
            run={run}
            busy={busy}
            onAdvance={advanceTo}
          />
        );
      case "activities":
        return <Activities run={run} onTask={selectTask} />;
      case "resources":
        return <Resources run={run} onPlan={onPlan} busy={busy} />;
      case "budget":
        return <Budget run={run} />;
      case "risks":
        return <Risks run={run} onPlan={onPlan} busy={busy} />;
      case "reports":
        return (
          <Reports
            runId={record!._id}
            onPlan={onPlan}
            busy={busy}
            run={run}
            otherRuns={(records || []).filter((r) => r._id !== activeId)}
            onReplay={restart}
          />
        );
      default:
        return null;
    }
  };
  const returnNotice = playing &&
    !overlay &&
    run?.status !== "completed" &&
    run?.availability?.some((a) => a.returnDay === null && lost(a)) && (
      <button className="review-return" onClick={() => setTab("resources")}>
        Return unknown · Forecast assumes return at review
      </button>
    );
  const interfaceContent = (
    <div
      ref={app}
      data-input-mode={hints.mode}
      className={`app ${investigating ? "investigating" : ""} ${flash ? "ops-flash" : ""} ${view === "play" && tab === "ship" ? "in-ship" : ""}`}
    >
      <div
        className="game-content"
        inert={
          !investigating &&
          !!overlay &&
          overlay !== "map" &&
          overlay !== "office"
        }
      >
        {view === "play" && run ? (
          <>
            <div
              className={
                overnight
                  ? "world-layer overnight"
                  : tab === "ship" || investigating
                    ? "world-layer"
                    : "world-layer hidden"
              }
            >
              <Ship
                key={activeId + language}
                run={run}
                saveKey={activeRunKey + ".office.1." + activeId}
                inspection={
                  !investigating
                    ? undefined
                    : task
                      ? stationZone(stationRoom(run, task))
                      : overlay === "event" && supplierPending
                        ? contact
                        : overlay === "event" && activeEvent
                          ? stationZone(
                              stationRoom(
                                run,
                                run.project.tasks.find(
                                  (t) => t.id === activeEvent.taskId,
                                )!,
                              ),
                            )
                          : overlay === "supply" && !run.activities["C-fit"]
                            ? "legal"
                            : "it"
                }
                changes={changes}
                highlighted={flash && !overnight}
                approval={!!concession && !approved}
                onDecision={openEvent}
                onReview={review}
                panel={overlay === "office" ? officePanel : null}
                onPanel={setOfficePanel}
                onPause={() => setPause(true)}
                onHome={() => setView("library")}
                onSettings={() => setSettings(true)}
                onTask={selectTask}
                onActivities={() => setTab("activities")}
                onResources={() => setTab("resources")}
                onBudget={() => setTab("budget")}
                onCalendar={() => setTab("calendar")}
                world={world}
                map={overlay === "map"}
                onMapChange={setMap}
                paused={!roaming && overlay !== "office"}
                selectedResponse={selectedOption}
                onSupplier={(role) => {
                  setOfficePanel(null);
                  if (supplierPending) meet(role);
                  else if (activeEvent) openEvent();
                  else review();
                }}
                minorIssues={
                  episode && !run.decisions["calibration-drift"]
                    ? 0
                    : worldSettings.minorIssues
                }
                moveSpeed={worldSettings.speed}
              />
            </div>
            {tab !== "ship" && (
              <div style={{ display: "contents" }} inert={investigating}>
                <>
                  <header className="app-header">
                    <button
                      className="brand"
                      onClick={() => setView("library")}
                    >
                      <img className="brand-mark" src="/icon.svg" alt="" />
                      <strong>ASPEn</strong>
                    </button>
                    <div className="header-section">
                      {tabs.find((t) => t.id === tab)?.label}
                    </div>
                    <span className="header-project">{run.project.title}</span>
                    <div className="header-controls">
                      {hints.mode === "controller" && <MenuHints />}
                      <span
                        className={`connection-badge ${connected ? "online" : ""}`}
                      >
                        {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
                        <span>
                          {connected
                            ? mode === "local"
                              ? "Local workspace"
                              : "Hosted workspace"
                            : "Connecting"}
                        </span>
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
                  <main className="panel-main">
                    {returnNotice}
                    {panel()}
                  </main>
                </>
              </div>
            )}
            <nav
              className="bottom-nav"
              aria-label="Project views"
              inert={!!overlay && !investigating}
            >
              <button
                type="button"
                className="tab-step"
                aria-label="Previous project view"
                onClick={() => switchTab(-1)}
              >
                <kbd>{hints.previousTab}</kbd>
              </button>
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  className={tab === id ? "active" : ""}
                  aria-current={tab === id ? "page" : undefined}
                  onClick={() => {
                    if (investigating) dismiss();
                    setEnding(false);
                    setTab(id);
                    if (id === "ship") world.current?.overview();
                  }}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                  {id === "risks" && activeEvent && <i className="nav-badge" />}
                </button>
              ))}
              <button
                type="button"
                className="tab-step"
                aria-label="Next project view"
                onClick={() => switchTab(1)}
              >
                <kbd>{hints.nextTab}</kbd>
              </button>
            </nav>
            {supplied && !activeEvent && !overlay && tab === "ship" && (
              <button
                className="pending-event-button supply-review"
                onClick={() => setReviewSupply(true)}
              >
                Supplier briefing · D{run.day}
              </button>
            )}
            {activeEvent && !overlay && (!operations || tab !== "ship") && (
              <button
                className="pending-event-button"
                data-controller-start=""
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
                workspaceMode={mode}
                onCancel={() => setView("library")}
                onSave={async (project) => {
                  await saveCase({ document: project });
                  setView("library");
                }}
              />
            </main>
          </>
        ) : (
          <main className="library-page">
            <div className="orbit" />
            <header className="library-header">
              <div className="brand">
                <img className="brand-mark" src="/icon.svg" alt="" />
                <strong>ASPEn</strong>
                <span>Project simulator</span>
              </div>
              <div className="library-actions">
                {!!records?.length && (
                  <a href="#saved">
                    <FolderOpen size={18} />
                    Saved runs
                  </a>
                )}
                <button
                  aria-label="Import your project"
                  onClick={() => {
                    setEdit(undefined);
                    setView("import");
                  }}
                >
                  <Upload size={18} />
                  Import<span> your project</span>
                </button>
                <button
                  className="settings"
                  onClick={() => setSettings(true)}
                  aria-label="Local AI and settings"
                >
                  <Settings size={21} />
                </button>
              </div>
            </header>
            <div className="library-hero">
              <p className="eyebrow">
                <MapPin size={16} /> ASTER WORKS
              </p>
              <h1>Choose a project</h1>
              <p>
                {mode === "local"
                  ? "Local workspace · saved in this browser"
                  : "Hosted workspace · saved to your account"}
              </p>
              {hints.mode === "controller" && <MenuHints canGoBack={false} />}
            </div>
            {workspaceControls && (
              <div className="workspace-options">{workspaceControls}</div>
            )}
            <section id="cases" className="case-library">
              {!library || !records ? (
                <Loading
                  text={
                    connected
                      ? "Loading your workspace…"
                      : "Connecting to your hosted workspace…"
                  }
                />
              ) : (
                <div className="case-grid">
                  {projects.map((project, i) => {
                    const plan = baseline(project);
                    return (
                      <article key={project.id} className="case-card">
                        <div className="case-art">
                          <img src={projectArt(project.id)} alt="" />
                          <span>
                            {project.origin === "teaching"
                              ? "Case " + String(i + 1).padStart(2, "0")
                              : "Your project"}
                          </span>
                        </div>
                        <div className="case-card-body">
                          <span className="eyebrow">{project.sector}</span>
                          <h3>{project.title}</h3>
                          <p>
                            {project.description ||
                              "A project case reviewed by you."}
                          </p>
                          <div className="case-stats">
                            <span>
                              <CalendarDays size={17} />
                              {plan.day} baseline days
                            </span>
                            <span>
                              <Wallet size={17} />
                              {money(project.budgetCents, project)}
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
                              data-controller-start={i === 0 ? "" : undefined}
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
              <section id="saved" className="recent-runs">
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
                      <img src={projectArt(state.project.id)} alt="" />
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
                      <span>{money(state.spentCents, state.project)}</span>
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
        )}
      </div>
      {overlay === "setup" && setup && (
        <Modal title="Prepare your run" onClose={() => setSetup(null)}>
          <div className="setup-case">
            <img src={projectArt(setup.id)} alt="" />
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
            data-controller-start=""
            disabled={busy || !connected}
            onClick={() =>
              void act(async () => {
                const id = await start({
                  caseId: setup.id,
                  startDate,
                  seed: Number(seed),
                });
                activate(id);
                setSetup(null);
              })
            }
          >
            <Compass size={18} />
            {busy ? "Starting…" : "Board Aster Works"}
          </button>
        </Modal>
      )}
      {overlay === "inspect" && inspect && (
        <Modal title="Project case" wide onClose={() => setInspect(null)}>
          <img className="case-banner" src={projectArt(inspect.id)} alt="" />
          <p className="eyebrow">{inspect.sector}</p>
          <h3 className="case-detail-title">{inspect.title}</h3>
          <p>{inspect.description}</p>
          <div className="case-detail-facts">
            <span>{inspect.deadlineDays} working-day deadline</span>
            <span>{money(inspect.budgetCents, inspect)} budget ceiling</span>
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
                    <td>{money(t.costCents, inspect)}</td>
                    <td>
                      {t.predecessors.map((p) => linkLabel(p)).join(", ") ||
                        "None"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="modal-actions">
            <button
              className="secondary-button"
              translate="no"
              onClick={() =>
                download(
                  inspect.id + "-charter.md",
                  charterText(inspect, {
                    fr: language === "fr",
                    local: (text) =>
                      inspect.origin === "teaching" ? translate(text) : text,
                  }),
                  "text/markdown",
                )
              }
            >
              {language === "fr"
                ? "Télécharger la charte provisoire"
                : "Download draft charter"}
            </button>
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
      {overlay === "changes" && run && (
        <Investigation
          enabled
          title="Latest changes"
          onClose={() => setUpdates(false)}
        >
          <ChangeList run={run} changes={changes} onTask={selectTask} />
        </Investigation>
      )}
      {overlay === "station" && task && run && (
        <Investigation
          enabled={operations}
          title="Project station"
          onClose={() => setTask(null)}
        >
          <p className="eyebrow">
            <MapPin size={13} />
            {stationRoom(run, task)}
          </p>
          <h3 className="case-detail-title">{task.name}</h3>
          {operations && (
            <>
              <StationEvidence run={run} task={task} />
              {supplied && task.id.startsWith("C") && (
                <button className="text-button" onClick={review}>
                  Review supplier execution
                </button>
              )}
            </>
          )}
          <div className="task-inspect-stats">
            <span>
              Progress
              <strong>
                {run.activities[task.id]?.worked}/{task.duration} days
              </strong>
            </span>
            <span>
              Allocation
              <strong>{money(task.costCents, run.project)}</strong>
            </span>
          </div>
          <dl className="task-inspect-list">
            <dt>Predecessors</dt>
            <dd>
              {task.predecessors
                .map((link) =>
                  linkLabel(
                    link,
                    run.project.tasks.find((t) => t.id === link.id)?.name ||
                      link.id,
                  ),
                )
                .join(", ") || "None"}
            </dd>
            <dt>Resources</dt>
            <dd>
              {task.supplierWait
                ? "Supplier lead time · no staff reserved"
                : task.resources.join(", ") || "Unassigned"}
            </dd>
            {!operations && (
              <>
                <dt>Status</dt>
                <dd>
                  {dependenciesMet(run, task)
                    ? run.activities[task.id]?.status === "waiting"
                      ? "Waiting for calendar advancement and available resources"
                      : run.activities[task.id]?.status
                    : "Blocked until all predecessors are complete"}
                </dd>
              </>
            )}
          </dl>
          {!operations && (
            <p className="muted">
              This activity progresses automatically when you advance the
              calendar and its dependencies and resources allow it.
            </p>
          )}
          {run.status === "running" &&
            run.activities[task.id].status === "waiting" &&
            !task.supplierWait && (
              <Planning run={run} task={task} busy={busy} onPlan={onPlan} />
            )}
          <div className="station-actions">
            {run.status !== "completed" &&
              !run.pendingEventId &&
              dependenciesMet(run, task) &&
              run.activities[task.id]?.status !== "done" && (
                <button
                  className="primary-button full"
                  disabled={busy}
                  onClick={() => {
                    setTask(null);
                    advanceTo(run.day + 1);
                  }}
                >
                  Advance one working day
                </button>
              )}
            <button
              className="primary-button full"
              data-controller-start=""
              onClick={() => {
                setTask(null);
                if (activeEvent?.taskId === task.id) setShowDecision(true);
                else setTab("calendar");
              }}
            >
              {activeEvent?.taskId === task.id
                ? "Review pending decision"
                : "Open project calendar"}
            </button>
          </div>
        </Investigation>
      )}
      {overlay === "supply" && run && (
        <Investigation
          enabled={operations}
          title="Supplier briefing"
          wide
          onClose={() => setReviewSupply(false)}
        >
          <SupplierOutcome run={run} />
          <ChangeList run={run} changes={changes} onTask={selectTask} />
          <div className="modal-actions">
            <button
              className="secondary-button"
              onClick={() => {
                setReviewSupply(false);
                setTab("ship");
              }}
            >
              Office
            </button>
            <button
              className="primary-button"
              onClick={() => {
                setReviewSupply(false);
                setTab("calendar");
              }}
            >
              Open calendar
            </button>
          </div>
        </Investigation>
      )}
      {overlay === "event" && activeEvent && (
        <Investigation
          enabled={operations}
          title="Project event"
          wide
          onClose={() => setShowDecision(false)}
        >
          {supplierPending ? (
            <SupplierComparison
              run={run!}
              selected={selectedOption}
              onSelect={choose}
              contact={contact}
              onContact={setContact}
              consulting={consult}
              onCompare={() => setConsult(false)}
              onMeet={meet}
            />
          ) : (
            <>
              {supplied && activeEvent.id === "calibration-drift" && (
                <>
                  <SupplierOutcome run={run!} compact />
                  <button className="text-button" onClick={review}>
                    Review supplier execution
                  </button>
                </>
              )}
              <div className="event-heading major-event">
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
                {activeEvent.options.map((option, index) => (
                  <button
                    key={option.id}
                    data-controller-start={index === 0 ? "" : undefined}
                    className={selectedOption === option.id ? "selected" : ""}
                    aria-pressed={selectedOption === option.id}
                    onClick={() => choose(option.id)}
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
            </>
          )}
          {!supplierPending &&
            selectedOption &&
            activeEvent.options
              .filter((option) => option.id === selectedOption)
              .map((option) => (
                <DecisionEffects
                  key={option.id}
                  project={run!.project}
                  option={option}
                />
              ))}
          {selectedOption && (
            <DecisionBudget run={run!} optionId={selectedOption} />
          )}
          {operations && <h3 className="ops-section">Decision record</h3>}
          <div
            className={
              episode && concession && !approved
                ? "ops-confirm"
                : "ops-confirmed"
            }
          >
            {concession && (
              <Approval
                key={selectedOption}
                option={activeEvent.options.find(
                  (o) => o.id === selectedOption,
                )!}
                approved={approved}
                onRequest={() => setContact("client")}
                onApprove={() => setApproved(true)}
              />
            )}
            <div className="modal-actions">
              <p className="footnote">
                {selectedOption
                  ? activeEvent.options.find((o) => o.id === selectedOption)
                      ?.title
                  : "Choose a response to review it."}{" "}
                · Time paused
              </p>
              <button
                className="primary-button"
                disabled={
                  !selectedOption || busy || (!!concession && !approved)
                }
                onClick={() =>
                  void act(async () => {
                    const next = await decide({
                      id: record!._id,
                      expectedVersion: run!.version,
                      eventId: activeEvent.id,
                      optionId: selectedOption,
                      approved,
                    });
                    playRunFeedback(run!, next);
                    setShowDecision(false);
                  })
                }
              >
                {busy ? "Applying…" : "Confirm decision"}
              </button>
            </div>
          </div>
        </Investigation>
      )}
      {overlay === "pause" && (
        <Modal title="Project menu" onClose={() => setPause(false)}>
          <div className="project-menu">
            <button
              className="primary-button"
              data-controller-start=""
              onClick={() => setPause(false)}
            >
              <Play size={18} /> Resume
            </button>
            {activeEvent && (
              <button
                className="secondary-button"
                onClick={() => {
                  setPause(false);
                  setShowDecision(true);
                }}
              >
                <AlertTriangle size={18} /> Review pending decision
              </button>
            )}
            <button className="secondary-button" onClick={openShipMap}>
              <Map size={18} /> Station map
            </button>
            <button
              className="secondary-button"
              onClick={() => setSettings(true)}
            >
              <Settings size={18} /> Settings
            </button>
            <button
              className="secondary-button"
              onClick={() => {
                setPause(false);
                setView("library");
              }}
            >
              <FolderOpen size={18} /> Project library
            </button>
          </div>
        </Modal>
      )}
      {playing && run?.status === "completed" && ending && !overlay && (
        <Closure
          run={run}
          onClose={() => setEnding(false)}
          onHome={() => {
            setEnding(false);
            setView("library");
            localStorage.removeItem(activeRunKey);
          }}
          onReports={(compare) => {
            setEnding(false);
            setTab("reports");
            if (compare)
              requestAnimationFrame(() =>
                document.getElementById("compare-replay")?.focus(),
              );
          }}
        />
      )}
      {tab === "ship" && returnNotice}
      {overlay === "settings" && (
        <SettingsPanel
          onClose={closeSettings}
          mode={mode}
          connected={connected}
          controller={controller}
          onControllerChange={updateController}
          worldSettings={worldSettings}
          onWorldSettingsChange={updateWorldSettings}
        />
      )}
      {flash && !overnight && (
        <div className="ops-skip">
          <button
            onClick={() => {
              setFlash(false);
              setUpdates(true);
            }}
          >
            D{run?.day} · {changes.length} changes
            {changes.some((c) => c.label === "Risk realized")
              ? " · Risk realized"
              : ""}
          </button>
          <button onClick={() => setFlash(false)}>Skip highlights</button>
        </div>
      )}
      {overnight && (
        <div className="day-sky">
          <div className="sun-track">
            <i />
          </div>
          <button onClick={() => setOvernight(false)}>Skip transition</button>
        </div>
      )}
      <ReleaseToast hidden={!!error || busy || !connected} />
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
          Hosted workspace disconnected. Your last confirmed state is shown.
        </div>
      )}
    </div>
  );
  return (
    <NavigationHints.Provider value={hints}>
      {interfaceContent}
    </NavigationHints.Provider>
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
        <img className="brand-mark" src="/icon.svg" alt="" />
        <strong>ASPEn</strong>
      </button>
      <span className="header-section">{title}</span>
      <span className="header-spacer" />
      {actions}
    </header>
  );
}
function SettingsPanel({
  onClose,
  mode,
  connected,
  controller,
  onControllerChange,
  worldSettings,
  onWorldSettingsChange,
}: {
  onClose: () => void;
  mode: Workspace["mode"];
  connected: boolean;
  controller: ControllerPreferences;
  onControllerChange: (settings: ControllerPreferences) => void;
  worldSettings: WorldSettings;
  onWorldSettingsChange: (settings: WorldSettings) => void;
}) {
  const [sound, setSound] = useState(audioEnabled),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const prepare = async () => {
    setBusy(true);
    setMessage("Preparing the small local extraction model…");
    try {
      const { inference } = await import("./imports/inference");
      await inference().warmup();
      setMessage("GLiNER is ready in this tab.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Settings" wide onClose={onClose}>
      <Preferences />
      <ControllerSettings settings={controller} onChange={onControllerChange} />
      <div className="settings-status">
        <span className={connected ? "positive" : "negative"}>
          {mode === "local"
            ? "Local workspace"
            : connected
              ? "Hosted workspace connected"
              : "Hosted workspace disconnected"}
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
        <span>297 MB on first use, plus the WASM runtime</span>
      </div>
      <div className="model-status">
        <strong>PaddleOCR</strong>
        <span>Tiny text detection and recognition · CPU</span>
        <span>6.3 MB for images and scans</span>
      </div>
      <button className="secondary-button" disabled={busy} onClick={prepare}>
        <Sparkles size={16} />
        {busy ? "Preparing…" : "Prepare local extraction model"}
      </button>
      {message && (
        <p className="model-message" role="status">
          {message}
        </p>
      )}
      <h3 className="subheading">World</h3>
      <div className="controller-options">
        <label>
          <span>
            Movement speed{" "}
            <output>{Math.round(worldSettings.speed * 100)}%</output>
          </span>
          <input
            aria-label="Movement speed"
            type="range"
            min="50"
            max="300"
            step="5"
            value={Math.round(worldSettings.speed * 100)}
            onChange={(e) =>
              onWorldSettingsChange({
                ...worldSettings,
                speed: e.target.valueAsNumber / 100,
              })
            }
          />
        </label>
      </div>
      <label className="checkbox-label">
        Minor office problems
        <select
          value={worldSettings.minorIssues}
          onChange={(e) =>
            onWorldSettingsChange({
              ...worldSettings,
              minorIssues: Number(
                e.target.value,
              ) as WorldSettings["minorIssues"],
            })
          }
        >
          <option value="0">Off</option>
          <option value="1">1 per shift</option>
          <option value="2">2 per shift</option>
          <option value="4">4 per shift</option>
        </select>
      </label>
      <p>
        Yellow alerts affect office morale, trust and productivity. Turning them
        off pauses the shift. Changes to the count apply next shift. Red project
        decisions always stay on.
      </p>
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
        Office ambience, footsteps and interface sounds
      </label>
      <h3 className="subheading">Simulation conventions</h3>
      <p>
        Whole working days, fixed work-package costs, finish-to-start
        dependencies and explicitly defined event effects. Each case contains
        its own reviewed assumptions. Calendar Continue controls time.
      </p>
      <h3 className="subheading">Workspace storage</h3>
      <p>
        {mode === "local"
          ? "Cases and runs are saved in this browser. Export important cases and reports before clearing site data."
          : "Reviewed cases and runs are saved in Convex and available when you sign in on another device."}
      </p>
      <h3 className="subheading">Credits and fidelity</h3>
      <p>
        The station and case illustrations were generated for ASPEn. The crew
        designs, animations, navigation and synthesized audio were created in
        this repository. Asset prompts and provenance are recorded in
        ASSET_CREDITS.md.
      </p>
    </Modal>
  );
}

function Planning({
  run,
  task,
  busy,
  onPlan,
}: {
  run: RunState;
  task: Task;
  busy: boolean;
  onPlan: (a: PlanAction) => void;
}) {
  const options = (["priority", "defer"] as const).map((kind) => {
    const action = { kind, target: task.id };
    try {
      const preview = planChange(run, action);
      const delta = preview.log.at(-1)!.impact!;
      return (
        <button
          key={kind}
          className="secondary-button"
          disabled={busy}
          onClick={() => onPlan(action)}
        >
          {kind === "priority" ? "Prioritize" : "Defer one day"} · D
          {delta.before} → D{delta.after}
        </button>
      );
    } catch {
      return null;
    }
  });
  return (
    <div className="decision-effects">
      <h4>Plan the work</h4>
      <p>
        {run.priorityId === task.id ? "First in line. " : ""}Priority applies
        when ready, replaces the previous priority and never interrupts active
        work. Only ready work that preserves the forecast finish can be
        deferred.
      </p>
      {task.resources.map((id) => {
        const pool = run.project.resources.find((r) => r.id === id)!;
        const holders = run.project.tasks.filter(
          (t) =>
            t.resources.includes(id) &&
            run.activities[t.id].status === "active",
        );
        return (
          <p key={id}>
            {pool.name} · {pool.capacity - holders.length}/{pool.capacity}{" "}
            available{" "}
            {holders.length > 0 &&
              " · assigned to " + holders.map((t) => t.name).join(", ")}
          </p>
        );
      })}
      <div className="button-row">{options}</div>
    </div>
  );
}
