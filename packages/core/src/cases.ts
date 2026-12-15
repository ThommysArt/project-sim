import { validateCase, type ProjectCase } from "./model";

const task = (
  id: string,
  name: string,
  duration: number,
  cost: number,
  predecessors: string[],
  resources: string[],
  room: string,
) => ({
  id,
  name,
  duration,
  costCents: cost * 100,
  predecessors,
  resources,
  room,
});
const change = (
  taskId: string,
  durationDelta = 0,
  costDelta = 0,
  waitDays = 0,
) => ({ taskId, durationDelta, costDeltaCents: costDelta * 100, waitDays });
const resource = (id: string) => ({ id, name: id, capacity: 1 });
const shared = [
  "Whole working days, Monday to Friday, without holidays.",
  "Each named resource can work on one activity per day.",
  "Fixed work-package costs accrue over productive days; waiting adds no idle wages or overhead.",
  "Teaching probabilities are exercise parameters, not measured industry statistics.",
  "Cases approved by the project owner for the prototype; domain validation remains pending.",
];

export const teachingCases: ProjectCase[] = [
  validateCase({
    id: "sensor-prototype",
    title: "Sensor prototype delivery",
    sector: "Product engineering",
    description:
      "Deliver an environmental sensor prototype. Manage a supplier delay while hardware and firmware progress in parallel.",
    currency: "EUR",
    budgetCents: 800000,
    deadlineDays: 20,
    origin: "teaching",
    assumptions: [
      ...shared,
      "Component specifications are agreed with requirements, so procurement can overlap electronics design.",
      "The buyer is reserved for the entire component lead time.",
      "A substitute component needs one additional day of compatibility checks.",
    ],
    resources: ["Analyst", "Engineer", "Buyer", "Developer", "Technician"].map(
      resource,
    ),
    tasks: [
      task(
        "A",
        "Agree requirements and acceptance checks",
        2,
        400,
        [],
        ["Analyst"],
        "Project Control Center",
      ),
      task(
        "B",
        "Design electronics",
        3,
        900,
        ["A"],
        ["Engineer"],
        "Project Control Center",
      ),
      task("C", "Obtain components", 5, 1800, ["A"], ["Buyer"], "Finance & Resources"),
      task("D", "Implement firmware", 5, 1500, ["B"], ["Developer"], "Engineering & Innovation Lab"),
      task(
        "E",
        "Assemble prototype",
        3,
        900,
        ["C", "D"],
        ["Technician"],
        "Finance & Resources",
      ),
      task(
        "F",
        "Run functional and calibration checks",
        3,
        900,
        ["E"],
        ["Engineer", "Technician"],
        "Human Resources",
      ),
      task(
        "G",
        "Complete customer acceptance",
        2,
        400,
        ["F"],
        ["Analyst"],
        "Break Room",
      ),
    ],
    events: [
      {
        id: "supplier-delay",
        taskId: "C",
        category: "Supply chain",
        title: "Components delayed",
        description:
          "The supplier announces four additional working days before the components arrive. Assembly needs both components and firmware.",
        options: [
          {
            id: "wait",
            title: "Accept the delay",
            description:
              "Keep the order. Components arrive four working days later; no direct extra cost.",
            effects: { taskChanges: [change("C", 4)] },
          },
          {
            id: "expedite",
            title: "Expedite the shipment",
            description:
              "Pay €600. Reduce the additional delay to one working day.",
            effects: {
              taskChanges: [change("C", 1)],
              immediateCostCents: 60000,
            },
          },
          {
            id: "substitute",
            title: "Use a substitute component",
            description:
              "Pay €250, keep the delivery schedule and add one day of compatibility checks. A 20% chance of failed checks adds two rework days and €400.",
            effects: {
              taskChanges: [change("F", 1)],
              immediateCostCents: 25000,
            },
            risk: {
              probability: 0.2,
              atTaskId: "F",
              description:
                "The substitute component failed compatibility checks. Two rework days and €400 are required before acceptance.",
              effects: {
                taskChanges: [change("F", 2, 400)],
                note: "Compatibility rework is mandatory; acceptance requires a successful check.",
              },
            },
          },
        ],
      },
    ],
  }),
  validateCase({
    id: "service-migration",
    title: "Small service data migration",
    sector: "Software delivery",
    description:
      "Move an internal service to a replacement data store. Balance specialist availability, verification effort and escaped defects.",
    currency: "EUR",
    budgetCents: 650000,
    deadlineDays: 19,
    origin: "teaching",
    assumptions: [
      ...shared,
      "Temporary cover is productive immediately.",
      "The event introduces one exercise defect. Full verification finds it; shortened verification has a 50% chance of missing it.",
      "An escaped defect requires recovery and remains recorded after correction.",
    ],
    resources: ["Analyst", "Developer", "Platform engineer", "Tester"].map(
      resource,
    ),
    tasks: [
      task(
        "A",
        "Audit data and agree acceptance checks",
        2,
        400,
        [],
        ["Analyst"],
        "Project Control Center",
      ),
      task(
        "B",
        "Define transformation mappings",
        3,
        900,
        ["A"],
        ["Developer"],
        "Project Control Center",
      ),
      task(
        "C",
        "Prepare sandbox",
        2,
        600,
        ["A"],
        ["Platform engineer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "D",
        "Build migration scripts",
        4,
        1200,
        ["B", "C"],
        ["Developer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "E",
        "Integrate with the service",
        3,
        900,
        ["D"],
        ["Developer"],
        "Client Meeting Room",
      ),
      task("F", "Verify migrated data", 4, 800, ["E"], ["Tester"], "Human Resources"),
      task(
        "G",
        "Cut over and confirm operation",
        1,
        300,
        ["F"],
        ["Platform engineer"],
        "Finance & Resources",
      ),
    ],
    events: [
      {
        id: "developer-absence",
        taskId: "D",
        category: "Resources",
        title: "Developer unavailable",
        description:
          "The migration developer is unavailable for two working days. A mapping defect will also need verification before cutover.",
        options: [
          {
            id: "wait",
            title: "Wait and retain full verification",
            description:
              "Wait two days, retain the four-day verification allocation and correct the exercise defect within it.",
            effects: { taskChanges: [change("D", 0, 0, 2)] },
          },
          {
            id: "cover",
            title: "Hire temporary cover",
            description:
              "Pay €700 to preserve the schedule and keep full verification.",
            effects: { immediateCostCents: 70000 },
          },
          {
            id: "shorten",
            title: "Shorten verification after waiting",
            description:
              "Wait two days, then reduce verification to two days and €400. A missed defect adds three recovery days, €900 and one escaped defect.",
            effects: {
              taskChanges: [change("D", 0, 0, 2), change("F", -2, -400)],
            },
            risk: {
              probability: 0.5,
              atTaskId: "G",
              description:
                "A mapping defect escaped shortened verification. Cutover needs three days of mandatory recovery and €900.",
              effects: {
                taskChanges: [change("G", 3, 900)],
                escapedDefects: 1,
              },
            },
          },
        ],
      },
    ],
  }),
  validateCase({
    id: "laboratory-installation",
    title: "Laboratory workstation installation",
    sector: "Facilities engineering",
    description:
      "Install and certify a laboratory workstation. Resolve mandatory electrical work without double-booking the technician.",
    currency: "EUR",
    budgetCents: 750000,
    deadlineDays: 18,
    origin: "teaching",
    assumptions: [
      ...shared,
      "Rewiring follows room preparation; installation requires both rewiring and equipment.",
      "Safety inspection cannot be skipped.",
      "Extended shifts have no assumed fatigue penalty in this model.",
    ],
    resources: [
      "Engineer",
      "Buyer",
      "Technician",
      "Inspector",
      "External electrician",
    ].map(resource),
    tasks: [
      task("A", "Survey the room", 2, 600, [], ["Engineer"], "Project Control Center"),
      task(
        "B",
        "Approve installation layout",
        3,
        900,
        ["A"],
        ["Engineer"],
        "Project Control Center",
      ),
      task(
        "C",
        "Obtain workstation equipment",
        4,
        2000,
        ["B"],
        ["Buyer"],
        "Finance & Resources",
      ),
      task("D", "Prepare the room", 3, 900, ["B"], ["Technician"], "Engineering & Innovation Lab"),
      task(
        "E",
        "Install equipment",
        3,
        900,
        ["C", "D"],
        ["Technician"],
        "Finance & Resources",
      ),
      task("F", "Calibrate equipment", 2, 600, ["E"], ["Engineer"], "Human Resources"),
      task(
        "G",
        "Complete safety inspection",
        2,
        500,
        ["F"],
        ["Inspector"],
        "Project Control Center",
      ),
    ],
    events: [
      {
        id: "rewiring",
        taskId: "D",
        category: "Site conditions",
        title: "Mandatory electrical work",
        description:
          "The room needs rewiring after preparation. Installation must wait for equipment and completed electrical work. Safety inspection remains mandatory.",
        options: [
          {
            id: "internal",
            title: "Use the existing technician",
            description:
              "Add three working days of rewiring at €900. The technician cannot perform two activities simultaneously.",
            effects: {
              addTasks: [
                task(
                  "R",
                  "Rewire the room",
                  3,
                  900,
                  ["D"],
                  ["Technician"],
                  "Engineering & Innovation Lab",
                ),
              ],
              taskChanges: [{ ...change("E"), predecessors: ["C", "R"] }],
            },
          },
          {
            id: "external",
            title: "Hire an external electrician",
            description:
              "One day of rewiring at €1,200. Preserve the original finish date but exceed the budget by €100.",
            effects: {
              addTasks: [
                task(
                  "R",
                  "Rewire the room",
                  1,
                  1200,
                  ["D"],
                  ["External electrician"],
                  "Engineering & Innovation Lab",
                ),
              ],
              taskChanges: [{ ...change("E"), predecessors: ["C", "R"] }],
            },
          },
          {
            id: "extended",
            title: "Arrange an extended shift",
            description:
              "Two working days of rewiring at €1,100, using the existing technician.",
            effects: {
              addTasks: [
                task(
                  "R",
                  "Rewire the room",
                  2,
                  1100,
                  ["D"],
                  ["Technician"],
                  "Engineering & Innovation Lab",
                ),
              ],
              taskChanges: [{ ...change("E"), predecessors: ["C", "R"] }],
            },
          },
        ],
      },
    ],
  }),
];
