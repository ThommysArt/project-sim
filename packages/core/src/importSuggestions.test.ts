import { describe, it, expect } from "vitest";
import { validateCase } from "./model";
import { draftRows, projectFromRows, type ImportDraft } from "./imports";
import { suggestEvents, suggestRoom } from "./importSuggestions";

const draft = (fields: Record<string, unknown>): ImportDraft => ({
  schema_version: "0.1",
  status: "draft_requires_review",
  source: { filename: "test", sha256: "test", format: "csv" },
  metadata: {},
  issues: [],
  notes: [],
  tasks: [{ source: { row: 2 }, raw: fields, fields }],
});

describe("imported station suggestions", () => {
  it("routes activities to a station by name, resources or an explicit column", () => {
    expect(suggestRoom("Database migration", "")).toBe(
      "Engineering & Innovation Lab",
    );
    expect(suggestRoom("Site preparation", "Achats, fournisseurs")).toBe(
      "Finance & Resources",
    );
    expect(suggestRoom("Recrutement de l'équipe", "")).toBe("Human Resources");
    expect(suggestRoom("Revue client", "")).toBe("Client Meeting Room");
    expect(suggestRoom("Approbation du sponsor", "")).toBe(
      "Executive Management",
    );
    expect(suggestRoom("Planification initiale", "")).toBe(
      "Project Control Center",
    );
    expect(suggestRoom("Assemblage", "", "Open Space")).toBe("Open Space");
    // A legacy station label is not a room; suggestions still apply.
    expect(suggestRoom("Assemblage", "", "Admin")).toBe("Open Space");
  });

  it("keeps suggested rooms attached to each imported activity", () => {
    const project = projectFromRows(
      draftRows(draft({ id: "1", name: "Procurement plan", duration: "2", cost: "10" })),
      {
        id: "suggestions",
        title: "Station test",
        description: "",
        currency: "USD",
        budget: "1000",
        deadline: "10",
      },
    );
    expect(project.tasks[0].room).toBe("Finance & Resources");
  });
});

describe("imported decision suggestions", () => {
  it("spreads decisions across the schedule with editable options", () => {
    const rows = [
      ["1", "Kickoff", "15"],
      ["2", "Design", "50"],
      ["3", "Build", "80"],
      ["4", "Test", "20"],
      ["5", "Launch", "40"],
      ["6", "Handover", "10"],
      ["7", "Support", "30"],
      ["8", "Close", "5"],
    ].map(([id, name, cost]) => ({
      id,
      name,
      duration: "1",
      cost,
      predecessors: "",
      resources: "Crew",
      room: suggestRoom(name, "") as never,
      source: { row: 1 },
    }));
    const events = suggestEvents(rows, 100);
    expect(events.length).toBe(2);
    expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
    for (const event of events)
      expect(rows.some((r) => r.id === event.taskId)).toBe(true);
    const expedite = events[0].options.find((o) => o.id === "expedite")!;
    expect(expedite.effects.immediateCostCents).toBeGreaterThan(0);
    // Suggested decisions validate as part of the case.
    const project = projectFromRows(rows, {
      id: "decision-test",
      title: "Decision test",
      description: "",
      currency: "USD",
      budget: "1000",
      deadline: "10",
    });
    expect(project.events.length).toBe(2);
    expect(() => validateCase(JSON.parse(JSON.stringify(project)))).not.toThrow();
  });

  it("lets an explicit event list replace the suggestions", () => {
    const rows = draftRows(
      draft({ id: "1", name: "Design", duration: "2", cost: "10" }),
    );
    const event = {
      id: "custom",
      taskId: "1",
      category: "Planning",
      title: "Custom decision",
      description: "How to proceed?",
      options: [
        { id: "a", title: "A", description: "Proceed.", effects: {} },
        { id: "b", title: "B", description: "Hold.", effects: {} },
      ],
    };
    const project = projectFromRows(rows, {
      id: "override-test",
      title: "Override test",
      description: "",
      currency: "USD",
      budget: "1000",
      deadline: "10",
      events: [event as never],
    });
    expect(project.events.map((e) => e.id)).toEqual(["custom"]);
  });
});
