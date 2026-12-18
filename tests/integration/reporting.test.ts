import { it, expect } from "vitest";
import Papa from "papaparse";
import {
  advanceRun,
  finishDrivers,
  createRun,
  chooseDecision,
  planChange,
  teachingCases,
  charterText,
  validateCase,
  report,
} from "../../packages/core/src";
import {
  archive,
  csvCell,
  historyCsv,
  markdown,
  snapshot,
} from "../../apps/web/src/reporting";
const laboratory = createRun(teachingCases[2], "2026-12-19");
const generated = "2026-12-19T13:02:03.000Z";
it("detects finish sensitivity to contention and absence with no dependency edges", () => {
  const create = (capacity: number) =>
    createRun(
      validateCase({
        id: "work",
        title: "Work",
        budgetCents: 1000,
        deadlineDays: 5,
        currency: "EUR",
        resources: [{ id: "R", name: "Staff", capacity }],
        tasks: ["A", "B", "C"].map((id) => ({
          id,
          name: id,
          resources: id === "C" ? [] : ["R"],
          duration: id === "C" ? 3 : 2,
          costCents: 100,
        })),
      }),
      "2026-12-21",
    );
  expect(finishDrivers(create(1))).toEqual(["A", "B"]);
  const parallel = create(2);
  expect(finishDrivers(parallel)).toEqual(["C"]);
  const paused = planChange(parallel, {
    kind: "availability",
    target: "R",
    interval: {
      resource: "R",
      seats: 2,
      start: 1,
      returnDay: 3,
      reason: "absence",
      policy: "pause",
      cover: false,
    },
  });
  expect(finishDrivers(paused)).toEqual(["A", "B"]);
  expect(parallel).toEqual(create(2));
});
it("drafts governed charters without disclosing response menus or granting authority", () => {
  const p = validateCase({
    ...laboratory.original,
    governance: {
      owner: "Équipe",
      need: "Demonstration",
      manager: "PM",
      milestones: "A",
      revision: "2",
      approver: "Reviewer",
      scope: "Review | measure",
    },
  });
  const draft = charterText(p);
  expect(draft).toContain("Équipe");
  expect(draft).toContain("Not provided");
  expect(draft).toContain("Approval pending");
  expect(draft).toContain("Review \\| measure");
  expect(draft).not.toContain("Revise the layout");
  expect(charterText(p, { instructor: true })).toContain("Revise the layout");
  expect(() =>
    validateCase({ ...p, governance: { milestones: "unknown" } }),
  ).toThrow(/milestone/);
});
it("neutralizes spreadsheet text before quoting, leaving signed numbers numeric", () => {
  const zero = Papa.parse<Record<string, string>>(
    historyCsv(snapshot(laboratory, "run", "en")),
    { header: true },
  );
  expect(zero.data[0]).toMatchObject({
    type: "snapshot",
    run_id: "run",
    currency: "EUR",
    direct_payment_minor: "",
  });
  for (const prefix of [
    "=",
    "+",
    "-",
    "@",
    "\r",
    "\t",
    "\n",
    "  =",
    "\u200B+",
    "＝",
    "＠",
    "\u00a0-",
  ]) {
    const text = prefix + '1,"été";\nnext';
    const parsed = Papa.parse<string[]>(csvCell(text) + ",end", {
      delimiter: ",",
    });
    expect(parsed.data).toEqual([["'" + text, "end"]]);
  }
  expect(csvCell(-120)).toBe('"-120"');
  expect(csvCell(undefined)).toBe('""');
  expect(csvCell(0)).toBe('"0"');
});
it("uses the frozen run, a versioned ledger and a separate raw archive", () => {
  const resource = laboratory.project.resources[0].id;
  const held = planChange(laboratory, {
    kind: "availability",
    target: resource,
    interval: {
      resource,
      start: 1,
      returnDay: 3,
      seats: 1,
      reason: "absence",
      policy: "pause",
      cover: false,
    },
  });
  const response = '=SUM(1,2)\nÉté "avec", texte';
  const run = planChange(held, {
    kind: "followUp",
    target: "0",
    followUp: { role: "Lead", status: "closed", response, due: 3 },
  });
  expect(run.day).toBe(held.day);
  expect(run.log).toEqual(held.log);
  expect(() => planChange(run, { kind: "followUp", target: "-1" })).toThrow();
  for (const lang of ["en", "fr"]) {
    const s = snapshot(run, "r1", lang, generated);
    expect(s.summary).toEqual(report(run));
    const json = JSON.parse(archive(s, run));
    expect(json.run.followUps[0].response).toBe(response);
    const parsed = Papa.parse<Record<string, string>>(historyCsv(s), {
      header: true,
    });
    expect(parsed.errors).toEqual([]);
    expect(parsed.data[0]).toMatchObject({
      schema: "aspen.pm.v2",
      owner: "Lead",
      response: "'" + response,
      forecast_before_day: "20",
      forecast_after_day: "22",
      resource,
      direct_payment_minor: "",
      total_impact_minor: "0",
      calendar_date: "2026-12-19",
    });
    expect(markdown(s)).toContain(generated);
    expect(markdown(s)).not.toContain("Revise the layout");
  }
});
it("separates direct cost and forecast impact, retains concessions and realized evidence", () => {
  let run = advanceRun(createRun(teachingCases[0], "2026-12-21", 5), 100);
  const pending = snapshot(run, "s", "en");
  expect(pending.next).toContain("Components delayed");
  expect(markdown(pending)).not.toContain("Pay the team overtime");
  run = chooseDecision(run, "supplier-delay", "substitute", true);
  const hidden = snapshot(run, "s", "en", generated);
  expect(JSON.parse(archive(hidden, run)).run.deferredEffects).toEqual([]);
  expect(markdown(hidden)).toBe(
    markdown(
      snapshot({ ...run, deferredEffects: [], seed: 77 }, "s", "en", generated),
    ),
  );
  run = advanceRun(run, 100);
  run = advanceRun(
    chooseDecision(run, "calibration-drift", "accredited-lab"),
    100,
  );
  run = advanceRun(chooseDecision(run, "client-handover", "overtime"), 100);
  expect(run.status).toBe("completed");
  for (const lang of ["fr", "en"]) {
    const s = snapshot(run, "s", lang);
    const csv = Papa.parse<Record<string, string>>(historyCsv(s), {
      header: true,
    }).data;
    expect(
      csv.find((r) => r.decision_id === "substitute" && r.type === "decision"),
    ).toMatchObject({
      direct_payment_minor: "25000",
      total_impact_minor: "25000",
    });
    expect(csv.find((r) => r.type === "risk")).toMatchObject({
      direct_payment_minor: "",
      total_impact_minor: "40000",
    });
    expect(s.synopsis).toContain(lang === "fr" ? "dérogation" : "concession");
    expect(
      s.sections
        .find((x) => x.id === "issues")!
        .rows.some((row) =>
          row[1].includes(
            lang === "fr" ? "deux jours de reprise" : "Two rework days",
          ),
        ),
    ).toBe(true);
  }
});

it("keeps the original unknown return and the later confirmation distinct in both languages", () => {
  const resource = laboratory.project.resources[0].id;
  const planned = planChange(laboratory, {
    kind: "availability",
    target: resource,
    interval: {
      resource,
      start: 1,
      returnDay: null,
      reason: "absence",
      policy: "pause",
      seats: 1,
      cover: false,
    },
  });
  const held = advanceRun(planned, 50);
  const confirmed = planChange(held, { kind: "return", target: resource });
  for (const lang of ["en", "fr"]) {
    const report = snapshot(confirmed, "run", lang);
    expect(report.history[0].message).toBe(
      snapshot(planned, "run", lang).history[0].message,
    );
    const rows = Papa.parse<Record<string, string>>(historyCsv(report), {
      header: true,
    }).data;
    expect(rows[0]).toMatchObject({ resource, first_day: "1", return_day: "" });
    expect(rows.at(-1)).toMatchObject({
      resource,
      first_day: "1",
      return_day: "2",
      seats: "1",
    });
  }
});
