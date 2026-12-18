import { charterFields } from "./imports/charter";
import { CurrencyOptions } from "./Preferences";
import { EventEditor } from "./EventEditor";
import { preferredCurrency, useLanguage } from "./locale";
import { useRef, useState } from "react";
import {
  Upload,
  FileSpreadsheet,
  FileJson,
  Image,
  Plus,
  Trash2,
  Save,
  Sparkles,
  AlertTriangle,
  Check,
  Code2,
} from "lucide-react";
import {
  currencyScale,
  minorUnits,
  checkBaseCurrency,
  roomName,
  draftCurrency,
  draftRows,
  projectFromRows,
  rooms,
  suggestEvents,
  suggestRoom,
  validateCase,
  governanceFields,
  teachingCases,
  type ProjectCase,
  type TaskRow,
  type ImportDraft,
} from "@aspen/core";
import type { Workspace } from "./workspace";

function caseRows(project: ProjectCase): TaskRow[] {
  return project.tasks.map((t) => ({
    id: t.id,
    name: t.name,
    duration: String(t.duration),
    cost: String(t.costCents / (project.minorPerUnit ?? 100)),
    predecessors: t.predecessors.map((p) => p.id).join(", "),
    predecessorLinks: Object.fromEntries(
      t.predecessors
        .filter((p) => p.type !== "FS" || p.lagDays !== 0)
        .map((p) => [p.id, { type: p.type, lagDays: p.lagDays }]),
    ),
    resources: t.resources.join(", "),
    resourceCapacities: Object.fromEntries(
      project.resources
        .filter((r) => t.resources.includes(r.id))
        .map((r) => [r.id, r.capacity]),
    ),
    room: t.room,
    autonomousAfterStart: t.autonomousAfterStart,
    startDate: t.notBeforeDate,
  }));
}

