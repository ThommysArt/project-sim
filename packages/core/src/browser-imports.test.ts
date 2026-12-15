import { describe, it, expect } from "vitest";
import { importProject } from "../../../apps/web/src/imports";
import { groupCells, grid } from "../../../apps/web/src/imports/tables";
import { draftRows } from "./imports";
import { utils, write } from "@e965/xlsx";
const parse = (text: string, name = "tasks.csv") =>
  importProject(new File([text], name), "", false);

describe("Browser-only project imports", () => {
  it("preserves source fields and leaves ambiguous columns empty", async () => {
    const draft = await parse(
      'id;activity;duration;cost;planned_cost;notes\nA;"Design; build";2;10;20;review',
    );
    expect(draft.tasks[0].raw.notes).toBe("review");
    expect(draftRows(draft)[0]).toMatchObject({
      name: "Design; build",
      cost: "",
      duration: "2",
    });
    expect(draft.issues[0].field).toBe("cost");
  });
  it("normalizes WBS identifiers and row-number predecessors", async () => {
    const draft = await parse(
      'WBS,Task Name,Duration,Predecessors,Resource Names\n1.1,Alpha,2 days,,Project manager\n1.2,Beta,3 days,1,Project manager\n2.1,Gamma,4 days,"1,2",Design team\n',
    );
    const rows = draftRows(draft);
    expect(rows.map((row) => row.id)).toEqual(["1.1", "1.2", "2.1"]);
    expect(rows[1].predecessors).toBe("1.1");
    expect(rows[2].predecessors).toBe("1.1, 1.2");
    expect(draft.issues.filter((issue) => issue.field === "id")).toHaveLength(
      0,
    );
  });
  it("rejects duplicate JSON keys and inconsistent CSV widths", async () => {
    await expect(parse('[{"id":1,"id":2}]', "file.json")).rejects.toThrow(
      "Duplicate JSON key",
    );
    await expect(parse("id,name\nA,Review,extra")).rejects.toThrow(
      "column count",
    );
  });
  it("requires worksheet selection and preserves formulas", async () => {
    const book = utils.book_new();
    for (const name of ["Tasks", "Other"]) {
      const tab = utils.aoa_to_sheet([
        ["id", "name", "cost"],
        ["A", "Check", { t: "n", v: 20, f: "10+10" }],
      ]);
      utils.book_append_sheet(book, tab, name);
    }
    const file = new File(
      [write(book, { type: "array", bookType: "xlsx" })],
      "schedule.xlsx",
    );
    await expect(importProject(file, "", false)).rejects.toThrow(
      "Tasks, Other",
    );
    const draft = await importProject(file, "Tasks", false);
    expect(draft.tasks[0].raw.cost).toBe("=10+10");
  });
  it("groups OCR boxes in reading order and recognizes aligned headers", async () => {
    const draft = await parse("[]", "empty.json");
    const cells = ["ID", "Name", "Duration", "A", "Plan", "2 days"].map(
      (text, i) => ({
        text,
        x: (i % 3) * 100,
        y: Math.floor(i / 3) * 40,
        width: 75,
        height: 20,
        score: 1,
      }),
    );
    grid(draft, groupCells(cells.reverse()), 1);
    expect(draftRows(draft)[0]).toMatchObject({
      id: "A",
      name: "Plan",
      duration: "2",
    });
  });
});
