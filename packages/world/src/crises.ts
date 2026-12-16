import type { Zone } from "./office";

export interface Response {
  label: string;
  result: string;
  cash: number;
  morale: number;
  trust: number;
  steps: number;
}
function option(
  label: string,
  result: string,
  cash: number,
  morale: number,
  trust: number,
  steps = 1,
): Response {
  return { label, result, cash, morale, trust, steps };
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
    advice: "Failover costs more, but the team can get straight back to work.",
    seconds: 90,
    penalty: "−90% productivity",
    choices: [
      option(
        "Reroute to backup",
        "The backup is serving traffic. We didn’t lose a single file.",
        -800,
        6,
        8,
      ),
      option(
        "Repair the rack",
        "We’re online again. The team had to redo their last changes.",
        0,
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
    advice: "A replacement will last. We can borrow a kettle if funds are low.",
    seconds: 120,
    penalty: "Morale drains",
    choices: [
      option(
        "Repair coffee station",
        "The espresso is flowing again. Hear that cheer?",
        -250,
        12,
        2,
      ),
      option(
        "Put the kettle on",
        "Tea it is. I’ll cancel the coffee order.",
        0,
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
        750,
        3,
        12,
        3,
      ),
      option(
        "Send a summary",
        "They accepted the summary, but postponed our funding vote.",
        0,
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
        0,
        4,
        4,
        2,
      ),
      option(
        "Call a technician",
        "They replaced the rollers and cleared the backlog.",
        -350,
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
        -400,
        8,
        2,
      ),
      option(
        "Propose phased release",
        "The board approved two milestones and released funding.",
        650,
        -3,
        10,
      ),
      option(
        "Ask for a two-week buffer",
        "We have breathing room. I’ll take the heat for the delay.",
        0,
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
        -1500,
        5,
        6,
      ),
      option(
        "Share the on-call rota",
        "I’m unpacking. Having a real weekend makes all the difference.",
        -450,
        10,
        8,
      ),
      option(
        "Arrange a handover",
        "I’ve left my notes with Jo. Today is my last day.",
        0,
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
        0,
        9,
        -4,
      ),
      option(
        "Negotiate budget",
        "Extra funding approved. You owe me a weekly forecast.",
        1000,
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
        0,
        4,
        6,
      ),
      option(
        "Request extra budget",
        "Procurement released more money. Our expectations just went up.",
        1200,
        -3,
        -4,
      ),
      option(
        "Overtime rush",
        "The client is delighted. The whole team worked through Sunday.",
        -650,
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
    advice: "The last build is stable. A rollback costs the release bonus.",
    seconds: 65,
    penalty: "−75% productivity",
    choices: [
      option(
        "Emergency rollback",
        "The last build is live. Everyone can go home.",
        -750,
        10,
        8,
      ),
      option(
        "Buy midnight coffee",
        "The hotfix shipped at midnight. We’re running on fumes.",
        -180,
        -10,
        5,
      ),
      option(
        "Pray it works",
        "The release failed. We spent the weekend rebuilding it.",
        0,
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
        0,
        9,
        -4,
      ),
      option(
        "Promise phase two",
        "Both teams signed the plan. We’ve booked the demo.",
        -600,
        6,
        8,
      ),
      option(
        "Enforce tech reality",
        "We cancelled the demo. Marketing lost the launch slot.",
        350,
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
    penalty: "Office income frozen",
    choices: [
      option(
        "File compliance appeal",
        "The reviewer accepted our evidence after a second hearing.",
        -300,
        -4,
        4,
        2,
      ),
      option(
        "Rewrite privacy policy",
        "The new consent flow passed review. We can resume.",
        -1000,
        3,
        10,
      ),
      option(
        "Delay launch one month",
        "We have time to fix the flow. Our sponsor is furious.",
        0,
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
        -480,
        50,
        4,
        4,
      ),
      option(
        "Force a rest day",
        "Everyone went home early. We’ll pick this up tomorrow.",
        -250,
        30,
        -5,
      ),
      option(
        "Give a motivating speech",
        "We appreciate the thanks. We still need a day off.",
        0,
        10,
        -3,
      ),
    ],
  },
];
export const shop = {
  desk: ["Desk upgrade", 1200, "Earn $25 more per payday."],
  hire: [
    "Hire manager",
    2400,
    "Add a floor manager and 30 seconds to every deadline.",
  ],
  boost: ["Speed boost", 80, "Double office income for 60 office seconds."],
  coffee: ["Coffee station", 900, "Restore 2 morale every payday."],
  pizza: ["Order pizza", 350, "Restore 15 morale now."],
  budget: ["Emergency budget", 50, "Exchange 50 gems for $2,000."],
} as const;
export type Item = keyof typeof shop;
export type Incident = {
  id: number;
  remaining: number;
  step: number;
  choice?: number;
  expired?: boolean;
};
export interface Office {
  cash: number;
  gems: number;
  morale: number;
  trust: number;
  shift: number;
  seconds: number;
  upgrades: Item[];
  boost: number;
  active: Incident[];
  finished: number[];
  talked: string[];
  history: string[];
  responses: Record<number, { choice: number; reward: number }>;
  milestones: number;
  earnings: number[];
}
export function newOffice(): Office {
  return {
    cash: 14580,
    gems: 320,
    morale: 76,
    trust: 65,
    shift: 0,
    seconds: 0,
    upgrades: [],
    boost: 0,
    active: [],
    finished: [],
    talked: [],
    history: [],
    responses: {},
    milestones: 0,
    earnings: [],
  };
}
export type Action =
  | { type: "tick" | "start" }
  | { type: "shop"; item: Item }
  | { type: "talk"; name: string }
  | { type: "respond"; id: number; choice: number }
  | { type: "project"; done: number };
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
  return Math.round((100 - loss) * Math.min(1, (s.morale + 25) / 85));
}
export function price(item: Item) {
  return item === "boost" || item === "budget" ? "gems" : "cash";
}
export function officeReducer(state: Office, a: Action): Office {
  const s = { ...state };
  const log = (msg: string) => {
    s.history = [msg, ...s.history].slice(0, 40);
  };
  switch (a.type) {
    case "project": {
      if (a.done <= s.milestones) return state;
      const bonus = (a.done - s.milestones) * 100;
      s.milestones = a.done;
      s.cash += bonus;
      log("Project milestone bonus +$" + bonus);
      break;
    }
    case "start": {
      if (s.active.length) return state;
      const first = (s.shift % 3) * 4;
      s.shift++;
      s.talked = [];
      s.responses = {};
      s.active = [0, 1, 2, 3].map((n) => ({
        id: first + n,
        remaining:
          crises[first + n].seconds + (s.upgrades.includes("hire") ? 30 : 0),
        step: 0,
      }));
      log("Shift " + s.shift + " started");
      break;
    }
    case "tick": {
      s.seconds++;

      s.active = s.active.map((c) => {
        if (c.expired) return c;
        if (c.remaining > 1) return { ...c, remaining: c.remaining - 1 };
        const loss = s.trust >= 80 ? 100 : 500;
        s.cash = Math.max(0, s.cash - loss);
        s.morale -= 8;
        s.trust -= 10;
        log(
          crises[c.id].title +
            " overdue. −$" +
            loss +
            " · −8 morale · −10 trust",
        );
        return { ...c, remaining: 0, expired: true };
      });
      if (s.seconds % 10 === 0) {
        if (s.active.some((c) => c.id === 1 || c.id === 11)) s.morale -= 3;
        if (s.upgrades.includes("coffee")) s.morale += 2;
        const pay =
          Math.round(
            ((s.upgrades.includes("desk") ? 75 : 50) * productivity(s)) / 100,
          ) * (s.boost ? 2 : 1);
        s.cash += pay;
        s.earnings = [pay, ...s.earnings].slice(0, 3);
      }
      if (s.boost) s.boost--;
      break;
    }
    case "talk": {
      if (s.talked.includes(a.name)) return state;
      s.talked = [...s.talked, a.name];
      s.trust += 2;
      s.gems += 5;
      log(a.name + " checked in. +2 trust · +5 gems");
      break;
    }
    case "shop": {
      const k = a.item,
        unit = price(k),
        cost = shop[k][1];
      if (
        s[unit] < cost ||
        s.upgrades.includes(k) ||
        (k === "boost" && s.boost)
      )
        return state;
      s[unit] -= cost;
      if (k === "pizza") s.morale += 15;
      else if (k === "budget") s.cash += 2000;
      else if (k === "boost") s.boost = 60;
      else s.upgrades = [...s.upgrades, k];
      if (k === "hire")
        s.active = s.active.map((c) =>
          c.expired ? c : { ...c, remaining: c.remaining + 30 },
        );
      log(shop[k][0] + " · " + shop[k][2]);
      break;
    }
    case "respond": {
      const c = s.active.find((c) => c.id === a.id),
        crisis = crises[a.id],
        o = crisis?.choices[a.choice];
      if (
        !c ||
        !o ||
        (c.choice !== undefined && c.choice !== a.choice) ||
        (c.step === 0 && s.cash + o.cash < 0)
      )
        return state;
      // Collect the cost once on commitment. A late fee during a delivery
      // must never strand a half-completed response.
      if (c.step === 0 && o.cash < 0) s.cash += o.cash;
      if (c.step + 1 < o.steps) {
        s.active = s.active.map((v) =>
          v === c ? { ...c, step: c.step + 1, choice: a.choice } : v,
        );
        break;
      }
      s.active = s.active.filter((v) => v !== c);
      s.finished = [...s.finished, a.id];
      if (o.cash > 0) s.cash += o.cash;
      s.morale += o.morale;
      s.trust += o.trust;
      const reward = c.expired ? 5 : 25;
      s.gems += reward;
      s.responses = { ...s.responses, [a.id]: { choice: a.choice, reward } };
      log(
        crisis.title +
          " · " +
          o.label +
          " · " +
          o.result +
          " +" +
          reward +
          " gems",
      );
      break;
    }
  }
  s.morale = clamp(s.morale);
  s.trust = clamp(s.trust);
  return s;
}