export function ImportProject({
  onSave,
  onCancel,
  initial,
  workspaceMode,
}: {
  onSave: (project: ProjectCase) => Promise<void>;
  onCancel: () => void;
  initial?: ProjectCase;
  workspaceMode: Workspace["mode"];
}) {
  const language = useLanguage();
  const [drafts, setDrafts] = useState<ImportDraft[]>([]),
    [operation, setOperation] = useState<"reading" | "saving" | null>(null),
    [error, setError] = useState(""),
    [sheet, setSheet] = useState(""),
    [useAi, setUseAi] = useState(false),
    [plannedStartDate, setPlannedStartDate] = useState(
      initial?.plannedStartDate || "",
    ),
    [hours, setHours] = useState(8);
  const busy = operation !== null;
  const [rows, setRows] = useState<TaskRow[]>(() =>
    initial ? caseRows(initial) : [],
  );
  const [title, setTitle] = useState(initial?.title || ""),
    [description, setDescription] = useState(initial?.description || ""),
    [budget, setBudget] = useState(
      initial
        ? String(initial.budgetCents / (initial.minorPerUnit ?? 100))
        : "",
    ),
    [deadline, setDeadline] = useState(
      initial ? String(initial.deadlineDays) : "",
    ),
    [currency, setCurrency] = useState<string>(
      initial?.currency || preferredCurrency(),
    ),
    [step, setStep] = useState(initial ? 2 : 1),
    [rules, setRules] = useState(initial?.events || []),
    [advanced, setAdvanced] = useState(false),
    [json, setJson] = useState(initial ? JSON.stringify(initial, null, 2) : "");
  const [source, setSource] = useState(initial);
  const [governance, setGovernance] = useState(initial?.governance ?? {});
  const [overhead, setOverhead] = useState(
    String((initial?.overheadCents ?? 0) / (initial?.minorPerUnit ?? 100)),
  );
  const scale = source ? (source.minorPerUnit ?? 100) : currencyScale(currency);
  function changeCurrency(code: string) {
    const next = currencyScale(code);
    // Keep major amounts when changing a draft's denomination. Rules already
    // use integers, whereas budget, overhead and row costs are still text.
    if (next !== scale && rules.length) {
      const updated = structuredClone(rules);
      const rescale = (n: number) => minorUnits(n / scale, next);
      for (const event of updated)
        for (const option of event.options) {
          for (const effects of [option.effects, option.risk?.effects]) {
            if (!effects) continue;
            effects.immediateCostCents = rescale(effects.immediateCostCents);
            for (const change of effects.taskChanges)
              change.costDeltaCents = rescale(change.costDeltaCents);
            for (const task of effects.addTasks)
              task.costCents = rescale(task.costCents);
          }
        }
      setRules(updated);
    }
    setCurrency(code);
  }
  const input = useRef<HTMLInputElement>(null);
  const update = <K extends keyof TaskRow>(
    index: number,
    field: K,
    value: TaskRow[K],
  ) =>
    setRows((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  const resetSource = () => {
    setSource(undefined);
    setRules([]);
    setGovernance({});
    setTitle("");
    setDescription("");
    setCurrency(preferredCurrency());
    setBudget("");
    setDeadline("");
    setOverhead("0");
    setPlannedStartDate("");
    setError("");
    setAdvanced(false);
  };
  const readFiles = async (candidates: File[]) => {
    if (!candidates.length || busy) return;
    setError("");
    setOperation("reading");
    const added: ImportDraft[] = [];
    const appended: TaskRow[] = [];
    const failures: string[] = [];
    const previousCurrency =
      source?.currency ?? drafts.map(draftCurrency).find(Boolean);
    let declared = previousCurrency;
    try {
      for (const candidate of candidates) {
        try {
          if (candidate.size > 25 * 1024 * 1024)
            throw Error("Files are limited to 25 MiB.");
          if (candidate.name.toLowerCase().endsWith(".json")) {
            const parsed = (await import("./imports/json")).parseJson(
              await candidate.text(),
            );
            if (
              parsed &&
              typeof parsed === "object" &&
              ("budgetCents" in parsed || "minorPerUnit" in parsed)
            ) {
              if (candidates.length > 1 || drafts.length)
                throw Error("Import a complete case JSON on its own.");
              const full = validateCase(parsed);
              if (teachingCases.some((c) => c.id === full.id))
                full.id = crypto.randomUUID();
              setRules(full.events);
              setSource(full);
              setGovernance(full.governance ?? {});
              setCurrency(full.currency);
              setJson(JSON.stringify(full, null, 2));
              setAdvanced(true);
              setStep(2);
              return;
            }
          }

          const { importProject } = await import("./imports");
          const imported = await importProject(candidate, sheet, useAi);
          if (
            [...drafts, ...added].some(
              (d) =>
                d.source.sha256 === imported.source.sha256 &&
                d.metadata.selected_sheet === imported.metadata.selected_sheet,
            )
          )
            continue;
          const code = draftCurrency(imported);
          if (code && declared && code !== declared)
            throw Error(
              "Multiple currencies found. Use one currency per project.",
            );
          appended.push(...draftRows(imported, hours));
          declared ??= code;
          added.push(imported);
        } catch (error) {
          failures.push(
            candidate.name +
              " · " +
              (error instanceof Error ? error.message : String(error)),
          );
        }
      }
      if (added.length) {
        const all = [...drafts, ...added];
        setDrafts(all);
        setRows((current) => [...current, ...appended]);
        if (declared && !previousCurrency) changeCurrency(declared);
        // Suggested decisions keep imported projects playable. Seed them once,
        // after the currency is settled, and let the user edit or remove them.
        if (!rules.length)
          setRules(
            suggestEvents(
              appended,
              declared && !previousCurrency
                ? currencyScale(declared)
                : scale,
            ),
          );
        const first = drafts[0];
        const primary =
          all.find((d) => ["pod", "xml"].includes(d.source.format)) ??
          all.find((d) => d.tasks.length) ??
          all[0];
        const baseName = (d: ImportDraft) =>
          d.source.filename.replace(/\.[^.]+$/, "");
        if (!title || (first && title === baseName(first)))
          setTitle(baseName(primary));
        const start = appended
          .map((r) => r.startDate)
          .filter(Boolean)
          .sort()[0];
        if (start && !plannedStartDate) setPlannedStartDate(start);
        const fields = { ...governance };
        for (const doc of added)
          if (doc.source.format === "pdf" || doc.metadata.ocr_lines)
            for (const [key, value] of Object.entries(charterFields(doc)))
              fields[key] ??= value;
        setGovernance(fields);
        setStep(2);
      }
      setError(failures.join(" · "));
    } finally {
      setOperation(null);
    }
  };
  function tableCase() {
    const fidelityNotes = [
      ...(drafts.some((d) => ["xml", "pod"].includes(d.source.format))
        ? [
            "Microsoft Project XML/POD milestones, elapsed or percent lags, source calendars, and constraints were approximated to finish-to-start whole working days.",
          ]
        : []),
      ...(drafts.some((d) =>
        d.issues.some((issue) => issue.field === "predecessors"),
      )
        ? [
            "Some source predecessor/link values require review; unresolved references were left for correction.",
          ]
        : []),
    ];

    const project = projectFromRows(rows, {
      id: source?.id ?? crypto.randomUUID(),
      title,
      description,
      currency,
      minorPerUnit: scale,
      budget,
      deadline,
      plannedStartDate,
      assumptions: source?.assumptions ?? [
        "Fixed package costs. Waiting incurs no idle wages.",
        ...fidelityNotes,
      ],
    });
    return validateCase({
      ...project,
      sector: source?.sector ?? project.sector,
      governance,
      workingDays: source?.workingDays ?? project.workingDays,
      origin: source?.origin ?? project.origin,
      overheadCents: minorUnits(Number(overhead), scale),
      resources: [
        ...project.resources.map(
          (r) => source?.resources.find((old) => old.id === r.id) ?? r,
        ),
        ...(source?.resources.filter(
          (old) => !project.resources.some((r) => r.id === old.id),
        ) ?? []),
      ],
      tasks: project.tasks.map((t) => ({
        ...t,
        ...(source?.tasks.find((old) => old.id === t.id)?.supplierWait
          ? { supplierWait: true }
          : {}),
        description:
          source?.tasks.find((old) => old.id === t.id)?.description ??
          t.description,
      })),
      events: rules,
    });
  }
  const save = async () => {
    setError("");
    setOperation("saving");
    try {
      const project = advanced ? validateCase(JSON.parse(json)) : tableCase();
      checkBaseCurrency(project, initial);
      if (source) checkBaseCurrency(project, source);
      await onSave(project);
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setOperation(null);
    }
  };
  const importOptions = (
    <div className="import-options">
      <label>
        Worksheet name, if needed
        <input
          value={sheet}
          onChange={(e) => setSheet(e.target.value)}
          placeholder="Choose after a multi-sheet warning"
        />
      </label>
      <label className="checkbox-label">
        <input
          type="checkbox"
          disabled={busy}
          checked={useAi}
          onChange={(e) => setUseAi(e.target.checked)}
        />
        <span>
          Use local extraction for PDFs and images (up to 303 MB of models on
          first use, plus the WASM runtime)
        </span>
      </label>
    </div>
  );
  return (
    <section
      className="workspace-panel import-panel"
      inert={busy}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        if (step === 1 || (drafts.length && !advanced))
          void readFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <div className="panel-heading">
        <div>
          <p className="eyebrow">YOUR PROJECT</p>
          <h2>{initial ? "Edit project case" : "Bring a project aboard"}</h2>
          <p>
            Import the data you have, inspect each value, then decide what can
            run.
          </p>
        </div>
        <button className="secondary-button" onClick={onCancel}>
          Back to projects
        </button>
      </div>
      <div className="import-steps">
        <span className={step === 1 ? "current" : ""}>1. Choose a source</span>
        <span className={step === 2 ? "current" : ""}>
          2. Review and correct
        </span>
        <span>3. Save project case</span>
      </div>
      {error && (
        <div role="alert" className="error-box">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        disabled={busy}
        accept=".json,.csv,.xlsx,.xls,.pod,.xml,.pdf,.png,.jpg,.jpeg,.webp"
        onChange={(e) => {
          const selected = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = "";
          void readFiles(selected);
        }}
      />
      {step === 1 ? (
        <>
          <div className="import-dropzone">
            <Upload size={36} />
            <h3>
              {busy ? "Reading locally…" : "Drop your project files here"}
            </h3>
            <p>JSON, CSV, Excel, ProjectLibre, PDF or a table image</p>
            <button
              className="primary-button"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              Choose files
            </button>
            <small>
              Files and drafts stay in this tab. Reviewed cases are saved{" "}
              {workspaceMode === "local"
                ? "in this browser"
                : "to your hosted account"}
              . Maximum file size: 25 MiB.
            </small>
          </div>
          {importOptions}
          <div className="import-format-notes">
            <div>
              <FileJson />
              <strong>Structured data</strong>
              <p>
                Preserve supplied fields, dates and source records. Missing
                values stay empty.
              </p>
            </div>
            <div>
              <FileSpreadsheet />
              <strong>ProjectLibre and Excel</strong>
              <p>
                Review task units and dependencies. Modern POD files use their
                embedded schedule XML.
              </p>
            </div>
            <div>
              <Image />
              <strong>Images and PDFs</strong>
              <p>
                Best-effort extraction. Inspect source text and correct columns
                before saving.
              </p>
            </div>
          </div>
          <button
            className="secondary-button"
            disabled={busy}
            onClick={() => {
              setDrafts([]);
              resetSource();

              setStep(2);
              setRows([
                {
                  id: "",
                  name: "",
                  duration: "",
                  cost: "",
                  predecessors: "",
                  resources: "",
                  room: "Project Control Center",
                },
              ]);
            }}
          >
            Create a case manually
          </button>
        </>
      ) : (
        <>
          <div className="review-toolbar">
            <span>
              {drafts.map((d) => d.source.filename).join(" · ") ||
                source?.title ||
                initial?.title ||
                "New project case"}
              {drafts.length > 0 && ` · ${rows.length} activities`}
            </span>
            <div className="button-row">
              <button
                className="secondary-button"
                onClick={() => {
                  setError("");
                  if (!advanced) {
                    try {
                      setJson(JSON.stringify(tableCase(), null, 2));
                      setAdvanced(true);
                    } catch (error) {
                      setError(
                        error instanceof Error ? error.message : String(error),
                      );
                    }
                  } else {
                    try {
                      const full = validateCase(JSON.parse(json));
                      if (source) checkBaseCurrency(full, source);
                      setRows(caseRows(full));
                      setTitle(full.title);
                      setDescription(full.description);
                      setCurrency(full.currency);
                      setBudget(
                        String(full.budgetCents / (full.minorPerUnit ?? 100)),
                      );
                      setDeadline(String(full.deadlineDays));
                      setPlannedStartDate(full.plannedStartDate || "");
                      setSource(full);
                      setGovernance(full.governance ?? {});
                      setOverhead(
                        String(
                          (full.overheadCents ?? 0) /
                            (full.minorPerUnit ?? 100),
                        ),
                      );
                      setRules(full.events);
                      setAdvanced(false);
                    } catch (error) {
                      setError(
                        error instanceof Error ? error.message : String(error),
                      );
                    }
                  }
                }}
              >
                <Code2 size={15} />
                {advanced ? "Table editor" : "Advanced JSON"}
              </button>
              {drafts.length > 0 && !advanced && (
                <button
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => input.current?.click()}
                >
                  {operation === "reading" ? "Reading locally…" : "Add files"}
                </button>
              )}
              {!initial && (
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => {
                    resetSource();
                    setDrafts([]);
                    setRows([]);
                    setStep(1);
                  }}
                >
                  Change source
                </button>
              )}
            </div>
          </div>
          {drafts.length > 0 && !advanced && (
            <details>
              <summary>Import options</summary>
              {importOptions}
            </details>
          )}
          {advanced ? (
            <>
              <label className="json-editor-label">
                Full case definition
                <textarea
                  className="json-editor"
                  spellCheck={false}
                  value={json}
                  onChange={(e) => setJson(e.target.value)}
                />
              </label>
              <p className="footnote">
                Money fields use integer units per currency unit (minorPerUnit
                defaults to 100). Saving validates dependencies, resource
                references and event structure.
              </p>
            </>
          ) : (
            <>
              <div className="button-row">
                <a href="#case-activities">Activities</a>
                <a href="#case-events">Events and responses ({rules.length})</a>
                <a href="#case-save">Review and save</a>
              </div>
              <div className="project-fields">
                <label>
                  Project name
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter your project name"
                  />
                </label>
                <label>
                  Budget ceiling
                  <input
                    type="number"
                    min="0"
                    step={1 / scale}
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="Required"
                  />
                </label>
                <label>
                  Currency
                  <select
                    value={currency}
                    disabled={!!source}
                    onChange={(e) => changeCurrency(e.target.value)}
                  >
                    <CurrencyOptions current={currency} />
                  </select>
                </label>
                <label>
                  Deadline in working days
                  <input
                    type="number"
                    min="1"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    placeholder="Required"
                  />
                </label>
                <label>
                  Daily overhead ({currency})
                  <input
                    type="number"
                    min="0"
                    step={1 / scale}
                    value={overhead}
                    onChange={(e) => setOverhead(e.target.value)}
                  />
                </label>
                <label>
                  Suggested project start
                  <input
                    type="date"
                    value={plannedStartDate}
                    onChange={(e) => setPlannedStartDate(e.target.value)}
                  />
                </label>
                <label>
                  Hours per working day
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={hours}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      setHours(value);
                      if (drafts.length && value > 0) {
                        const converted = new Map(
                          drafts
                            .flatMap((d) => draftRows(d, value))
                            .map((r) => [r.source, r]),
                        );
                        setRows(
                          rows.map((r) => {
                            const next = r.source && converted.get(r.source);
                            return next
                              ? {
                                  ...r,
                                  duration: next.duration,
                                  predecessorLinks: next.predecessorLinks,
                                }
                              : r;
                          }),
                        );
                      }
                    }}
                  />
                </label>
              </div>
              <details className="learning">
                <summary>Project charter · optional</summary>
                <div className="lesson-fields">
                  {Object.entries(governanceFields).map(([key, labels]) => (
                    <label key={key} translate="no">
                      {labels[document.documentElement.lang === "fr" ? 1 : 0]}
                      <textarea
                        maxLength={2000}
                        value={governance[key] ?? ""}
                        onChange={(e) =>
                          setGovernance({
                            ...governance,
                            [key]: e.target.value,
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </details>
              {!source &&
                rows.some(
                  (r) => r.resources && r.room === "Project Control Center",
                ) && (
                  <p role="status">
                    Stations are suggested from each activity's name and
                    resources. Review the assignments before saving.
                  </p>
                )}
              <label className="description-field">
                Purpose and scope
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what this project must deliver"
                />
              </label>
              <div className="table-scroll">
                <table id="case-activities" className="import-task-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Activity name</th>
                      <th>Days</th>
                      <th>Cost {currency}</th>
                      <th>Predecessor IDs</th>
                      <th>Resource names</th>
                      <th>Earliest start</th>
                      <th>Station</th>
                      <th>Staffing after start</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i}>
                        <td>
                          <input
                            aria-label={`Activity ${i + 1} ID`}
                            value={row.id}
                            onChange={(e) => update(i, "id", e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Activity ${i + 1} name`}
                            value={row.name}
                            onChange={(e) => update(i, "name", e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Activity ${i + 1} duration`}
                            type="number"
                            min="1"
                            value={row.duration}
                            onChange={(e) =>
                              update(i, "duration", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Activity ${i + 1} cost`}
                            type="number"
                            min="0"
                            step={1 / scale}
                            value={row.cost}
                            onChange={(e) => update(i, "cost", e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Activity ${i + 1} predecessors`}
                            value={row.predecessors}
                            onChange={(e) =>
                              update(i, "predecessors", e.target.value)
                            }
                            placeholder="Comma separated"
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Activity ${i + 1} resources`}
                            value={row.resources}
                            onChange={(e) =>
                              update(i, "resources", e.target.value)
                            }
                            placeholder="Comma separated"
                          />
                        </td>
                        <td>
                          <input
                            type="date"
                            aria-label={`Activity ${i + 1} earliest start`}
                            value={row.startDate || ""}
                            onChange={(e) =>
                              update(i, "startDate", e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <select
                            aria-label={`Activity ${i + 1} room`}
                            value={roomName(row.room)}
                            onChange={(e) =>
                              update(
                                i,
                                "room",
                                rooms[e.currentTarget.selectedIndex],
                              )
                            }
                          >
                            {rooms.map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            aria-label={
                              language === "fr"
                                ? `Activité ${i + 1} · personnel après démarrage`
                                : `Activity ${i + 1} staffing after start`
                            }
                            value={
                              row.autonomousAfterStart
                                ? "independent"
                                : "required"
                            }
                            onChange={(e) =>
                              update(
                                i,
                                "autonomousAfterStart",
                                e.target.value === "independent",
                              )
                            }
                          >
                            <option value="required">Staff required</option>
                            <option value="independent">
                              Independent after start
                            </option>
                          </select>
                        </td>
                        <td>
                          <button
                            className="icon-button"
                            aria-label={`Remove activity ${i + 1}`}
                            onClick={() =>
                              setRows((rows) => rows.filter((_, n) => n !== i))
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="button-row">
                <button
                  className="secondary-button"
                  onClick={() =>
                    setRows((rows) => [
                      ...rows,
                      {
                        id: "",
                        name: "",
                        duration: "",
                        cost: "",
                        predecessors: "",
                        resources: "",
                        room: "Project Control Center",
                      },
                    ])
                  }
                >
                  <Plus size={15} />
                  Add activity
                </button>
                <button
                  className="text-button"
                  onClick={() =>
                    setRows((rows) =>
                      rows.map((r, i) => ({ ...r, id: r.id || String(i + 1) })),
                    )
                  }
                >
                  Assign missing IDs
                </button>
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => {
                    setRows((rows) =>
                      rows.map((r) =>
                        r.room === "Project Control Center"
                          ? { ...r, room: suggestRoom(r.name, r.resources) }
                          : r,
                      ),
                    );
                    if (!rules.length) setRules(suggestEvents(rows, scale));
                  }}
                >
                  <Sparkles size={15} />
                  Suggest stations and decisions
                </button>
              </div>
              <EventEditor
                rules={rules}
                setRules={setRules}
                rows={rows}
                currency={currency}
                scale={scale}
              />
            </>
          )}
          {drafts.map((draft, index) => (
            <details key={index} className="source-review">
              <summary>
                <span>Source records and extraction issues</span> ·{" "}
                {draft.source.filename}
              </summary>
              {draft.issues.map((issue, i) => (
                <p className="source-issue" key={i}>
                  <AlertTriangle size={14} />
                  {issue.field}: {issue.message}
                </p>
              ))}
              {Array.isArray(draft.metadata.pages) &&
                (draft.metadata.pages as { page: number; text: string }[]).map(
                  (page) => (
                    <details key={page.page}>
                      <summary>Page {page.page}</summary>
                      <pre>{page.text}</pre>
                    </details>
                  ),
                )}
              {["pod", "xml"].includes(draft.source.format) && (
                <details>
                  <summary>Resources and assignments</summary>
                  <pre>
                    {JSON.stringify(
                      {
                        resources: draft.metadata.Resources,
                        assignments: draft.metadata.Assignments,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              )}
              {!!draft.metadata.ocr_lines && (
                <pre>{JSON.stringify(draft.metadata.ocr_lines, null, 2)}</pre>
              )}
              <pre>
                {JSON.stringify(
                  draft.tasks.map((t) => ({ source: t.source, raw: t.raw })),
                  null,
                  2,
                )}
              </pre>
            </details>
          ))}
          <div id="case-save" className="import-confirmation">
            <span>
              Basic table imports use Monday–Friday working days and fixed
              costs. Verify any source calendar constraints and formulas before
              saving.
            </span>
            <button className="primary-button" disabled={busy} onClick={save}>
              <Save size={17} />
              {operation === "saving" ? "Saving…" : "Save reviewed case"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
