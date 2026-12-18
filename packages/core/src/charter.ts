import { baseline, money, workingDate } from "./engine";
import { governanceFields, milestoneIds, type ProjectCase } from "./model";

export function md(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/[\\|*_[\]`#]/g, "\\$&")
    .replace(/[\r\n]+/g, " ");
}
export function mdTable(headers: string[], rows: string[][]) {
  const row = (values: string[]) => "| " + values.map(md).join(" | ") + " |";
  return [row(headers), row(headers.map(() => "---")), ...rows.map(row)].join(
    "\n",
  );
}
export function charterText(
  p: ProjectCase,
  {
    start = p.plannedStartDate,
    fr = false,
    local = (text: string) => text,
    generated = new Date().toISOString(),
    instructor = false,
    runId,
  }: {
    start?: string;
    fr?: boolean;
    local?: (text: string) => string;
    generated?: string;
    instructor?: boolean;
    runId?: string;
  } = {},
) {
  const t = (en: string, french: string) => (fr ? french : en);
  const unknown = t("Not provided", "Non renseigné");
  const name = (s: string) => md(local(s));
  const plan = baseline(p, start);
  const date = (day: number) =>
    "D" + day + (start ? " · " + workingDate(start, day, p.workingDays) : "");
  const cash = (v: number) => money(v, p.currency, fr ? "fr-FR" : "en-GB");
  const field = (key: keyof typeof governanceFields) =>
    "- **" +
    governanceFields[key][fr ? 1 : 0] +
    "** — " +
    md(p.governance?.[key] || unknown);
  const milestones = milestoneIds(p);
  const checks = p.events
    .filter((e) => e.criterion)
    .map((e) => [
      local(e.criterion!),
      e.evidenceTaskId ?? e.taskId,
      t("To verify", "À vérifier"),
    ]);
  const dates = p.tasks
    .filter((a) => milestones.has(a.id))
    .map(
      (a) =>
        "- " + name(a.name) + " · " + date(plan.activities[a.id].finishDay!),
    );
  const calendar = p.workingDays
    .map((day) =>
      new Intl.DateTimeFormat(fr ? "fr" : "en", {
        weekday: "short",
        timeZone: "UTC",
      }).format(Date.UTC(2026, 0, 4 + day)),
    )
    .join(", ");
  return [
    "# " +
      t("DRAFT · Project charter", "BROUILLON · Charte du projet") +
      " — " +
      name(p.title),
    t(
      "Simulation only. This draft grants no authority.",
      "Simulation uniquement. Ce brouillon ne vaut pas autorisation.",
    ),
    [
      t("Case", "Cas") + " " + md(p.id),
      runId && t("Run", "Partie") + " " + md(runId),
      "ASPEn v2",
      generated,
      fr ? "FR" : "EN",
      p.currency,
    ]
      .filter(Boolean)
      .join(" · "),
    [field("owner"), field("revision")].join("\n"),
    "## " + t("Objectives and scope", "Objectifs et périmètre"),
    name(p.description) || unknown,
    [
      field("need"),
      field("objectives"),
      field("scope"),
      field("exclusions"),
      field("deliverables"),
    ].join("\n"),
    "## " + t("Governance", "Gouvernance"),
    [
      field("sponsor"),
      field("manager"),
      field("authority"),
      field("stakeholders"),
    ].join("\n"),
    "## " + t("Baseline and constraints", "Référence et contraintes"),
    [
      t("Start", "Début") + " — " + (start ?? unknown),
      t("Baseline finish", "Fin de référence") + " — " + date(plan.day),
      t("Deadline", "Échéance") + " — " + date(p.deadlineDays),
      t("Baseline cost", "Coût de référence") + " — " + cash(plan.spentCents),
      t("Ceiling", "Plafond") + " — " + cash(p.budgetCents),
      t("Working days", "Jours ouvrés") + " — " + calendar,
    ]
      .map((l) => "- " + l)
      .join("\n"),
    "## " + t("Milestones", "Jalons"),
    dates.join("\n") || unknown,
    "## " + t("Acceptance criteria", "Critères de réception"),
    checks.length
      ? mdTable(
          [
            t("Criterion", "Critère"),
            t("Evidence activity ID", "Activité justificative"),
            t("Status", "État"),
          ],
          checks,
        )
      : unknown,
    "## " + t("Resources · capacity", "Ressources · capacité"),
    p.resources
      .map((r) => "- " + name(r.name) + " × " + r.capacity)
      .join("\n") || unknown,
    "## " + t("Assumptions and risks", "Hypothèses et risques"),
    p.assumptions.map((a) => "- " + name(a)).join("\n") || unknown,
    field("risks"),
    "## " + t("Approval pending", "Approbation en attente"),
    field("approver"),
    t("Signature and approval date", "Signature et date d’approbation") +
      " — " +
      unknown,
    "## " + t("Activity appendix", "Annexe des activités"),
    p.tasks.map((a) => "- " + name(a.name) + " (" + md(a.id) + ")").join("\n"),
    ...(instructor
      ? [
          "## " +
            t(
              "Instructor appendix · event rules",
              "Annexe formateur · règles des événements",
            ),
          ...p.events.map(
            (e) =>
              "### " +
              name(e.title) +
              "\n\n" +
              name(e.description) +
              "\n\n" +
              e.options
                .map((o) => "- " + name(o.title) + " — " + name(o.description))
                .join("\n"),
          ),
        ]
      : []),
    "",
  ].join("\n\n");
}
