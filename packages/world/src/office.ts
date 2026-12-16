import { roomName } from "../../core/src/model";
import { sensorCustomer } from "../../core/src/cases";

// Floor coordinates are shared by the renderer, room picker and walking grid.
export const zones = {
  cafe: ["Break Room", 0, 0, 12, "Break Room"],
  exec: ["Executive Management", 12, 0, 10, "Executive Office"],
  board: ["Executive Management", 22, 0, 7, "Boardroom"],
  vp: ["Executive Management", 29, 0, 7, "VP’s Office"],
  it: ["Engineering & Innovation Lab", 0, 6.5, 6, "Server Room"],
  dev: ["Open Space", 6, 6.5, 7, "Development"],
  lobby: ["Project Control Center", 13, 6.5, 9, "Project Control"],
  meeting: ["Project Control Center", 22, 6.5, 6, "War Room"],
  hr: ["Human Resources", 28, 6.5, 8, "Design & HR"],
  legal: ["Finance & Resources", 0, 13, 7, "Finance & Legal"],
  marketing: ["Open Space", 7, 13, 6, "Marketing"],
  reception: ["Project Control Center", 13, 13, 9, "Reception"],
  copy: ["Human Resources", 22, 13, 6, "Copy Room"],
  client: ["Client Meeting Room", 28, 13, 8, "Sales"],
} as const;
export type Zone = keyof typeof zones;
export const zoneIds = Object.keys(zones) as Zone[];
// Some departments have several rooms. Route work and alerts to the same lead.
export function stationZone(room: string) {
  return zoneIds.find((id) => zones[id][0] === roomName(room));
}
export function zoneAt(x: number, z: number) {
  return (
    zoneIds.find((id) => {
      const [, left, top, w] = zones[id];
      return x >= left && x < left + w && z >= top && z < top + 6.5;
    }) ?? "lobby"
  );
}
export interface Person {
  zone: Zone;
  name: string;
  role: string;
  line: string;
  x: number;
  z: number;
  angle: number;
  shirt: number;
  hair: number;
  seated: boolean;
}
// Desk workers step out into the aisle for a conversation. Keep chairs
// aligned with their workstations and leave space for the manager on the right.
export function conversationSpot(person: Person) {
  const [, left, top, width] = zones[person.zone];
  const atDesk = person.seated && person.angle === Math.PI;
  const atTable = person.seated && !atDesk;
  const x = atTable
    ? person.x
    : Math.min(
        person.x,
        left +
          width -
          (person.zone === "hr" || person.zone === "reception" ? 4.1 : 2.85),
      );
  const z = atDesk ? top + 4.65 : person.z;
  return {
    x,
    z,
    atDesk,
    managerX: atTable ? Math.min(left + width - 1, person.x + 2.54) : x + 1.76,
    managerZ: atTable
      ? top + 5.1
      : Math.min(top + 5.65, z + (atDesk ? 0.53 : 1.29)),
  };
}
function staff(
  zone: Zone,
  name: string,
  role: string,
  line: string,
  x: number,
  z: number,
  angle: number,
  shirt: number,
  hair: number,
  seated = false,
): Person {
  return {
    zone,
    name,
    role,
    line,
    x,
    z: z + zones[zone][2],
    angle,
    shirt,
    hair,
    seated,
  };
}
export const team = [
  staff(
    "cafe",
    "Omar",
    "Facilities",
    "The morning queue gets longer every day. A second coffee station would help.",
    5,
    2.4,
    0.45,
    2,
    1,
  ),
  staff(
    "cafe",
    "Ana",
    "Designer",
    "We’ve had lunch at our desks all week. Can we take a real break?",
    6.5,
    2.6,
    -0.6,
    4,
    4,
  ),
  staff(
    "cafe",
    "Theo",
    "Analyst",
    "I’m checking the figures before the board meeting.",
    9.2,
    3.05,
    Math.PI,
    0,
    0,
    true,
  ),
  staff(
    "exec",
    "Ruth",
    "CEO",
    "I need a date we can defend. Bring the trade-offs to me early.",
    17,
    1.55,
    0,
    1,
    2,
    true,
  ),
  staff(
    "exec",
    "Ben",
    "CFO",
    "Every extra week burns cash. Tell me what we can ship first.",
    14.9,
    3.1,
    1.45,
    0,
    3,
    true,
  ),
  staff(
    "exec",
    "Uma",
    "COO",
    "The milestones are only useful if the teams agree on them.",
    19.1,
    3.1,
    -1.45,
    2,
    4,
    true,
  ),
  staff(
    "board",
    "Jules",
    "Board secretary",
    "We need a brief for each director before the meeting starts.",
    25.5,
    1.55,
    0,
    1,
    2,
    true,
  ),
  staff(
    "board",
    "Clara",
    "Director",
    "I’m waiting for the Q3 report. Did the printer behave today?",
    23.6,
    3,
    1.5,
    5,
    4,
    true,
  ),
  staff(
    "vp",
    "Vera",
    "VP of delivery",
    "I can sponsor a change if you show me what it replaces.",
    32.5,
    1.9,
    0,
    1,
    5,
    true,
  ),
  staff(
    "vp",
    "Pete",
    "Assistant",
    "We’re tracking every request since the last review.",
    34,
    5,
    -0.9,
    3,
    3,
  ),
  staff(
    "it",
    "Nico",
    "Site engineer",
    "One of the racks is running hot. I’ve prepared a failover.",
    4.35,
    3.2,
    -0.55,
    2,
    0,
  ),
  staff(
    "it",
    "Ivy",
    "Release lead",
    "We should be able to undo every single release.",
    2.2,
    2.25,
    Math.PI,
    5,
    4,
    true,
  ),
  staff(
    "dev",
    "Kai",
    "Lead developer",
    "I’m the only one on call again. Can someone share the rota?",
    9.8,
    4.35,
    -0.3,
    1,
    0,
  ),
  staff(
    "dev",
    "Jo",
    "Developer",
    "We’re keeping the build green. Please lock the feature list.",
    7.45,
    2.55,
    Math.PI,
    3,
    1,
    true,
  ),
  staff(
    "dev",
    "Liv",
    "Tester",
    "Tell me what changed and I’ll check the edge cases.",
    10.15,
    2.55,
    Math.PI,
    2,
    5,
    true,
  ),
  staff(
    "meeting",
    "Alex",
    "Product lead",
    "We need engineering and marketing to agree on a single demo.",
    25.1,
    1.55,
    0,
    5,
    1,
    true,
  ),
  staff(
    "meeting",
    "Leon",
    "Architect",
    "The demo needs a smaller scope before we can commit.",
    23.3,
    3.1,
    1.45,
    2,
    0,
    true,
  ),
  staff(
    "meeting",
    "Sally",
    "Strategist",
    "I need something I can show at the launch.",
    26.9,
    3.1,
    -1.45,
    4,
    3,
    true,
  ),
  staff(
    "hr",
    "Mina",
    "People lead",
    "The team is exhausted. Check morale before asking for overtime.",
    30.3,
    4.4,
    0.4,
    4,
    5,
  ),
  staff(
    "hr",
    "Lou",
    "Recruiter",
    "A manager could keep the team covered during a crisis.",
    30,
    2.6,
    Math.PI,
    3,
    3,
    true,
  ),
  staff(
    "hr",
    "Devi",
    "Designer",
    "I’ve got a prototype to show the client.",
    32.7,
    2.6,
    Math.PI,
    0,
    4,
    true,
  ),
  staff(
    "legal",
    "Frank",
    "Compliance lead",
    "We need a lawful basis for every data field we keep.",
    4,
    2,
    0,
    1,
    2,
    true,
  ),
  staff(
    "legal",
    "Ada",
    "Auditor",
    "A good paper trail can save us a whole sprint.",
    5.6,
    4.5,
    -0.6,
    3,
    4,
  ),
  staff(
    "marketing",
    "Sol",
    "Marketing lead",
    "The launch needs a clear promise. What can we actually deliver?",
    10,
    3.8,
    0.35,
    4,
    1,
  ),
  staff(
    "marketing",
    "Pat",
    "Writer",
    "I’m drafting the release notes while the build runs.",
    8.65,
    2.5,
    Math.PI,
    2,
    3,
    true,
  ),
  staff(
    "reception",
    "Mae",
    "Reception",
    "Tap a colleague to talk. The department directory lets you visit any team.",
    16.1,
    1.4,
    0,
    2,
    5,
    true,
  ),
  staff(
    "copy",
    "Bo",
    "Office coordinator",
    "This copier jams every time we print a board pack.",
    25.9,
    3.6,
    -0.55,
    3,
    0,
  ),
  staff(
    "client",
    sensorCustomer,
    "Customer representative",
    "The launch is a week away. I’ve got a few last requests.",
    31.9,
    1.8,
    0,
    0,
    1,
    true,
  ),
  staff(
    "client",
    "Sam",
    "Account lead",
    "We can trade features, but we can’t miss the launch.",
    30,
    4.5,
    0.65,
    2,
    4,
  ),
  staff(
    "lobby",
    "Eli",
    "Coordinator",
    "The project calendar moves work forward. Check the stations for blockers.",
    20.4,
    2.7,
    -0.4,
    3,
    0,
  ),
];

export const lead = (zone: Zone) => team.find((n) => n.zone === zone)!;

export const manager: Person = {
  ...lead("lobby"),
  name: "Amir",
  role: "Floor manager",
  line: "I’ve negotiated an extra thirty seconds for every emergency.",
  x: 19.79,
  z: 16.8,
  zone: "reception",
};
