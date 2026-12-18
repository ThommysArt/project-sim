import {
  acceptanceChecklist,
  achievement,
  activityLabel,
  baseline,
  forecast,
  linkLabel,
  md,
  mdTable,
  milestoneIds,
  money,
  report,
  workingDate,
  lost,
  type RunState,
  type RunLog,
} from "@aspen/core";
import { historyMessage, narrative, french } from "./locale";

export type Section = {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
  note?: string;
};
export function calendar(run: RunState) {
  const dates = new Map<number, string>([[0, run.startDate]]);
  return (day: number) => {
    if (!dates.has(day))
      dates.set(day, workingDate(run.startDate, day, run.project.workingDays));
    return dates.get(day)!;
  };
}
export function snapshot(
  run: RunState,
  runId: string,
  language: string,
  generated = new Date().toISOString(),
) {
  const fr = language === "fr",
    t = (a: string, b: string) => (fr ? b : a);
  const local = (s: string) => narrative(run, s, language);
  const ui = (s: string) => (fr && Object.hasOwn(french, s) ? french[s] : s);
  const p = run.project,
    done = run.status === "completed",
    plan = baseline(run.original, run.startDate),
    projection = forecast(run),
    summary = report(run);
  const date = calendar(run),
    day = (d: number) => "D" + d + " · " + date(d),
    cash = (n: number) => money(n, p.currency, fr ? "fr-FR" : "en-GB");
  const meta = {
    schema: "aspen.pm.v2",
    caseId: p.id,
    runId,
    revision: run.version,
    generated,
    language,
    currency: p.currency,
    statusDay: run.day,
    statusDate: date(run.day),
  };
  const unknown = t("Not provided", "Non renseigné"),
    empty = t("None recorded", "Aucun élément enregistré");
  const title = done
    ? t("Closure report", "Rapport de clôture")
    : t("Status report", "Rapport d’avancement");
  const basis = done ? t("Actual", "Réel") : t("Forecast", "Prévision");
  const heading = title + " · " + local(p.title);
  const identity = [
    t("Case", "Cas") + " " + p.id,
    t("Run", "Partie") + " " + runId,
    "r" + run.version,
    meta.schema,
    generated,
    language.toUpperCase(),
    p.currency,
  ].join(" · ");
  const status =
    t("Status date", "Date de situation") +
    " · " +
    day(run.day) +
    (run.day === 0 ? t(" (before work)", " (avant travaux)") : "");
  const disclaimer = t(
    "Training simulation. No real-world authorization.",
    "Simulation pédagogique. Aucune autorisation réelle.",
  );
  const margin = p.deadlineDays - projection.day;
  const measures: Section = {
    id: "performance",
    title: t("Performance", "Résultats"),
    headers: [
      t("Measure", "Indicateur"),
      t("Baseline", "Référence"),
      t("Limit", "Limite"),
      basis,
      t("Variance", "Écart"),
      t("Headroom", "Marge"),
    ],
    rows: [
      [
        t("Finish", "Fin"),
        day(plan.day),
        day(p.deadlineDays),
        day(projection.day),
        String(summary.slippage),
        String(margin),
      ],
      [
        t("Cost", "Coût"),
        cash(plan.spentCents),
        cash(p.budgetCents),
        cash(projection.spentCents),
        cash(summary.varianceCents),
        cash(-summary.budgetVarianceCents),
      ],
    ],
    note: t(
      "Variance = result minus baseline. Headroom = limit minus result, not a contingency allocation. Time differences in working days.",
      "Écart = résultat moins référence. Marge = limite moins résultat, sans provision implicite. Écarts en jours ouvrés.",
    ),
  };
  const history = run.log.map((entry, i) => ({
    entry,
    i,
    interval: run.availability?.find((a) =>
      entry.messageId === "availability.set"
        ? a.resource === entry.parameters?.resource &&
          a.start === entry.parameters?.start
        : entry.type === "decision" &&
          !!entry.eventId &&
          a.eventId === entry.eventId,
    ),
    ref: "H" + (i + 1),
    message: historyMessage(run, entry, language),
    follow: run.followUps?.[i],
  }));
  const evidence = history.filter(
    (h) => !["start", "complete"].includes(h.entry.type),
  );
  const open = evidence
    .filter((h) => h.follow && h.follow.status !== "closed")
    .sort((a, b) => (a.follow!.due ?? Infinity) - (b.follow!.due ?? Infinity));
  const pending = p.events.find((e) => e.id === run.pendingEventId);
  const absences = (run.availability ?? []).filter(
    (a) =>
      !done &&
      lost(a) &&
      a.start <= run.day + 1 &&
      (!a.returnDay || a.returnDay > run.day + 1),
  );
  const blocked = p.tasks.filter((a) => activityLabel(run, a) === "Blocked");
  const held =
    blocked.find((a) => run.activities[a.id].status === "active") ??
    blocked.find((a) => run.activities[a.id].blockedDays > 0) ??
    blocked[0];
  const blocker = pending
    ? local(pending.title)
    : absences.length
      ? "D" +
        (run.day + 1) +
        " · " +
        absences
          .map(
            (a) =>
              local(a.resource) +
              " × " +
              a.seats +
              " · " +
              t("Unavailable", "Indisponible") +
              " · " +
              p.tasks
                .filter(
                  (task) =>
                    task.resources.includes(a.resource) &&
                    run.activities[task.id].status !== "done",
                )
                .map((task) => task.id)
                .join(", "),
          )
          .join(" / ")
      : held
        ? [
            local(held.name),
            ...held.predecessors
              .filter((l) => run.activities[l.id].status !== "done")
              .map((l) => linkLabel(l)),
            ...held.resources
              .filter((id) =>
                p.tasks.some(
                  (a) =>
                    a.resources.includes(id) &&
                    run.activities[a.id].status === "active",
                ),
              )
              .map(local),
          ].join(" · ")
        : empty;
  const next = pending
    ? t("Decision required to resume", "Décision requise pour reprendre") +
      " · " +
      local(pending.title)
    : absences.some((a) => !a.returnDay)
      ? t("Confirm return in Resources", "Confirmer le retour dans Ressources")
      : open.length
        ? open[0].ref + " · " + (open[0].follow!.response || open[0].message)
        : done
          ? t(
              "Review acceptance evidence",
              "Vérifier les justificatifs de réception",
            )
          : t(
              "No decision pending · continue in Calendar",
              "Aucune décision en attente · continuer dans Calendrier",
            );
  const result = achievement(run);
  const outcome =
    done && acceptanceChecklist(run).length === 1
      ? t(
          "Work complete · acceptance criteria not provided",
          "Travail terminé · critères de réception non renseignés",
        )
      : done
        ? result.original
          ? t("Original criteria met", "Critères initiaux respectés")
          : result.amended
            ? t(
                "Amended criteria met by concession",
                "Critères révisés respectés par dérogation",
              )
            : t("Acceptance unresolved", "Réception non résolue")
        : t("Work in progress", "Travail en cours");
  const synopsis = [
    outcome,
    basis + " D" + projection.day + " · " + cash(projection.spentCents),
    margin < 0
      ? t("Overdue", "En retard")
      : t("Within deadline", "Dans les délais"),
    summary.budgetVarianceCents > 0
      ? t("Over budget", "Dépassement du budget")
      : t("Within ceiling", "Sous le plafond"),
    t("Spent", "Dépensé") + " " + cash(run.spentCents),
    t("Escaped defects", "Défauts non détectés") + " " + run.escapedDefects,
  ].join(" · ");
  const sections: Section[] = [measures];
  const add = (
    id: string,
    title: string,
    headers: string[],
    rows: string[][],
    note?: string,
  ) => sections.push({ id, title, headers, rows, note });
  const ref = t("Evidence", "Preuve"),
    state = t("Status", "État"),
    activity = t("Activity", "Activité"),
    response = t("Response", "Réponse"),
    effect = t("Finish change", "Évolution de la fin");
  const milestones = milestoneIds(run.original);
  const keys = p.tasks.filter(
    (a) =>
      milestones.has(a.id) ||
      projection.activities[a.id].finishDay === projection.day,
  );
  add(
    "milestones",
    t("Milestones and finishing work", "Jalons et travaux de fin"),
    [activity, t("Type", "Type"), basis],
    keys.map((a) => [
      local(a.name),
      milestones.has(a.id)
        ? t("Milestone", "Jalon")
        : t("Last finish", "Dernière fin"),
      day(projection.activities[a.id].finishDay!),
    ]),
    p.governance?.deliverables ||
      t("Named deliverables not provided.", "Livrables nommés non renseignés."),
  );
  add(
    "acceptance",
    t("Acceptance", "Réception"),
    [t("Criterion", "Critère"), state, ref],
    acceptanceChecklist(run).map((c) => [
      ui(local(c.name)),
      ui(c.status),
      c.detail
        .split(" · ")
        .map((s) => ui(local(s)))
        .join(" · "),
    ]),
  );
  const delta = (l: RunLog) =>
    l.impact ? "D" + l.impact.before + " → D" + l.impact.after : "—";
  const waits = p.tasks.flatMap((a) =>
    (run.activities[a.id].waits ?? []).map((w) => [
      a.id + " · " + local(a.name),
      local(w.resource),
      "D" + w.start + "–D" + (w.start + w.days - 1),
      w.holders.join(", ") || "—",
      w.finishGain == null ? unknown : String(w.finishGain),
    ]),
  );
  if (waits.length)
    add(
      "waits",
      t("Resource constraints", "Contraintes de ressources"),
      [
        activity,
        t("Resource", "Ressource"),
        t("Wait", "Attente"),
        t("Occupying activities", "Activités concurrentes"),
        t("Days saved", "Jours gagnés"),
      ],
      waits,
      t(
        "Each estimate removes this activity’s need for the resource at the start of the wait and reforecasts separately. Zero means no finish gain. Do not sum rows.",
        "Chaque estimation retire le besoin de cette ressource pour cette activité au début de l’attente et recalcule la fin séparément. Zéro signifie aucun gain. Ne pas additionner les lignes.",
      ),
    );
  const risks: string[][] = [];
  if (p.governance?.risks) risks.push([p.governance.risks, unknown, unknown]);
  for (const e of p.events) {
    const o = e.options.find((o) => o.id === run.decisions[e.id]);
    if (!o) continue;
    const gate = o.risk?.atTaskId;
    if (
      gate &&
      !done &&
      run.activities[gate]?.status === "waiting" &&
      !run.observedRisks?.includes(e.id) &&
      !run.log.some((l) => l.type === "risk" && l.eventId === e.id)
    )
      risks.push([
        local(o.title),
        String(o.risk!.probability * 100) + "%",
        local(p.tasks.find((a) => a.id === gate)?.name ?? gate),
      ]);
    if (o.exposure)
      risks.push([
        local(o.exposure.description),
        String(o.exposure.probability * 100) + "%",
        t("After delivery · excluded", "Après livraison · exclu"),
      ]);
  }
  add(
    "risks",
    t("Known and residual risks", "Risques connus et résiduels"),
    [
      t("Exposure", "Exposition"),
      t("Probability", "Probabilité"),
      t("When", "Moment"),
    ],
    risks,
  );
  add(
    "issues",
    t("Realized issues and interruptions", "Incidents et interruptions"),
    [ref, t("Observed", "Observation"), effect, response],
    evidence
      .filter(
        (h) =>
          ["risk", "event"].includes(h.entry.type) ||
          (h.entry.messageId === "availability.set" && lost(h.interval) > 0),
      )
      .map((h) => {
        const decision =
          h.entry.type === "event"
            ? history.find(
                (d) =>
                  d.entry.type === "decision" &&
                  d.entry.eventId === h.entry.eventId,
              )
            : undefined;
        return [
          h.ref + " · D" + h.entry.day,
          h.message,
          delta(h.entry),
          decision
            ? decision.ref + " · " + decision.message
            : h.follow?.response || unknown,
        ];
      }),
  );
  const followRows = evidence.filter(
    (h) =>
      h.follow ||
      (h.entry.type === "event" && pending?.id === h.entry.eventId) ||
      h.entry.type === "risk" ||
      (h.entry.messageId === "availability.set" && lost(h.interval) > 0),
  );
  add(
    "actions",
    t("Decisions and follow-up", "Décisions et suivi"),
    [
      ref,
      t("Trigger", "Déclencheur"),
      t("Owner", "Responsable"),
      t("Due", "Échéance"),
      state,
      response,
    ],
    followRows.map((h) => [
      h.ref,
      h.message,
      h.follow?.role || t("Unassigned", "Non attribué"),
      h.follow?.due == null ? "—" : day(h.follow.due),
      h.follow
        ? {
            open: t("Open", "Ouvert"),
            progress: t("In progress", "En cours"),
            closed: t("Closed", "Clos"),
          }[h.follow.status]
        : unknown,
      h.follow?.response || unknown,
    ]),
    next,
  );
  add(
    "changes",
    t(
      "Recorded changes and concessions",
      "Modifications et dérogations consignées",
    ),
    [
      ref,
      t("Change", "Modification"),
      t("Approver", "Approbateur"),
      effect,
      t("Payment", "Paiement"),
      t("Total impact", "Impact total"),
    ],
    evidence
      .filter(
        (h) =>
          h.entry.type === "decision" ||
          (h.entry.type === "note" && h.entry.impact),
      )
      .map(({ entry: l, ref, message }) => [
        ref + " · D" + l.day,
        message,
        l.approvedBy ? local(l.approvedBy) : unknown,
        delta(l),
        l.costCents == null ? "—" : cash(l.costCents),
        l.impact ? cash(l.impact.cost) : "—",
      ]),
    t(
      "Forecast impact includes direct payment. Do not add these columns. A recorded response alone is not approval.",
      "L’impact prévisionnel inclut le paiement direct. Ne pas additionner ces colonnes. Une réponse consignée ne vaut pas approbation.",
    ),
  );
  const method = t(
    "The schedule uses recorded dependencies, capacity and availability. Open absences assume return at review. Unresolved event effects and post-delivery exposure are excluded. Finishing activities do not establish float or a critical path.",
    "Le calendrier tient compte des dépendances, capacités et disponibilités. Un retour inconnu est supposé à la revue. Les effets non décidés et les risques après livraison sont exclus. Les dernières activités ne déterminent ni marge libre ni chemin critique.",
  );
  const horizon = Math.max(plan.day, projection.day, p.deadlineDays);
  const timeline = p.tasks.map((task) =>
    [plan, projection].map((state) => {
      const a = state.activities[task.id];
      return a?.startDay != null && a.finishDay != null
        ? {
            x: ((a.startDay - 1) * 100) / horizon,
            w: ((a.finishDay - a.startDay + 1) * 100) / horizon,
          }
        : null;
    }),
  );
  const range = (a: RunState["activities"][string]) =>
    a?.startDay != null && a.finishDay != null
      ? "D" + a.startDay + "–D" + a.finishDay
      : "—";
  add(
    "schedule",
    t("Appendix · schedule", "Annexe · calendrier"),
    [
      activity,
      state,
      t("Baseline", "Référence"),
      basis,
      t("Finish date", "Date de fin"),
      t("Predecessors", "Prédécesseurs"),
    ],
    p.tasks.map((a) => [
      a.id + " · " + local(a.name),
      ui(activityLabel(run, a)),
      range(plan.activities[a.id]),
      range(projection.activities[a.id]),
      date(projection.activities[a.id].finishDay!),
      a.predecessors.map((l) => linkLabel(l)).join(", ") || "—",
    ]),
    t(
      "Outline = baseline, solid = " +
        basis.toLowerCase() +
        " (D1–D" +
        horizon +
        "). D = working day. Links default to finish-to-start. S = start, F = finish. Signed offsets in working days.",
      "Contour = référence, plein = " +
        basis.toLowerCase() +
        " (D1–D" +
        horizon +
        "). D = jour ouvré. Liens fin-début par défaut. S = début, F = fin. Décalages en jours ouvrés.",
    ),
  );
  const checkpoints = run.snapshots.filter(
    (point) =>
      point.day === run.day ||
      point.day % Math.max(1, Math.ceil(run.day / 8)) === 0,
  );
  const scale = Math.max(1, run.spentCents, plan.spentCents);
  const amounts = checkpoints.map((point) => [
    plan.snapshots[Math.min(point.day, plan.day)].spentCents,
    point.spentCents,
  ]);
  const spending = amounts.map((pair) =>
    pair.map((value) => ({ x: 0, w: (value * 100) / scale })),
  );
  if (run.day || run.spentCents)
    add(
      "spending",
      t("Appendix · cumulative cost", "Annexe · coût cumulé"),
      [t("Date", "Date"), t("Baseline", "Référence"), t("Spent", "Dépensé")],
      checkpoints.map((point, i) => [day(point.day), ...amounts[i].map(cash)]),
      t(
        "Selected working days. Outline = baseline, solid = actual spending. Scale",
        "Jours ouvrés sélectionnés. Contour = référence, plein = dépenses réelles. Échelle",
      ) +
        " 0 – " +
        cash(scale) +
        ".",
    );
  add(
    "history",
    t("Appendix · history", "Annexe · historique"),
    [ref, t("Date", "Date"), t("Record", "Enregistrement"), effect],
    history.map((h) => [h.ref, day(h.entry.day), h.message, delta(h.entry)]),
  );
  return {
    timeline,
    meta,
    heading,
    identity,
    disclaimer,
    status,
    synopsis,
    blocker,
    next,
    sections,
    summary,
    plan,
    history,
    evidence,
    empty,
    method,
    spending,
    date,
    language,
    basis,
  };
}
export type Snapshot = ReturnType<typeof snapshot>;
export function markdown(s: Snapshot) {
  return [
    "# " + md(s.heading),
    ...[
      s.identity,
      s.status,
      s.disclaimer,
      s.synopsis,
      (s.language === "fr" ? "Blocage · " : "Blocker · ") + s.blocker,
      (s.language === "fr" ? "Prochaine étape · " : "Next action · ") + s.next,
      s.method,
    ].map(md),
    ...s.sections.flatMap((section) => [
      "## " + section.title,
      ...(section.note ? [md(section.note)] : []),
      section.rows.length ? mdTable(section.headers, section.rows) : s.empty,
    ]),
    "",
  ].join("\n\n");
}
export function archive(s: Snapshot, run: RunState) {
  return JSON.stringify(
    {
      meta: s.meta,
      purpose: "Analysis archive only. Hidden draws removed. Not resumable.",
      summary: s.summary,
      run: { ...run, deferredEffects: [] },
      language: s.language,
      history: s.history.map((h) => h.message),
    },
    null,
    2,
  );
}
export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (
    typeof value === "string" &&
    /^(?:[\t\r\n]|[\s\p{Cf}]*[=+@\-＝＋＠－])/u.test(text)
  )
    text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function historyCsv(s: Snapshot) {
  const m = s.meta;
  const header =
    "schema,case_id,run_id,revision,generated_utc,language,status_day,status_date,evidence,working_day,calendar_date,type,message,activity_id,event_id,decision_id,approver,forecast_before_day,forecast_after_day,total_impact_minor,direct_payment_minor,currency,minor_per_unit,resource,affected_activities,owner,due_day,status,response,seats,first_day,return_day,cover";
  const metadata = [
    m.schema,
    m.caseId,
    m.runId,
    m.revision,
    m.generated,
    m.language,
    m.statusDay,
    m.statusDate,
  ];
  if (!s.history.length) {
    const row = Array(header.split(",").length).fill("");
    row.splice(0, metadata.length, ...metadata);
    row[11] = "snapshot";
    row[21] = m.currency;
    row[22] = 100;
    return "\uFEFF" + header + "\r\n" + row.map(csvCell).join(",");
  }
  return (
    "\uFEFF" +
    [
      header,
      ...s.history.map(({ entry: l, ref, message, follow, interval }) =>
        [
          ...metadata,
          ref,
          l.day,
          s.date(l.day),
          l.type,
          message,
          l.taskId,
          l.eventId,
          l.optionId,
          l.approvedBy,
          l.impact?.before,
          l.impact?.after,
          l.impact?.cost,
          l.costCents,
          m.currency,
          100,
          interval?.resource ?? l.parameters?.resource,
          l.affectedTasks?.join("; "),
          follow?.role,
          follow?.due,
          follow?.status,
          follow?.response,
          interval?.seats,
          interval?.start,
          interval?.returnDay,
          interval?.cover,
        ]
          .map(csvCell)
          .join(","),
      ),
    ].join("\r\n")
  );
}
