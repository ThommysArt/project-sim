import { describe, it, expect } from "vitest";
import { teachingCases } from "./cases";
import { validateCase } from "./model";
import {
  draftRows,
  durationDays,
  projectFromRows,
  type ImportDraft,
} from "./imports";

const draft = (
  fields: Record<string, unknown>,
  format = "csv",
  metadata: Record<string, unknown> = {},
): ImportDraft => ({
  schema_version: "0.1",
  status: "draft_requires_review",
  source: { filename: "test", sha256: "test", format },
  metadata,
  issues: [],
  notes: [],
  tasks: [{ source: { row: 2 }, raw: fields, fields }],
});
describe("source draft normalization", () => {
  it("converts explicit source hours using the reviewed hours per day", () => {
    expect(durationDays("PT16H0M0S", null, 8)).toBe("2");
    expect(durationDays("4 hours", null, 8)).toBe("0.5");
    expect(durationDays("2 weeks", null, 8)).toBe("");
  });
  it("keeps missing values unresolved and source IDs as text", () => {
    const row = draftRows(draft({ id: "001", name: "Design" }))[0];
    expect(row.id).toBe("001");
    expect(row.duration).toBe("");
    expect(row.cost).toBe("");
  });
  it("retains explicit earliest-start dates and literal monetary amounts", () => {
    const row = draftRows(
      draft({
        id: "A",
        name: "Design",
        start: "2026-12-04T08:00:00",
        cost: "EUR 900",
      }),
    )[0];
    expect(row.startDate).toBe("2026-12-04");
    expect(row.cost).toBe("900");
  });
  it("maps POD assignments and preserves typed links with lag", () => {
    const source = draft(
      {
        id: "1",
        name: "Design",
        predecessors: [
          { PredecessorUID: ["2"], Type: ["3"], LinkLag: ["4800"] },
        ],
      },
      "pod",
      {
        Resources: { Resource: [{ UID: ["5"], Name: ["Engineer"] }] },
        Assignments: { Assignment: [{ TaskUID: ["1"], ResourceUID: ["5"] }] },
      },
    );
    const row = draftRows(source)[0];
    expect(row.resources).toBe("Engineer");
    expect(row.predecessors).toBe("2");
    expect(row.predecessorLinks).toEqual({
      "2": { type: "SS", lagDays: 1 },
    });
    expect(
      source.issues.filter((issue) => issue.field === "predecessors"),
    ).toHaveLength(0);
    draftRows(source);
    expect(
      source.issues.filter((issue) => issue.field === "predecessors"),
    ).toHaveLength(0);
  });
  it("bypasses XML milestones and preserves declared resource capacities", () => {
    const source = draft({}, "xml", {
      Resources: {
        Resource: [{ UID: ["1"], Name: ["Crew"], MaxUnits: ["3"] }],
      },
      Assignments: { Assignment: [{ TaskUID: ["3"], ResourceUID: ["1"] }] },
    });
    const task = (fields: Record<string, unknown>) => ({
      source: {},
      raw: fields,
      fields,
    });
    source.tasks = [
      task({
        id: "1",
        name: "Start",
        duration: "PT8H0M0S",
        cost: "50",
        summary: "0",
        milestone: "0",
        predecessors: [],
      }),
      task({
        id: "2",
        name: "Gate",
        duration: "PT0H0M0S",
        cost: "",
        summary: "0",
        milestone: "1",
        predecessors: [{ PredecessorUID: ["1"], Type: ["1"], LinkLag: ["0"] }],
      }),
      task({
        id: "3",
        name: "Install",
        duration: "PT16H0M0S",
        cost: "100",
        summary: "0",
        milestone: "0",
        predecessors: [{ PredecessorUID: ["2"], Type: ["1"], LinkLag: ["0"] }],
      }),
    ];
    const rows = draftRows(source, 8);
    expect(rows.map((row) => row.id)).toEqual(["1", "3"]);
    expect(rows[1]).toMatchObject({
      predecessors: "1",
      resources: "Crew",
      resourceCapacities: { Crew: 3 },
    });
    expect(
      source.issues.some((issue) => issue.message.includes("Milestone Gate")),
    ).toBe(true);
    const project = projectFromRows(rows, {
      id: "xml-test",
      title: "XML test",
      description: "",
      currency: "USD",
      budget: "1000",
      deadline: "10",
    });
    expect(project.resources).toEqual([
      { id: "Crew", name: "Crew", capacity: 3 },
    ]);
    expect(project.tasks.find((task) => task.id === "3")!.predecessors).toEqual(
      [{ id: "1", type: "FS", lagDays: 0 }],
    );
  });
  it("preserves working-time finish-to-start lag from XML links", () => {
    const source = draft(
      {
        id: "1",
        name: "Design",
        duration: "PT8H0M0S",
        cost: "50",
        predecessors: [
          {
            PredecessorUID: ["2"],
            Type: ["1"],
            LinkLag: ["9600"],
            LagFormat: ["7"],
          },
        ],
      },
      "xml",
    );
    source.tasks.push({
      source: {},
      raw: {
        id: "2",
        name: "Foundation",
        duration: "PT8H0M0S",
        cost: "50",
        summary: "0",
        milestone: "0",
        predecessors: [],
      },
      fields: {
        id: "2",
        name: "Foundation",
        duration: "PT8H0M0S",
        cost: "50",
        summary: "0",
        milestone: "0",
        predecessors: [],
      },
    });
    const rows = draftRows(source);
    const row = rows.find((r) => r.id === "1")!;
    expect(row.predecessors).toBe("2");
    expect(row.predecessorLinks).toEqual({ "2": { type: "FS", lagDays: 2 } });
    expect(
      source.issues.filter((issue) => issue.field === "predecessors"),
    ).toHaveLength(0);
    const project = projectFromRows(rows, {
      id: "lag-test",
      title: "Lag test",
      description: "",
      currency: "USD",
      budget: "1000",
      deadline: "10",
    });
    expect(project.tasks.find((task) => task.id === "1")!.predecessors).toEqual(
      [{ id: "2", type: "FS", lagDays: 2 }],
    );
  });
  it("preserves negative lag as a lead", () => {
    const source = draft(
      {
        id: "1",
        name: "Design",
        duration: "PT8H0M0S",
        cost: "50",
        predecessors: [
          {
            PredecessorUID: ["2"],
            Type: ["1"],
            LinkLag: ["-9600"],
            LagFormat: ["7"],
          },
        ],
      },
      "xml",
    );
    const row = draftRows(source)[0];
    expect(row.predecessorLinks).toEqual({ "2": { type: "FS", lagDays: -2 } });
    expect(
      source.issues.filter((issue) => issue.field === "predecessors"),
    ).toHaveLength(0);
  });
  it("flags elapsed and percent lags for review", () => {
    for (const [lagFormat, linkLag] of [
      ["8", "9600"],
      ["19", "500"],
    ]) {
      const source = draft(
        {
          id: "1",
          name: "Design",
          predecessors: [
            {
              PredecessorUID: ["2"],
              Type: ["1"],
              LinkLag: [linkLag],
              LagFormat: [lagFormat],
            },
          ],
        },
        "xml",
      );
      const row = draftRows(source)[0];
      expect(row.predecessorLinks).toBeUndefined();
      expect(
        source.issues.some(
          (issue) =>
            issue.field === "predecessors" &&
            issue.message.includes("finish-to-start without lag"),
        ),
      ).toBe(true);
    }
  });
  it("requires explicit budget and duration before a draft can run", () => {
    expect(() =>
      projectFromRows(
        [
          {
            id: "A",
            name: "Design",
            duration: "",
            cost: "100",
            predecessors: "",
            resources: "",
            room: "Project Control Center",
          },
        ],
        {
          id: "test",
          title: "Test",
          description: "",
          currency: "EUR",
          budget: "",
          deadline: "3",
        },
      ),
    ).toThrow(/budget/);
  });
});

