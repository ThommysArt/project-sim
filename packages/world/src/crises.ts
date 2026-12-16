import type { Zone } from "./office";

export interface Response {
  label: string;
  result: string;
  morale: number;
  trust: number;
  steps: number;
}
function option(
  label: string,
  result: string,
  morale: number,
  trust: number,
  steps = 1,
): Response {
  return { label, result, morale, trust, steps };
}
export interface Crisis {
  zone: Zone;
  title: string;
  warning: string;
  question: string;
  advice: string;
  seconds: number;
  penalty: string;
  choices: Response[];
}
export const crises: Crisis[] = [
  {
    zone: "it",
    title: "IT server room crash",
    warning: "Server offline!",
    question:
      "The primary rack is smoking. Nobody can connect. How do we get back online?",
    advice: "Failover lets the team get straight back to work.",
    seconds: 90,
    penalty: "−90% productivity",
    choices: [
      option(
        "Reroute to backup",
        "The backup is serving traffic. We didn’t lose a single file.",
        6,
        8,
      ),
      option(
        "Repair the rack",
        "We’re online again. The team had to redo their last changes.",
        -4,
        3,
        2,
      ),
    ],
  },
  {
    zone: "cafe",
    title: "Breakroom coffee crisis",
    warning: "Coffee machine broken",
    question:
      "People are queuing down the hall. The pump is shot. What’s the plan?",
    advice:
      "There’s a spare pump in storage. We can borrow a kettle in the meantime.",
    seconds: 120,
    penalty: "Morale drains",
    choices: [
      option(
        "Repair coffee station",
        "The espresso is flowing again. Hear that cheer?",
        12,
        2,
      ),
      option(
        "Put the kettle on",
        "Tea it is. I’ll cancel the coffee order.",
        -2,
        1,
      ),
    ],
  },
  {
    zone: "board",
    title: "Boardroom deadline crunch",
    warning: "Q3 presentation due",
    question:
      "Three directors still need their copies. Can you hand out the reports before the meeting?",
    advice:
      "Deliver each copy for the best impression. The summary skips the financial appendix.",
    seconds: 45,
    penalty: "Board trust at risk",
    choices: [
      option(
        "Deliver Q3 report",
        "All three directors have the figures. The budget passed.",
        3,
        12,
        3,
      ),
      option(
        "Send a summary",
        "They accepted the summary, but postponed our funding vote.",
        0,
        -6,
      ),
    ],
  },
  {
    zone: "copy",
    title: "Copy room printer jam",
    warning: "Paper overflow!",
    question:
      "The print queue has stopped and the floor is covered in invoices.",
    advice: "Clear the tray first, then reboot. A technician can handle both.",
    seconds: 105,
    penalty: "−20% productivity",
    choices: [
      option(
        "Clear jam & reboot",
        "The rollers are clear. I’ve restarted the queue.",
        4,
        4,
        2,
      ),
      option(
        "Call a technician",
        "They replaced the rollers and cleared the backlog.",
        7,
        5,
      ),
    ],
  },
  {
    zone: "exec",
    title: "Executive schedule realignment",
    warning: "Schedule alignment required",
    question:
      "The timeline slipped three weeks. How do you expect me to explain that to the board?",
    advice:
      "They care about the first delivery. Split the rollout to keep that date.",
    seconds: 105,
    penalty: "Executive trust at risk",
    choices: [
      option(
        "Explain tech debt",
        "They understand the debt. The engineers can finally tackle it.",
        8,
        2,
      ),
      option(
        "Propose phased release",
        "The board agreed to review progress at two milestones.",
        -3,
        10,
      ),
      option(
        "Ask for a two-week buffer",
        "We have breathing room. I’ll take the heat for the delay.",
        10,
        -6,
      ),
    ],
  },
  {
    zone: "dev",
    title: "Key developer resignation",
    warning: "Resignation filed!",
    question:
      "I’ve packed my things. I can’t keep covering every weekend on my own.",
    advice: "Money helps, but a second person on call is what I really need.",
    seconds: 90,
    penalty: "−35% productivity",
    choices: [
      option(
        "Make a counteroffer",
        "I’ll stay for the raise. Let’s review the rota next month.",
        5,
        6,
      ),
      option(
        "Share the on-call rota",
        "I’m unpacking. Having a real weekend makes all the difference.",
        10,
        8,
      ),
      option(
        "Arrange a handover",
        "I’ve left my notes with Jo. Today is my last day.",
        -12,
        -7,
      ),
    ],
  },
  {
    zone: "vp",
    title: "VP’s office · scope creep",
    warning: "Angry management",
    question:
      "Who approved twelve new requests without extending the deadline?",
    advice:
      "Show me the change log. I can take a funded proposal to the board.",
    seconds: 115,
    penalty: "Management trust at risk",
    choices: [
      option(
        "Defend the team",
        "I’ll freeze the backlog. We’ll have to drop the new requests.",
        9,
        -4,
      ),
      option(
        "Negotiate budget",
        "I’ll review your request at the next forecast meeting.",
        -4,
        6,
      ),
    ],
  },
  {
    zone: "client",
    title: "Critical client change",
    warning: "Five new features!",
    question:
      "We need these five features a week before launch. What can you promise?",
    advice:
      "The export is essential. The other four can wait until the next release.",
    seconds: 100,
    penalty: "Client trust at risk",
    choices: [
      option(
        "Negotiate a trade-off",
        "We’ll swap the dashboard for the export. Launch stays on track.",
        4,
        6,
      ),
      option(
        "Request extra budget",
        "Procurement wants a revised estimate before they’ll release funds.",
        -3,
        -4,
      ),
      option(
        "Overtime rush",
        "The client is delighted. The whole team worked through Sunday.",
        -16,
        12,
      ),
    ],
  },
  {
    zone: "it",
    title: "Friday 4:55 PM deployment",
    warning: "Deployment meltdown!",
    question:
      "Error rates are climbing. Do we roll back or stay late to fix production?",
    advice:
      "The last build is stable. A rollback gives us time to investigate.",
    seconds: 65,
    penalty: "−75% productivity",
    choices: [
      option(
        "Emergency rollback",
        "The last build is live. Everyone can go home.",
        10,
        8,
      ),
      option(
        "Stay for a hotfix",
        "The hotfix shipped at midnight. We’re running on fumes.",
        -10,
        5,
      ),
      option(
        "Pray it works",
        "The release failed. We spent the weekend rebuilding it.",
        -14,
        -12,
      ),
    ],
  },
  {
    zone: "meeting",
    title: "Marketing vs engineering",
    warning: "Cross-team scope war",
    question:
      "Marketing promised an AI demo. Engineering says it’s impossible in two weeks.",
    advice: "Give marketing a prototype now and schedule a second phase.",
    seconds: 100,
    penalty: "−30% productivity",
    choices: [
      option(
        "Cut scope by 50%",
        "The demo is smaller. Engineering can breathe again.",
        9,
        -4,
      ),
      option(
        "Promise phase two",
        "Both teams signed the plan. We’ve booked the demo.",
        6,
        8,
      ),
      option(
        "Enforce tech reality",
        "We cancelled the demo. Marketing lost the launch slot.",
        -5,
        -6,
      ),
    ],
  },
  {
    zone: "legal",
    title: "Compliance audit",
    warning: "Sprint halted!",
    question:
      "The audit flagged our sign-up flow. We can’t release until the privacy issue is resolved.",
    advice:
      "Rewrite the policy and remove the unnecessary fields. An appeal takes longer.",
    seconds: 115,
    penalty: "Sprint blocked",
    choices: [
      option(
        "File compliance appeal",
        "The reviewer accepted our evidence after a second hearing.",
        -4,
        4,
        2,
      ),
      option(
        "Rewrite privacy policy",
        "The new consent flow passed review. We can resume.",
        3,
        10,
      ),
      option(
        "Delay launch one month",
        "We have time to fix the flow. Our sponsor is furious.",
        6,
        -12,
      ),
    ],
  },
  {
    zone: "hr",
    title: "Emergency pizza party",
    warning: "Critical team burnout!",
    question:
      "Four teams just finished back-to-back shifts. They need a break.",
    advice: "Send a pizza to each table, or give everyone the day off.",
    seconds: 120,
    penalty: "Morale drains",
    choices: [
      option(
        "Deliver pizza",
        "All four teams are sharing lunch. Nobody is eating at their desk today.",
        50,
        4,
        4,
      ),
      option(
        "Force a rest day",
        "Everyone went home early. We’ll pick this up tomorrow.",
        30,
        -5,
      ),
      option(
        "Give a motivating speech",
        "We appreciate the thanks. We still need a day off.",
        10,
        -3,
      ),
    ],
  },
];
export const support = {
  desk: [
    "Desk upgrade",
    "Set up spare monitors to offset up to 10 points of lost productivity while the team is working.",
  ],
  hire: [
    "Assign manager",
    "Ask Amir to coordinate the floor. Each open and future case gets 30 extra seconds.",
  ],
  coffee: [
    "Coffee station",
    "Open the reserve station to restore 2 morale every ten seconds during shifts.",
  ],
} as const;
export type Item = keyof typeof support;
export type Incident = {
  id: number;
  remaining: number;
  step: number;
  choice?: number;
  expired?: boolean;
};
export interface Office {
  morale: number;
  trust: number;
  shift: number;
  seconds: number;
  upgrades: Item[];
  active: Incident[];
  finished: number[];
  talked: string[];
  history: string[];
  responses: Record<number, { choice: number }>;
}
export function newOffice(): Office {
  return {
    morale: 76,
    trust: 65,
    shift: 0,
    seconds: 0,
    upgrades: [],
    active: [],
    finished: [],
    talked: [],
    history: [],
    responses: {},
  };
}
// Migrate existing shifts without carrying over the retired wallet or its log entries.
export function restoreOffice(saved: Office): Office {
  const {
    morale,
    trust,
    shift,
    seconds,
    upgrades,
    active,
    finished,
    talked,
    history,
    responses,
  } = saved;
  return {
    morale,
    trust,
    shift,
    seconds,
    upgrades,
    active,
    finished,
    talked,
    history: history.filter((line) => !/[$]|gems/.test(line)),
    responses: Object.fromEntries(
      Object.entries(responses).map(([id, { choice }]) => [id, { choice }]),
    ),
  };
}
export type Action =
  | { type: "tick" }
  | { type: "start"; count?: 1 | 2 | 4 }
  | { type: "support"; item: Item }
  | { type: "talk"; name: string }
  | { type: "respond"; id: number; choice: number };
