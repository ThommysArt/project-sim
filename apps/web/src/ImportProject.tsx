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
  const [file, setFile] = useState<File | null>(null),
    [draft, setDraft] = useState<ImportDraft | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sheet, setSheet] = useState(""),
    [useAi, setUseAi] = useState(false),
    [plannedStartDate, setPlannedStartDate] = useState(
      initial?.plannedStartDate || "",
    ),
    [hours, setHours] = useState(8),
    [reviewed, setReviewed] = useState(false);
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
    setReviewed(false);
    setAdvanced(false);
  };
  const readFile = async (candidate: File) => {
    setFile(candidate);
    setDraft(null);
    setError("");
    setBusy(true);
    setReviewed(false);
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
      const declared = draftCurrency(imported);
      resetSource();
      if (declared) setCurrency(declared);
      setDraft(imported);
      const importedRows = draftRows(imported, hours);
      setRows(importedRows);
      const dates = importedRows
        .map((r) => r.startDate)
        .filter(Boolean)
        .sort();
      if (dates.length) setPlannedStartDate(dates[0]!);
      setTitle(candidate.name.replace(/\.[^.]+$/, ""));
      setStep(2);
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  function tableCase() {
    const fidelityNotes = [
      ...(draft?.source.format === "xml" || draft?.source.format === "pod"
        ? [
            "Microsoft Project XML/POD milestones, elapsed or percent lags, source calendars, and constraints were approximated to finish-to-start whole working days.",
          ]
        : []),
      ...(draft?.issues.some((issue) => issue.field === "predecessors")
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
    setBusy(true);
    try {
      if (!reviewed)
        throw new Error(
          "Confirm the reviewed values and calendar assumptions before saving.",
        );
      const project = advanced ? validateCase(JSON.parse(json)) : tableCase();
      checkBaseCurrency(project, initial);
      if (source) checkBaseCurrency(project, source);
      await onSave(project);
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="workspace-panel import-panel">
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
      {step === 1 ? (
        <>
          <div
            className="import-dropzone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!busy && e.dataTransfer.files[0])
                void readFile(e.dataTransfer.files[0]);
            }}
          >
            <Upload size={36} />
            <h3>{busy ? "Reading locally…" : "Drop your project file here"}</h3>
            <p>JSON, CSV, Excel, ProjectLibre, PDF or a table image</p>
            <button
              className="primary-button"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              Choose a file
            </button>
            <input
              ref={input}
              type="file"
              hidden
              accept=".json,.csv,.xlsx,.xls,.pod,.xml,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => {
                const selected = e.currentTarget.files?.[0];
                // Allow the same file to be picked again after changing import options.
                e.currentTarget.value = "";
                if (selected) void readFile(selected);
              }}
            />
            <small>
              Files and drafts stay in this tab. Reviewed cases are saved{" "}
              {workspaceMode === "local"
                ? "in this browser"
                : "to your hosted account"}
              . Maximum file size: 25 MiB.
            </small>
          </div>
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
                Use local extraction for PDFs and images (up to 303 MB of models
                on first use, plus the WASM runtime)
              </span>
            </label>
          </div>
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
              setFile(null);
              resetSource();
              setDraft(null);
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
              {file?.name || initial?.title || "New project case"}
              {draft && ` · ${draft.tasks.length} extracted rows`}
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
              {!initial && (
                <button className="text-button" onClick={() => setStep(1)}>
                  Change source
                </button>
              )}
            </div>
          </div>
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
                      if (draft && value > 0) setRows(draftRows(draft, value));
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
                    Review station assignments. Unmapped resources use the
                    general work area at project control.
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
          {draft && (
            <details className="source-review">
              <summary>Source records and extraction issues</summary>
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
          )}
          <div id="case-save" className="import-confirmation">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(e) => setReviewed(e.target.checked)}
              />
              <span>
                I reviewed the activities, costs, calendar and event rules.
                Basic table imports use Monday–Friday working days and fixed
                costs. Verify any source calendar constraints and formulas
                before saving.
              </span>
            </label>
            <button
              className="primary-button"
              disabled={busy || !reviewed}
              onClick={save}
            >
              <Save size={17} />
              {busy ? "Saving…" : "Save reviewed case"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
