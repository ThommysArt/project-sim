import { shift, dated } from "./Operations";
import { historyMessage, narrative, scheduleText, useLanguage } from "./locale";
import { useMemo, useState } from "react";
import { Check, ArrowRight } from "lucide-react";
import {
  activityLabel,
  forecast,
  money,
  previewDecision,
  workingDate,
  type RunState,
  type ProjectEvent,
} from "@aspen/core";
import { lead } from "../../../packages/world/src/office";
import { crewPortraits } from "../../../packages/world/src/crew";
import { formatDate } from "./ui";

export type Contact = "lobby" | "legal" | "it" | "client";
export const roles = {
  lobby: "Project control",
  legal: "Buyer",
  it: "Engineering",
  client: "Customer",
};
export function supplierCase(run: RunState) {
  return (
    run.original.id === "sensor-prototype" &&
    !!run.activities["C-receive"] &&
    !!run.activities["C-wait"]
  );
}
function date(run: RunState, day: number) {
  return formatDate(workingDate(run.startDate, day, run.project.workingDays), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
function change(n: number) {
  return (n > 0 ? "+" : "") + n + " " + (Math.abs(n) === 1 ? "day" : "days");
}
function details(run: RunState) {
  const event = run.project.events.find((e) => e.id === "supplier-delay")!;
  const current = forecast(run);
  const rows = event.options.map((option) => {
    const plan = previewDecision(run, option.id);
    return {
      option,
      plan,
      receipt: date(run, plan.activities["C-receive"].finishDay!),
      assembly: plan.activities.F.startDay!,
      cost: plan.spentCents - current.spentCents,
    };
  });
  return { event, current, rows };
}
function lines(
  data: ReturnType<typeof details>,
  contact: Contact,
  selected: string,
) {
  const { current, rows, event } = data;
  const row = rows.find((r) => r.option.id === selected);
  const wait = rows.find((r) => r.option.id === "wait")!;
  const substitute = rows.find((r) => r.option.id === "substitute")!;
  const currency = current.project.currency;
  const original = date(current, current.activities["C-receive"].finishDay!);
  const subject = row ? row.option.title + ". " : "";
  if (contact === "legal")
    return (
      subject +
      "Our order was due for receipt on " +
      original +
      ". The supplier now offers " +
      wait.receipt +
      ". " +
      (row
        ? "With this response I can receive it on " +
          row.receipt +
          " for an extra payment of " +
          money(row.option.effects.immediateCostCents, currency) +
          "."
        : rows
            .filter((r) => r !== wait)
            .map(
              (r) =>
                r.option.title +
                " for " +
                money(r.option.effects.immediateCostCents, currency) +
                " to receive it on " +
                r.receipt +
                ".",
            )
            .join(" "))
    );
  if (contact === "it") {
    const o = substitute.option;
    const checks = o.effects.taskChanges.find((t) => t.taskId === "G")!;
    const risk = o.risk!;
    const repair = risk.effects.addTasks[0];
    return (
      (row && row !== substitute
        ? "Your selection keeps the specified part. Only the substitute needs a fit check. "
        : "The substitute must fit the board and pass calibration. ") +
      "Allow " +
      change(checks.durationDelta) +
      " for checks. There’s a " +
      Math.round(risk.probability * 100) +
      "% chance of rework before formal testing" +
      (repair
        ? " (" +
          repair.duration +
          " working days, " +
          money(repair.costCents, currency) +
          ")."
        : ". " + risk.description)
    );
  }
  if (contact === "client")
    return (
      row?.option.effects.acceptanceChange?.description ??
      "The agreed part stays in the specification unless you ask me to authorize a substitution."
    );
  return (
    event.description +
    " Affected work: " +
    current.project.tasks.find((t) => t.id === event.taskId)!.name +
    ". " +
    (row
      ? subject +
        "Assembly can start on D" +
        row.assembly +
        " and the projected finish is D" +
        row.plan.day +
        "."
      : "The buyer has the revised dates. Check with engineering before changing parts.")
  );
}
export function Speaker({ contact, text }: { contact: Contact; text: string }) {
  const person = lead(contact);
  return (
    <div className="episode-voice" aria-live="polite">
      <img src={crewPortraits[person.shirt % crewPortraits.length]} alt="" />
      <div>
        <strong>
          {person.name} · {roles[contact]}
        </strong>
        <p>{text}</p>
      </div>
    </div>
  );
}
export function SupplierComparison({
  run,
  selected,
  onSelect,
  contact,
  onContact,
  onMeet,
  consulting,
  onCompare,
}: {
  run: RunState;
  selected: string;
  onSelect: (id: string) => void;
  contact: Contact;
  onContact: (c: Contact) => void;
  onMeet: (c: Contact) => void;
  consulting: boolean;
  onCompare: () => void;
}) {
  const data = useMemo(() => details(run), [run]);
  const { current, event, rows } = data;
  return (
    <div className="supplier-brief">
      <h4 className="ops-section">Situation</h4>
      <div className="episode-top">
        <h3>{event.title}</h3>
        <span>
          Paused · D{run.day} · Forecast D{current.day} ·{" "}
          {date(run, current.day)}
        </span>
      </div>
      <h4 className="ops-section">Evidence · Consult the team</h4>
      <div className="episode-contacts">
        {(["lobby", "legal", "it", "client"] as const).map((id) => (
          <button
            key={id}
            aria-pressed={id === contact}
            onClick={() => onContact(id)}
          >
            {roles[id]}
          </button>
        ))}
        {consulting ? (
          <>
            <button onClick={onCompare}>Compare responses</button>
            {contact === "lobby" && (
              <button onClick={() => onContact("legal")}>Consult buyer</button>
            )}
            {contact === "legal" && (
              <button onClick={() => onContact("it")}>
                Consult engineering
              </button>
            )}
          </>
        ) : (
          <button onClick={() => onMeet(contact)}>
            Meet in office <ArrowRight size={14} />
          </button>
        )}
      </div>
      <Speaker contact={contact} text={lines(data, contact, selected)} />
      <h4 className="ops-section">Responses</h4>
      <div className="decision-options">
        {rows.map(({ option, plan, receipt, cost }) => (
          <button
            key={option.id}
            className={selected === option.id ? "selected" : ""}
            aria-pressed={selected === option.id}
            data-controller-start={option === rows[0].option ? "" : undefined}
            onClick={() => onSelect(option.id)}
          >
            <span className="option-radio">
              {selected === option.id && <Check size={14} />}
            </span>
            <span>
              <strong>{option.title}</strong>
              <small>
                Receipt {receipt} ·{" "}
                {money(option.effects.immediateCostCents, run.project.currency)}{" "}
                now
              </small>
              {option.effects.taskChanges.map((t) => (
                <small key={t.taskId}>
                  {plan.project.tasks.find((a) => a.id === t.taskId)?.name}{" "}
                  {change(t.durationDelta)}
                </small>
              ))}
              {option.effects.acceptanceChange && (
                <small>
                  Customer approval required ·{" "}
                  {option.risk &&
                    Math.round(option.risk.probability * 100) + "% rework risk"}
                </small>
              )}
            </span>
            <span className="episode-end">
              <strong>
                D{plan.day} · {change(plan.day - current.day)}
              </strong>
              <small>{date(run, plan.day)}</small>
              <small>{money(cost, run.project.currency)} extra total</small>
            </span>
          </button>
        ))}
      </div>
      <p className="footnote">
        Finish includes current commitments and overhead. Conditional rework is
        excluded until observed.
      </p>
    </div>
  );
}
export function SupplierConversation({
  run,
  contact,
  selected,
}: {
  run: RunState;
  contact: Contact;
  selected: string;
}) {
  return <p>{lines(details(run), contact, selected)}</p>;
}
export function Approval({
  option,
  approved,
  onRequest,
  onApprove,
}: {
  option: ProjectEvent["options"][number];
  approved: boolean;
  onRequest: () => void;
  onApprove: () => void;
}) {
  const [asked, setAsked] = useState(false);
  const concession = option.effects.acceptanceChange!;
  if (approved)
    return (
      <p role="status">
        Approval received · {concession.approver}. Confirm to save it with this
        decision.
      </p>
    );
  if (!asked)
    return (
      <>
        <p className="footnote">
          In this exercise, {lead("client").name} always approves this request.
          You still need to record approval before confirming.
        </p>
        <button
          className="secondary-button"
          onClick={() => {
            setAsked(true);
            onRequest();
          }}
        >
          Request approval from {lead("client").name}
        </button>
      </>
    );
  return (
    <>
      <Speaker
        contact="client"
        text={
          "I approve this limited change for “" +
          option.title +
          "”. " +
          concession.description
        }
      />
      <button className="secondary-button" onClick={onApprove}>
        Record approval · {concession.approver}
      </button>
    </>
  );
}
export function SupplierOutcome({
  run,
  compact = false,
}: {
  run: RunState;
  compact?: boolean;
}) {
  const event = run.project.events.find((e) => e.id === "supplier-delay")!;
  const choice = event.options.find((o) => o.id === run.decisions[event.id])!;
  const language = useLanguage();
  const entry = run.log.find(
    (l) => l.type === "decision" && l.eventId === event.id,
  )!;
  const risk = run.log.find((l) => l.type === "risk" && l.eventId === event.id);
  const p = forecast(run);
  const receipt = p.activities["C-receive"].finishDay!;
  const firmware = p.activities.D.finishDay!;
  const checked =
    run.activities.G.startDay !== null ||
    run.pendingEventId === "calibration-drift" ||
    !!run.decisions["calibration-drift"];
  const impact = entry.impact;
  const decision =
    choice.title +
    " · " +
    money(entry.costCents ?? 0, run.project.currency) +
    " paid on D" +
    entry.day +
    ". " +
    (impact ? "Finish forecast " + shift(run, impact) + ". " : "");
  const extra = choice.effects.taskChanges.find(
    (t) => t.taskId === "G",
  )?.durationDelta;
  const explanation =
    (extra ? "Compatibility checks require " + change(extra) + ". " : "") +
    "Receipt D" +
    receipt +
    " and firmware D" +
    firmware +
    " gate assembly (D" +
    p.activities.F.startDay +
    "). " +
    (receipt > firmware
      ? "Components set the earliest start."
      : "Firmware absorbs the delivery wait.");
  const consequence = risk
    ? risk.message +
      " " +
      (risk.impact ? "Forecast " + shift(run, risk.impact) + "." : "")
    : choice.risk
      ? checked
        ? "Compatibility cleared without extra rework."
        : "Compatibility risk still open."
      : "";
  return (
    <section className="supplier-result">
      <strong>Decision recorded · {choice.title}</strong>
      {entry.approvedBy && (
        <small>
          Approved by {entry.approvedBy} · {dated(run, entry.day)}
        </small>
      )}
      <Speaker
        contact="lobby"
        text={
          language === "fr"
            ? [
                narrative(run, choice.title) +
                  " · " +
                  money(entry.costCents ?? 0, run.project.currency) +
                  " payés au jour " +
                  entry.day +
                  ".",
                impact
                  ? "Fin prévue du jour " +
                    impact.before +
                    " au jour " +
                    impact.after +
                    " (" +
                    scheduleText(
                      "finish.change",
                      impact.after - impact.before,
                    ) +
                    ")."
                  : "",
                extra
                  ? "Contrôles de compatibilité supplémentaires : " +
                    scheduleText("duration", extra) +
                    "."
                  : "",
                "La réception au jour " +
                  receipt +
                  " et la disponibilité du micrologiciel au jour " +
                  firmware +
                  " conditionnent le début de l’assemblage au jour " +
                  p.activities.F.startDay +
                  ".",
                receipt > firmware
                  ? "Les composants déterminent le début au plus tôt."
                  : "La réalisation du micrologiciel absorbe le délai de livraison.",
                risk
                  ? historyMessage(run, risk)
                  : choice.risk
                    ? checked
                      ? "Compatibilité vérifiée sans reprise."
                      : "Le risque de compatibilité reste ouvert."
                    : "",
                risk?.impact
                  ? "La fin prévue passe du jour " +
                    risk.impact.before +
                    " au jour " +
                    risk.impact.after +
                    "."
                  : "",
              ]
                .filter(Boolean)
                .join(" ")
            : decision + explanation + " " + consequence
        }
      />
      {!compact && (
        <>
          <div className="episode-top">
            <strong>Execution · D{run.day}</strong>
            <span>
              Finish D{p.day} · {date(run, p.day)} ·{" "}
              {money(p.spentCents, run.project.currency)}
            </span>
          </div>
          {[
            "C",
            "C-wait",
            "C-receive",
            "D",
            "F",
            ...(choice.risk?.effects.addTasks.map((t) => t.id) ?? []),
            "G",
          ].map((id) => {
            const task = run.project.tasks.find((t) => t.id === id);
            if (!task) return null;
            const state = p.activities[id];
            return (
              <div className="episode-row" key={id}>
                <span>{task.name}</span>
                <b>{activityLabel(run, task)}</b>
                <span>
                  D{state.startDay}–D{state.finishDay}
                </span>
              </div>
            );
          })}
          <p className="footnote">
            Dates include work already done and the current forecast. Only
            Calendar or an explicit advance moves time.
          </p>
        </>
      )}
    </section>
  );
}