it("imports a former room identifier without changing the project schedule or cost", () => {
  const saved = structuredClone(teachingCases[0]);
  const legacy = JSON.parse(JSON.stringify(saved));
  legacy.tasks[0].room = "Admin";
  const imported = validateCase(legacy);
  expect(imported.tasks[0].room).toBe("Project Control Center");
  expect(imported.tasks).toEqual(saved.tasks);
});

describe("ProjectLibre costs", () => {
  const schedule = () =>
    draft({ id: "1", FixedCost: ["10"] }, "pod", {
      Resources: {
        Resource: [{ UID: ["2"], StandardRate: ["29"], CostPerUse: ["5"] }],
      },
      Assignments: {
        Assignment: [
          {
            TaskUID: ["1"],
            ResourceUID: ["2"],
            Units: ["0.125"],
            Work: ["PT12H30M"],
          },
          { TaskUID: ["1"], ResourceUID: ["3"], Cost: ["25"] },
          { TaskUID: ["4"], ResourceUID: ["2"], Cost: ["1000"] },
        ],
      },
    });
  it("uses allocated work once, includes fixed and per-use costs, and respects explicit totals", () => {
    const source = schedule();
    expect(draftRows(source, 7)[0].cost).toBe("402.5");
    source.tasks[0].fields.cost = "0";
    expect(draftRows(source)[0].cost).toBe("0");
  });
  it("leaves incomplete totals for review", () => {
    const source = schedule();
    delete source.metadata.Resources;
    expect(draftRows(source)[0].cost).toBe("");
    expect(source.issues).toContainEqual(
      expect.objectContaining({ field: "cost" }),
    );
  });
});
