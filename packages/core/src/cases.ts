import { validateCase, type ProjectCase } from "./model";

const task = (
  id: string,
  name: string,
  duration: number,
  cost: number,
  predecessors: (
    string | { id: string; type?: "FS" | "SS" | "FF" | "SF"; lagDays?: number }
  )[],
  resources: string[],
  room: string,
  notBeforeDate?: string,
) => ({
  id,
  name,
  duration,
  costCents: cost * 100,
  predecessors,
  resources,
  room,
  ...(notBeforeDate ? { notBeforeDate } : {}),
});
const change = (
  taskId: string,
  durationDelta = 0,
  costDelta = 0,
  waitDays = 0,
  predecessors?: {
    id: string;
    type?: "FS" | "SS" | "FF" | "SF";
    lagDays?: number;
  }[],
) => ({
  taskId,
  durationDelta,
  costDeltaCents: costDelta * 100,
  waitDays,
  ...(predecessors ? { predecessors } : {}),
});
const resource = (id: string, name = id, capacity = 1) => ({
  id,
  name,
  capacity,
});
const supplierWait = change("C", 5);
export const sensorCustomer = "Nia";
const customerApprover = `${sensorCustomer} · Customer representative (simulated)`;
const shared = [
  "Whole working days, Monday to Friday, without holidays.",
  "Each named resource can work on one activity per day.",
  "Package prices are fixed. Waiting adds no wages. Daily overhead, if set, applies once per elapsed working day.",
  "Teaching probabilities are exercise parameters, not measured industry statistics.",
  "Cases approved by the project owner for the prototype; domain validation remains pending.",
];