const clamp = (n: number) => Math.min(100, Math.max(0, n));
export function productivity(s: Office) {
  const losses: Record<number, number> = {
    0: 90,
    3: 20,
    5: 35,
    8: 75,
    9: 30,
    10: 100,
  };
  const loss = Math.max(0, ...s.active.map((c) => losses[c.id] ?? 0));
  if (loss === 100) return 0;
  const base = (100 - loss) * Math.min(1, (s.morale + 25) / 85);
  return Math.min(
    100,
    Math.round(base) + (s.upgrades.includes("desk") ? 10 : 0),
  );
}
export function officeReducer(state: Office, a: Action): Office {
  const s = { ...state };
  const log = (msg: string) => {
    s.history = [msg, ...s.history].slice(0, 40);
  };
  switch (a.type) {
    case "start": {
      if (s.active.length) return state;
      const count = a.count ?? 4;
      const first = (s.shift * count) % crises.length;
      s.shift++;
      s.talked = [];
      s.responses = {};
      s.active = [0, 1, 2, 3].slice(0, count).map((n) => ({
        id: first + n,
        remaining:
          crises[first + n].seconds + (s.upgrades.includes("hire") ? 30 : 0),
        step: 0,
      }));
      log("Shift " + s.shift + " started");
      break;
    }
    case "tick": {
      if (!s.active.length) return state;
      s.seconds++;

      s.active = s.active.map((c) => {
        if (c.expired) return c;
        if (c.remaining > 1) return { ...c, remaining: c.remaining - 1 };
        s.morale -= 8;
        s.trust -= 10;
        log(crises[c.id].title + " overdue. −8 morale · −10 trust");
        return { ...c, remaining: 0, expired: true };
      });
      if (s.seconds % 10 === 0) {
        if (s.active.some((c) => c.id === 1 || c.id === 11)) s.morale -= 3;
        if (s.upgrades.includes("coffee")) s.morale += 2;
      }
      break;
    }
    case "talk": {
      if (s.talked.includes(a.name)) return state;
      s.talked = [...s.talked, a.name];
      s.trust += 2;
      log(a.name + " checked in. +2 trust");
      break;
    }
    case "support": {
      const k = a.item;
      if (s.upgrades.includes(k)) return state;
      s.upgrades = [...s.upgrades, k];
      if (k === "hire")
        s.active = s.active.map((c) =>
          c.expired ? c : { ...c, remaining: c.remaining + 30 },
        );
      log(support[k][0] + " · " + support[k][1]);
      break;
    }
    case "respond": {
      const c = s.active.find((c) => c.id === a.id),
        crisis = crises[a.id],
        o = crisis?.choices[a.choice];
      if (!c || !o || (c.choice !== undefined && c.choice !== a.choice))
        return state;
      if (c.step + 1 < o.steps) {
        s.active = s.active.map((v) =>
          v === c ? { ...c, step: c.step + 1, choice: a.choice } : v,
        );
        break;
      }
      s.active = s.active.filter((v) => v !== c);
      s.finished = [...s.finished, a.id];
      s.morale += o.morale;
      s.trust += o.trust;
      s.responses = { ...s.responses, [a.id]: { choice: a.choice } };
      log(crisis.title + " · " + o.label + " · " + o.result);
      break;
    }
  }
  s.morale = clamp(s.morale);
  s.trust = clamp(s.trust);
  return s;
}
