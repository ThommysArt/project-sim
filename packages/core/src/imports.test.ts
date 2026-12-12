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
  it("maps POD assignments and refuses to silently discard non-FS links or lag", () => {
    const row = draftRows(
      draft(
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
      ),
    )[0];
    expect(row.resources).toBe("Engineer");
    expect(row.predecessors).toContain("review link");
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
            room: "Planning",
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
  expect(imported.tasks[0].room).toBe("Planning");
  expect(imported.tasks).toEqual(saved.tasks);
});