export const teachingCases: ProjectCase[] = [
  validateCase({
    id: "sensor-prototype",
    title: "Sensor prototype delivery",
    sector: "Product engineering",
    description:
      "Deliver an environmental sensor prototype. Manage a supplier delay, a calibration drift and a late client change across parallel hardware and firmware workstreams.",
    currency: "EUR",
    budgetCents: 1100000,
    deadlineDays: 24,
    origin: "teaching",
    assumptions: [
      ...shared,
      "Component specifications are agreed with requirements, so procurement can overlap electronics design.",
      "The buyer places the €1,600 order and spends one day checking receipt (€200). Supplier lead time reserves no staff.",
      "The original component is agreed with the customer. Substitution needs customer approval and additional compatibility checks.",
      `In this exercise, ${sensorCustomer} always approves the requested concessions. You must still request and record approval before committing.`,
      "A pre-check engineering assessment can flag calibration risk before formal testing. Changed acceptance criteria require the simulated customer's approval.",
    ],
    resources: ["Analyst", "Engineer", "Buyer", "Developer", "Technician"].map(
      (id) => resource(id),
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
        "Engineering & Innovation Lab",
      ),
      task(
        "C",
        "Obtain components · place order",
        1,
        1600,
        ["A"],
        ["Buyer"],
        "Finance & Resources",
      ),
      {
        ...task(
          "C-wait",
          "Supplier lead time",
          3,
          0,
          ["C"],
          [],
          "Finance & Resources",
        ),
        supplierWait: true,
      },
      task(
        "C-receive",
        "Receive and check components",
        1,
        200,
        ["C-wait"],
        ["Buyer"],
        "Finance & Resources",
      ),
      task(
        "D",
        "Implement firmware",
        5,
        1500,
        ["B"],
        ["Developer"],
        "Open Space",
      ),
      task(
        "E",
        "Design enclosure",
        3,
        700,
        ["A"],
        ["Engineer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "F",
        "Assemble prototype",
        3,
        900,
        ["C-receive", "D"],
        ["Technician"],
        "Engineering & Innovation Lab",
      ),
      task(
        "G",
        "Run functional and calibration checks",
        3,
        900,
        ["F", "E"],
        ["Engineer", "Technician"],
        "Engineering & Innovation Lab",
      ),
      task(
        "H",
        "Write user documentation",
        2,
        500,
        ["D"],
        ["Developer"],
        "Open Space",
      ),
      task(
        "I",
        "Prepare delivery and handover",
        2,
        400,
        ["G", "H"],
        ["Analyst"],
        "Client Meeting Room",
      ),
      task(
        "J",
        "Complete customer acceptance",
        2,
        400,
        ["I"],
        ["Analyst"],
        "Client Meeting Room",
      ),
    ],
    events: [
      {
        id: "supplier-delay",
        criterion: "Agreed component specification",
        evidenceTaskId: "C-receive",
        taskId: "C",
        category: "Supply chain",
        title: "Components delayed",
        description:
          "The supplier has lost the original delivery slot. Assembly needs both checked components and firmware.",
        options: [
          {
            id: "wait",
            title: "Accept the delay",
            description:
              "Keep the order. Components arrive six working days later; no direct extra cost.",
            effects: { taskChanges: [change("C-wait", 6)] },
          },
          {
            id: "expedite",
            title: "Expedite the shipment",
            description:
              "Pay 600 €. Reduce the additional delay to two working days.",
            effects: {
              taskChanges: [change("C-wait", 2)],
              immediateCostCents: 60000,
            },
          },
          {
            id: "substitute",
            title: "Use a substitute component",
            description:
              "Request customer approval to replace the agreed component. Pay 250 € and add one compatibility day. A failed fit check (20%) requires two rework days and 400 € before formal testing.",
            effects: {
              taskChanges: [change("G", 1)],
              acceptanceChange: {
                approver: customerApprover,
                description:
                  "Alternate component approved in place of the specified part. Compatibility checks and all performance requirements remain mandatory.",
              },
              immediateCostCents: 25000,
            },
            risk: {
              probability: 0.2,
              atTaskId: "G",
              description:
                "The substitute component failed compatibility checks. Two rework days and 400 € are required before delivery.",
              effects: {
                addTasks: [
                  task(
                    "C-fit",
                    "Correct substitute fit",
                    2,
                    400,
                    ["F", "E"],
                    ["Engineer", "Technician"],
                    "Engineering & Innovation Lab",
                  ),
                ],
                taskChanges: [
                  { ...change("G"), predecessors: ["F", "E", "C-fit"] },
                ],
                note: "Compatibility rework is mandatory; delivery requires a successful check.",
              },
            },
          },
        ],
      },
      {
        id: "calibration-drift",
        criterion: "Original sensor accuracy",
        taskId: "G",
        category: "Quality",
        title: "Pre-check flags calibration drift",
        description:
          "An engineering pre-check of the assembled unit indicates drift in humid conditions. Before formal calibration checks begin, agree corrective work or request a customer-approved tolerance concession.",
        options: [
          {
            id: "rework",
            title: "Extend the checks in-house",
            description:
              "Add two working days and 400 € of fixture work to the checks activity.",
            effects: {
              taskChanges: [change("G", 2, 400)],
            },
          },
          {
            id: "accredited-lab",
            title: "Send the unit to an accredited lab",
            description:
              "Pay 900 €. The lab adds one working day to the planned checks, one day less than in-house rework.",
            effects: {
              taskChanges: [change("G", 1)],
              immediateCostCents: 90000,
            },
          },
          {
            id: "accept-tolerance",
            title: "Accept the wider tolerance",
            description:
              "Request the customer's approval to accept wider tolerance. In this exercise the customer grants a concession; testing and acceptance duration and cost stay unchanged. After delivery, field drift carries a 30% warranty recall exposure. It does not extend acceptance.",
            effects: {
              acceptanceChange: {
                approver: customerApprover,
                description:
                  "Wider sensor tolerance accepted; original accuracy requirement is not met. No testing or acceptance work is removed.",
              },
            },
            exposure: {
              probability: 0.3,
              description:
                "Field drift may prompt a warranty recall after delivery. Allow one service day and €300 outside the project if it occurs.",
            },
          },
        ],
      },
      {
        id: "client-handover",
        criterion: "Full prototype and handover coverage",
        taskId: "I",
        category: "Client",
        title: "Client requests an earlier handover",
        description:
          "The client moved their review meeting forward and wants the prototype one working day earlier than the current plan allows.",
        options: [
          {
            id: "overtime",
            title: "Pay the team overtime",
            description:
              "Pay 700 € and compress the handover preparation into one day.",
            effects: {
              taskChanges: [change("I", -1)],
              immediateCostCents: 70000,
            },
          },
          {
            id: "hold-date",
            title: "Hold the agreed date",
            description:
              "Keep the schedule and explain the slip to the client. No cost, no schedule change.",
            effects: {
              note: "The client accepted the original handover date.",
            },
          },
          {
            id: "partial-delivery",
            title: "Deliver a partial prototype",
            description:
              "Request customer approval for reduced handover coverage. In this exercise it is granted: shorten handover preparation by one day and save 200 €. A 25% chance that the missing checks hide a defect adds a day, 400 € and one escaped defect.",
            effects: {
              taskChanges: [change("I", -1, -200)],
              acceptanceChange: {
                approver: customerApprover,
                description:
                  "Partial prototype with reduced handover coverage accepted. Full original delivery scope has not been achieved.",
              },
            },
            risk: {
              probability: 0.25,
              atTaskId: "J",
              description:
                "Reduced handover coverage let a defect reach the customer. One recovery day and 400 € were required.",
              effects: {
                taskChanges: [change("J", 1, 400)],
                escapedDefects: 1,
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
      "Move an internal service to a replacement data store. Balance specialist availability, verification effort, security review and escaped defects across a longer migration programme.",
    currency: "EUR",
    budgetCents: 1050000,
    deadlineDays: 26,
    origin: "teaching",
    assumptions: [
      ...shared,
      "Temporary cover is productive immediately.",
      "The developer-absence event introduces one exercise defect. Full verification finds it; shortened verification has a 50% chance of missing it.",
      "An escaped defect requires recovery and remains recorded after correction.",
      "Cutover requires completed verification and a one-working-day gap after the security review.",
      "Training can begin one working day after rollback planning starts; the steerco sign-off waits for cutover and training.",
    ],
    resources: [
      "Analyst",
      "Developer",
      "Platform engineer",
      "Tester",
      "Security reviewer",
    ].map((id) => resource(id)),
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
        "Open Space",
      ),
      task(
        "C",
        "Prepare sandbox environment",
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
        "Open Space",
      ),
      task(
        "E",
        "Design rollback plan",
        2,
        500,
        ["B"],
        ["Analyst"],
        "Project Control Center",
      ),
      task(
        "F",
        "Security review of data mappings",
        2,
        700,
        ["D"],
        ["Security reviewer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "G",
        "Load-test migration scripts",
        3,
        800,
        ["D"],
        ["Platform engineer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "H",
        "Integrate with the service",
        3,
        900,
        ["D", "G"],
        ["Developer"],
        "Open Space",
      ),
      task(
        "I",
        "Verify migrated data",
        4,
        800,
        ["H"],
        ["Tester"],
        "Engineering & Innovation Lab",
      ),
      task(
        "J",
        "Cut over and confirm operation",
        1,
        300,
        ["I", { id: "F", type: "FS", lagDays: 1 }],
        ["Platform engineer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "K",
        "Customer communications and training",
        2,
        500,
        [{ id: "E", type: "SS", lagDays: 1 }],
        ["Analyst"],
        "Client Meeting Room",
      ),
      task(
        "L",
        "Steerco review and sign-off",
        1,
        300,
        ["J", "K"],
        ["Analyst"],
        "Executive Management",
      ),
      task(
        "M",
        "Publish migration retrospective",
        1,
        200,
        ["L"],
        ["Analyst"],
        "Open Space",
      ),
    ],
    events: [
      {
        id: "developer-absence",
        absence: { resource: "Developer", days: 2, coverOption: "cover" },
        criterion: "Mapping defect corrected",
        evidenceTaskId: "I",
        taskId: "D",
        category: "Resources",
        title: "Developer unavailable",
        description:
          "The migration developer is unavailable for two working days. This exercise always includes one mapping defect. Full verification catches it. With shortened verification only the chance of missing it is sampled.",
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
            reserveEarly: true,
            title: "Hire temporary cover",
            description:
              "Pay 700 € to preserve the schedule and keep full verification.",
            effects: { immediateCostCents: 70000 },
          },
          {
            id: "shorten",
            title: "Shorten verification after waiting",
            description:
              "Wait two days, then reduce verification to two days and 400 €. There is a 50% chance of missing the exercise defect, adding three recovery days, 900 € and one escaped defect.",
            effects: {
              taskChanges: [change("D", 0, 0, 2), change("I", -2, -400)],
            },
            risk: {
              probability: 0.5,
              atTaskId: "J",
              description:
                "A mapping defect escaped shortened verification. Cutover needs three days of mandatory recovery and 900 €.",
              effects: {
                taskChanges: [change("J", 3, 900)],
                escapedDefects: 1,
              },
            },
          },
        ],
      },
      {
        id: "training-venue",
        taskId: "K",
        category: "Client",
        title: "Training venue double-booked",
        description:
          "The booked training room is unavailable for three working days. Communications and training share one activity, so waiting delays both.",
        options: [
          {
            id: "wait-venue",
            title: "Wait for the venue",
            description:
              "Delay the communications and training activity by three working days.",
            effects: { taskChanges: [change("K", 0, 0, 3)] },
          },
          {
            id: "book-alternative",
            title: "Book an alternative venue",
            description: "Pay 500 € for a nearby room and keep the schedule.",
            effects: { immediateCostCents: 50000 },
          },
          {
            id: "self-paced",
            title: "Switch to self-paced material",
            description:
              "Shorten training to one day and save 200 €. A 20% chance of errors at cutover adds one recovery day and 200 € to sign-off, plus one escaped defect.",
            effects: {
              taskChanges: [change("K", -1, -200)],
            },
            risk: {
              probability: 0.2,
              atTaskId: "L",
              description:
                "Untrained staff caused errors during cutover that escaped into production. One recovery day and 200 € were required.",
              effects: {
                taskChanges: [change("L", 1, 200)],
                escapedDefects: 1,
              },
            },
          },
        ],
      },
      {
        id: "load-test-bottleneck",
        taskId: "G",
        category: "Performance",
        title: "Benchmark flags a throughput risk",
        description:
          "A benchmark shows half the throughput required for cutover. A batch can commit just before a timeout, then be written twice when retried without a duplicate check. Choose mitigation or explicitly accept that cutover risk.",
        options: [
          {
            id: "optimize",
            title: "Optimise the scripts",
            description:
              "Add two working days and 400 € of profiling and rework to the load-test activity.",
            effects: {
              taskChanges: [change("G", 2, 400)],
            },
          },
          {
            id: "scale-out",
            title: "Scale out the sandbox",
            description:
              "Pay 1 200 € for parallel workers and recover one day.",
            effects: {
              taskChanges: [change("G", -1)],
              immediateCostCents: 120000,
            },
          },
          {
            id: "accept-risk",
            title: "Accept the throughput risk",
            description:
              "Proceed with the current scripts. A 35% chance of timeouts and duplicate records from batch retries adds two days, 800 € and one escaped defect at cutover.",
            effects: {
              note: "Throughput risk accepted for the cutover window.",
            },
            risk: {
              probability: 0.35,
              atTaskId: "J",
              description:
                "Timed-out migration batches were retried, duplicating records at cutover. Two recovery days, 800 € and one escaped defect were recorded.",
              effects: {
                taskChanges: [change("J", 2, 800)],
                escapedDefects: 1,
              },
            },
          },
        ],
      },
      {
        id: "secrets-exposure",
        taskId: "F",
        category: "Security",
        title: "Credentials exposed in mappings",
        description:
          "A configuration scan before the formal security review found legacy credentials embedded in the mappings. Decide how to remediate before cutover.",
        options: [
          {
            id: "remediate",
            title: "Remediate inside the review",
            description:
              "Add one working day and 300 € to strip and re-test the configuration.",
            effects: {
              taskChanges: [change("F", 1, 300)],
            },
          },
          {
            id: "defer-risk",
            title: "Defer rotation to the cutover window",
            description:
              "Keep the review on schedule. A 40% chance that auditors flag the live credentials adds one day and 500 € at cutover.",
            effects: {
              note: "Credential rotation deferred to the cutover window.",
            },
            risk: {
              probability: 0.4,
              atTaskId: "J",
              description:
                "Auditors flagged the unrotated credentials during cutover. One day and 500 € were spent on emergency rotation.",
              effects: {
                taskChanges: [change("J", 1, 500)],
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
      "Install and certify a laboratory workstation. Resolve layout disputes, procurement delays, mandatory rewiring, airflow nonconformance and inspector availability across a constrained site programme.",
    currency: "EUR",
    budgetCents: 1500000,
    deadlineDays: 26,
    plannedStartDate: "2026-03-02",
    origin: "teaching",
    assumptions: [
      ...shared,
      "Rewiring follows room preparation; installation requires both rewiring and equipment.",
      "Decommissioning and installation share one technician and cannot run together.",
      "Safety inspection cannot be skipped and the certification inspector has limited availability.",
      "Laboratory staff training cannot start before the training room booking window opens.",
      "A booster fan uses the electrician. In-place remediation extends the engineer’s airflow checks.",
    ],
    resources: [
      "Engineer",
      "Buyer",
      "Technician",
      "Inspector",
      "Electrician",
      "Analyst",
    ].map((id) => resource(id)),
    tasks: [
      task(
        "A",
        "Survey the room",
        2,
        600,
        [],
        ["Engineer"],
        "Project Control Center",
      ),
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
      task(
        "D",
        "Prepare the room",
        3,
        900,
        ["B"],
        ["Technician"],
        "Engineering & Innovation Lab",
      ),
      task(
        "L",
        "Decommission old bench",
        2,
        600,
        ["D"],
        ["Technician"],
        "Engineering & Innovation Lab",
      ),
      task(
        "E",
        "Install equipment",
        3,
        900,
        ["C", "D"],
        ["Technician"],
        "Engineering & Innovation Lab",
      ),
      task(
        "F",
        "Calibrate equipment",
        2,
        600,
        ["E"],
        ["Engineer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "G",
        "Complete safety inspection",
        2,
        500,
        ["F"],
        ["Inspector"],
        "Project Control Center",
      ),
      task(
        "H",
        "Install ventilation",
        3,
        1100,
        ["D"],
        ["Electrician"],
        "Engineering & Innovation Lab",
      ),
      task(
        "I",
        "Run airflow and noise tests",
        2,
        600,
        ["E", "H"],
        ["Engineer"],
        "Engineering & Innovation Lab",
      ),
      task(
        "J",
        "Train laboratory staff",
        2,
        500,
        ["I"],
        ["Analyst"],
        "Human Resources",
        "2026-03-25",
      ),
      task(
        "K",
        "Document as-built drawings",
        2,
        400,
        ["I"],
        ["Engineer"],
        "Project Control Center",
      ),
      task(
        "M",
        "Site acceptance and sign-off",
        1,
        300,
        ["G", "J", "K"],
        ["Inspector"],
        "Executive Management",
      ),
    ],
    events: [
      {
        id: "layout-dispute",
        criterion: "Safety clearance approved",
        taskId: "B",
        category: "Site conditions",
        title: "Layout disputed by the safety officer",
        description:
          "The safety officer has flagged the extraction clearance. Before layout approval can start, commit to a revised placement or obtain a specialist compliance ruling. Procurement and room preparation must wait for layout approval.",
        options: [
          {
            id: "revise",
            title: "Revise the layout",
            description:
              "Add one working day and 300 € to redraw and re-approve the placement.",
            effects: {
              taskChanges: [change("B", 1, 300)],
            },
          },
          {
            id: "escalate",
            title: "Obtain specialist safety approval",
            description:
              "Pay 600 € for an expedited specialist review. In this exercise the reviewer confirms that the existing placement meets the clearance requirement. Standard layout approval and the final safety inspection are still required.",
            effects: {
              immediateCostCents: 60000,
              note: "The safety specialist confirmed placement compliance. The standard layout approval and final safety inspection remain mandatory.",
            },
          },
        ],
      },
      {
        id: "equipment-delay",
        taskId: "C",
        category: "Supply chain",
        title: "Workstation delivery delayed",
        description: `The equipment supplier needs ${supplierWait.durationDelta} additional working days for the configured workstation. Installation cannot start without it.`,
        options: [
          {
            id: "wait-supplier",
            title: "Wait for the supplier",
            description: `Extend procurement by ${supplierWait.durationDelta} working days at no extra cost.`,
            effects: { taskChanges: [supplierWait] },
          },
          {
            id: "expedite-order",
            title: "Expedite the order",
            description:
              "Pay 1 500 € to cut the delay to two additional working days.",
            effects: {
              taskChanges: [change("C", 2)],
              immediateCostCents: 150000,
            },
          },
          {
            id: "alternative-model",
            title: "Source an equivalent model",
            description:
              "Pay 800 € for a catalogue-equivalent unit on the original schedule. A 25% chance that it needs recalibration adds two days and 500 €.",
            effects: { immediateCostCents: 80000 },
            risk: {
              probability: 0.25,
              atTaskId: "F",
              description:
                "The equivalent model requires two more calibration days and 500 € before safety inspection.",
              effects: {
                taskChanges: [change("F", 2, 500)],
              },
            },
          },
        ],
      },
      {
        id: "rewiring",
        taskId: "D",
        category: "Site conditions",
        title: "Mandatory electrical work",
        description:
          "The room needs rewiring after preparation. Installation must wait for equipment and completed electrical work. The old-bench decommissioning shares the same technician.",
        options: [
          {
            id: "internal",
            title: "Use the existing technician",
            description:
              "Add three working days of rewiring at 900 €. The technician cannot perform two activities simultaneously, so decommissioning queues ahead.",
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
              "One day of rewiring at 1 200 € by the external electrician, leaving the technician free for decommissioning and installation.",
            effects: {
              addTasks: [
                task(
                  "R",
                  "Rewire the room",
                  1,
                  1200,
                  ["D"],
                  ["Electrician"],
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
              "Two working days of rewiring at 1 100 € using the existing technician in an extended shift.",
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
      {
        id: "airflow-nonconformance",
        criterion: "Airflow verified to specification",
        taskId: "I",
        category: "Quality",
        title: "Commissioning estimate flags low airflow",
        description:
          "A ventilation commissioning estimate before formal airflow and noise testing indicates extraction 15% below the specified rate. Correction and verification are mandatory before staff training.",
        options: [
          {
            id: "remediate",
            title: "Remediate and retest",
            description:
              "Add two working days and 500 € to rework the ventilation and repeat the tests.",
            effects: {
              taskChanges: [change("I", 2, 500)],
            },
          },
          {
            id: "booster-fan",
            title: "Install a booster fan",
            description:
              "The external electrician adds a two-day booster-fan task at 700 €. Airflow tests wait for the installed fan and need one additional verification day. Sign-off also waits for the fan.",
            effects: {
              addTasks: [
                task(
                  "V",
                  "Install booster fan",
                  2,
                  700,
                  ["H"],
                  ["Electrician"],
                  "Engineering & Innovation Lab",
                ),
              ],
              taskChanges: [
                { ...change("I", 1), predecessors: ["E", "H", "V"] },
                {
                  ...change("M"),
                  predecessors: ["G", "J", "K", "V"],
                },
              ],
            },
          },
        ],
      },
      {
        id: "inspector-availability",
        absence: {
          resource: "Inspector",
          days: 15,
          coverOption: "deputy-inspector",
        },
        taskId: "G",
        category: "Resources",
        title: "Certification inspector unavailable",
        description:
          "The certification inspector is committed to another site for 15 working days. The safety inspection cannot be skipped or substituted silently.",
        options: [
          {
            id: "wait-inspector",
            title: "Wait for the inspector",
            description:
              "Delay the inspection by fifteen working days until the inspector returns.",
            effects: { taskChanges: [change("G", 0, 0, 15)] },
          },
          {
            id: "deputy-inspector",
            title: "Use the deputy inspector",
            description:
              "Pay 700 € for the deputy inspector to run the same checklist on schedule.",
            effects: { immediateCostCents: 70000 },
          },
        ],
      },
    ],
  }),
];
