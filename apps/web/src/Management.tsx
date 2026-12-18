import { useRef, useState, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { type PlanAction, type RunState, type FollowUp } from "@aspen/core";
import { type Snapshot, type Section, markdown } from "./reporting";
import { download } from "./ui";
import { scheduleText } from "./locale";
import "./management.css";

function EvidenceTable({ section, s }: { section: Section; s: Snapshot }) {
  const bars =
    section.id === "schedule"
      ? s.timeline
      : section.id === "spending"
        ? s.spending
        : null;
  return (
    <section className={"pm-section pm-" + section.id} translate="no">
      <h3>{section.title}</h3>
      {section.note && <p>{section.note}</p>}
      {section.rows.length ? (
        <div
          className="pm-table"
          role="region"
          aria-label={section.title}
          tabIndex={0}
        >
          <table aria-label={section.title}>
            <thead>
              <tr>
                {section.headers.map((cell, i) => (
                  <th scope="col" key={i}>
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>
                      {cell}
                      {bars && j === 1 && (
                        <svg
                          className="pm-bars"
                          viewBox="0 0 100 14"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          {bars[i].map(
                            (bar, k) =>
                              bar && (
                                <rect
                                  key={k}
                                  className={k === 0 ? "pm-base" : ""}
                                  x={bar.x}
                                  y={k ? 8 : 1}
                                  width={bar.w}
                                  height={5}
                                />
                              ),
                          )}
                        </svg>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{s.empty}</p>
      )}
    </section>
  );
}

export function ReportButton({ s }: { s: Snapshot }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (open) ref.current?.showModal();
  }, [open]);
  const fr = s.language === "fr";
  return (
    <>
      <button
        className="primary-button"
        translate="no"
        onClick={() => setOpen(true)}
      >
        {fr ? "Consulter le rapport" : "View report"}
      </button>
      {open &&
        createPortal(
          <dialog
            className="pm-document"
            ref={ref}
            onClose={() => setOpen(false)}
            aria-labelledby="pm-title"
            translate="no"
          >
            <div className="pm-tools">
              <button className="primary-button" onClick={() => window.print()}>
                {fr ? "Imprimer / PDF" : "Print / PDF"}
              </button>
              <button
                className="secondary-button"
                onClick={() =>
                  download(
                    s.meta.caseId + "-report.md",
                    markdown(s),
                    "text/markdown",
                  )
                }
              >
                {fr ? "Télécharger Markdown" : "Download Markdown"}
              </button>
              <button
                className="text-button"
                onClick={() => ref.current?.close()}
              >
                {fr ? "Fermer" : "Close"}
              </button>
            </div>
            <article>
              <header>
                <strong>ASPEn · {s.status}</strong>
                <h1 id="pm-title">{s.heading}</h1>
                <p>{s.identity}</p>
                <p>{s.disclaimer}</p>
              </header>
              <h2>{s.synopsis}</h2>
              <p>
                <strong>{fr ? "Blocage" : "Blocker"}</strong> · {s.blocker}
              </p>
              <p>
                <strong>{fr ? "Prochaine étape" : "Next action"}</strong> ·{" "}
                {s.next}
              </p>
              {s.sections.map((section) => (
                <EvidenceTable key={section.id} section={section} s={s} />
              ))}
              <p>{s.method}</p>
            </article>
          </dialog>,
          document.body,
        )}
    </>
  );
}

export function Overview({ s }: { s: Snapshot }) {
  const fr = s.language === "fr";
  const m = s.sections[0],
    [time, cost] = m.rows;
  return (
    <section className="pm-summary" translate="no">
      <strong>{s.status}</strong>
      <div className="report-metrics">
        {[time, cost].flatMap((row, i) => [
          <div key={i}>
            <span>
              {s.basis} · {row[0]}
            </span>
            <strong>{row[3]}</strong>
            {i
              ? fr
                ? "Plafond"
                : "Ceiling"
              : fr
                ? "Échéance"
                : "Deadline"} · {row[2]}
          </div>,
          <div key={i + 2}>
            <span>
              {m.headers[4]} · {row[0]}
            </span>
            <strong>
              {i
                ? row[4]
                : scheduleText("duration", Number(row[4]), s.language)}
            </strong>
            {m.headers[5]} ·{" "}
            {i ? row[5] : scheduleText("duration", Number(row[5]), s.language)}
          </div>,
        ])}
      </div>
      <div className="pm-next">
        <span>
          <b>{fr ? "Blocage" : "Blocker"}</b> · {s.blocker}
        </span>
        <span>
          <b>{fr ? "Prochaine étape" : "Next action"}</b> · {s.next}
        </span>
      </div>
      <nav aria-label={fr ? "Sections du rapport" : "Report sections"}>
        {[
          ["register", fr ? "Suivi" : "Registers"],
          ["analysis", fr ? "Analyse" : "Analysis"],
          ["cost", fr ? "Coûts" : "Costs"],
          ["outcomes", fr ? "Réception" : "Acceptance"],
          ["history", fr ? "Historique" : "History"],
        ].map(([key, label]) => (
          <a href={"#report-" + key} key={key}>
            {label}
          </a>
        ))}
      </nav>
    </section>
  );
}
export function Register({
  s,
  run,
  onPlan,
  busy,
}: {
  s: Snapshot;
  run: RunState;
  onPlan: (a: PlanAction) => void;
  busy: boolean;
}) {
  const fr = s.language === "fr";
  const [id, setId] = useState("");
  const [expanded, setExpanded] = useState(false);
  const selected =
    s.evidence.find((h) => String(h.i) === id) ?? s.evidence.at(-1);
  const follow = selected?.follow;
  return (
    <details
      className="learning"
      id="report-register"
      translate="no"
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      <summary>
        {fr
          ? "Risques, incidents, actions et modifications"
          : "Risks, issues, actions and changes"}
      </summary>
      {expanded && selected && (
        <form
          key={selected.i + "-" + run.version}
          className="lesson-fields"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const text = (key: string) => String(data.get(key) ?? "");
            onPlan({
              kind: "followUp",
              target: String(selected.i),
              followUp: {
                role: text("role"),
                status: text("status") as FollowUp["status"],
                response: text("response"),
                ...(text("due") ? { due: Number(text("due")) } : {}),
              },
            });
          }}
        >
          <label>
            {fr ? "Justificatif" : "Evidence"}
            <select value={selected.i} onChange={(e) => setId(e.target.value)}>
              {s.evidence.map((h) => (
                <option key={h.i} value={h.i}>
                  {h.ref} · {h.message}
                </option>
              ))}
            </select>
          </label>
          <label>
            {fr ? "Responsable" : "Accountable role"}
            <input name="role" maxLength={120} defaultValue={follow?.role} />
          </label>
          <label>
            {fr ? "Jour d’échéance" : "Due day"}
            <input
              type="number"
              min={0}
              max={10000}
              name="due"
              defaultValue={follow?.due}
            />
          </label>
          <label>
            {fr ? "État" : "Action status"}
            <select name="status" defaultValue={follow?.status ?? "open"}>
              <option value="open">{fr ? "Ouvert" : "Open"}</option>
              <option value="progress">
                {fr ? "En cours" : "In progress"}
              </option>
              <option value="closed">{fr ? "Clos" : "Closed"}</option>
            </select>
          </label>
          <label>
            {fr ? "Réponse ou résultat" : "Response or outcome"}
            <input
              name="response"
              maxLength={1000}
              defaultValue={follow?.response}
            />
          </label>
          <button className="secondary-button" disabled={busy}>
            {fr ? "Enregistrer le suivi" : "Save follow-up"}
          </button>
          <a href={"#history-" + selected.ref}>
            {fr ? "Voir la source" : "View source"} · {selected.ref}
          </a>
        </form>
      )}
      {expanded &&
        s.sections
          .filter((x) =>
            ["risks", "issues", "actions", "changes"].includes(x.id),
          )
          .map((x) => <EvidenceTable key={x.id} section={x} s={s} />)}
    </details>
  );
}
