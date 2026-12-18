import { eventSchema, rooms, type Task } from "./model";
import type { TaskRow } from "./imports";

type Room = Task["room"];
const assignments: [Room, RegExp][] = [
  ["Engineering & Innovation Lab", /\b(tests?|testing|qa|validation|integration|security|securite|infrastructure|engineering|engineers?|deployment|deploy|deploiement|installation|prototype|audit|server|database|migration|maintenance)\b/],
  ["Open Space", /\b(ui|ux|interface|frontend|backend|api|design|development|developpement|developers?|developpeurs?|build|implementation|coding|code|software|programming|production|conception|construction)\b/],
  ["Human Resources", /\b(hr|rh|hiring|recruitment|recrutement|staffing|onboarding|training|formation|train)\b/],
  ["Finance & Resources", /\b(procurement|purchase|purchasing|suppliers?|vendors?|finance|financial|budget|invoice|contract|contracts|achats?|fournisseurs?|contrat|commande|sourcing|materials)\b/],
  ["Client Meeting Room", /\b(clients?|customers?|acceptance|handover|demo|presentation|feedback|recette|livraison|uat|requirements|specifications?)\b/],
  ["Executive Management", /\b(approval|approvals|approve|sign off|signoff|sponsor|board|direction|approbation|steering)\b/],
  ["Project Control Center", /\b(planning|plan|coordination|kickoff|schedule|planification|management|pilotage)\b/],
];

export function suggestRoom(name: string, resources: string, explicit = ""): Room {
  const match = rooms.find(r => r.toLowerCase() === explicit.trim().toLowerCase());
  if (match) return match;
  for (const value of [name, resources]) {
    const text = value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/_/g, " ");
    const assignment = assignments.find(([, pattern]) => pattern.test(text));
    if (assignment) return assignment[0];
  }
  return "Open Space";
}

const scenarios: Record<Room, [string, string, string]> = {
  "Project Control Center": ["Planning", "Schedule conflict", "The planned start conflicts with another team's handoff."],
  "Open Space": ["Resources", "Staffing conflict", "A team member is needed on another assignment."],
  "Engineering & Innovation Lab": ["Quality", "Quality check", "The standard verification slot is unavailable."],
  "Client Meeting Room": ["Client", "Customer review", "The customer needs more time to review the requirements."],
  "Finance & Resources": ["Supply chain", "Supplier delay", "The supplier cannot meet the planned delivery date."],
  "Executive Management": ["Governance", "Approval delay", "The sponsor has moved the approval meeting."],
  "Human Resources": ["Resources", "Training conflict", "The trainer is unavailable for the planned session."],
  "Break Room": ["Resources", "Staffing conflict", "The team needs a replacement for this shift."],
};

// Spread decisions across the schedule without interrupting every activity.
export function suggestEvents(rows: TaskRow[], scale: number) {
  const tasks = rows.filter(r => r.id.trim() && r.name.trim());
  const count = Math.min(5, Math.ceil(tasks.length / 4));
  return Array.from({length: count}, (_, i) => {
    const row = tasks[Math.floor((i + 0.5) * tasks.length / count)];
    const taskId = row.id.trim();
    const [category, title, situation] = scenarios[row.room] ?? scenarios["Open Space"];
    const cost = Number(row.cost);
    const fee = Math.max(1, Math.round((Number.isFinite(cost) && cost > 0 ? cost * 0.1 : 1) * scale));
    return eventSchema.parse({
      id: "import-" + (i + 1), taskId, category,
      title: title + " · " + row.name,
      description: situation + " How should the team proceed with " + row.name + "?",
      options: [
        {id:"wait", title:"Wait for the next opening", description:"Postpone the start by two working days.", effects:{taskChanges:[{taskId,waitDays:2}]}},
        {id:"expedite", title:"Pay for priority support", description:"Arrange expedited support to keep the planned start.", effects:{immediateCostCents:fee}},
        {id:"workaround", title:"Try a workaround", description:"Use an interim arrangement without an upfront fee.", effects:{}, risk:{probability:0.35, description:"The workaround fails and the team loses four working days.", effects:{taskChanges:[{taskId,waitDays:4}]}}},
      ],
    });
  });
}
