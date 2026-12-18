import { useSyncExternalStore } from "react";
import { charterText, historyInterval, currencies } from "@aspen/core";
import type { ProjectCase, RunLog, RunState } from "@aspen/core";
import cases from "./cases.fr.json";
import ui from "./ui.fr.json";
import messages from "./messages.fr.json";
import office from "./office.fr.json";
import regionData from "./regions.json";
// CLDR territory defaults, with a single suggestion for multi-currency regions.
export const regions: Record<string, string> = Object.assign(
  Object.create(null),
  regionData,
);
const read = (key: string) => {
  try {
    return localStorage.getItem("aspen." + key);
  } catch {
    return null;
  }
};
export function preferredCurrency() {
  const saved = read("currency");
  return saved && currencies.includes(saved)
    ? saved
    : regions[read("region") || ""] || "EUR";
}
let language =
  read("language") === "fr" ||
  (!read("language") &&
    typeof navigator !== "undefined" &&
    navigator.language.startsWith("fr"))
    ? "fr"
    : "en";
function sync() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  if (read("language") || language === "fr")
    document.documentElement.dataset.locale =
      language === "fr" ? "fr-FR" : "en-GB";
}
sync();
const listeners = new Set<() => void>();
export const useLanguage = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => language,
  );
export function setLanguage(value: string) {
  language = value;
  localStorage.setItem("aspen.language", value);
  sync();
  listeners.forEach((cb) => cb());
}
const authored = new Set<string>();
export function protectContent(projects: ProjectCase[]) {
  authored.clear();
  for (const p of projects)
    if (p.origin !== "teaching") {
      for (const s of [
        p.title,
        p.description,
        p.sector,
        ...p.assumptions,
        ...p.tasks.flatMap((t) => [t.name, t.description]),
        ...p.resources.map((r) => r.name),
        ...p.events.flatMap((e) => [
          e.title,
          e.description,
          e.criterion,
          ...e.options.flatMap((o) => [
            o.title,
            o.description,
            o.risk?.description,
            o.effects.note,
            o.effects.acceptanceChange?.description,
          ]),
        ]),
      ])
        if (s) authored.add(s);
    }
}
export const french: Record<string, string> = {
  ...cases,
  ...ui,
  ...messages,
  ...office,
};
const normal = (s: string) => s.replace(/\s+/g, " ").trim();
const glossary = new Map(
  Object.entries(french).map(([k, v]) => [normal(k), v]),
);
export function narrative(run: RunState, text: string, lang = language) {
  if (lang !== "fr" || run.original.origin !== "teaching") return text;
  return glossary.get(normal(text)) ?? text;
}
export function scheduleText(
  id: "deadline.margin" | "finish.change" | "duration",
  days: number,
  lang = language,
): string {
  const n = Math.abs(days);
  if (lang === "fr") {
    const span = n + (n === 1 ? " jour ouvré" : " jours ouvrés");
    if (id === "duration") return (days < 0 ? "−" : "") + span;
    if (id === "deadline.margin")
      return !days
        ? "À l’échéance"
        : span + (days > 0 ? " d’avance" : " de retard");
    return !days
      ? "Aucun changement"
      : span + (days > 0 ? " plus tard" : " plus tôt");
  }
  if (id === "duration")
    return days + (n === 1 ? " working day" : " working days");
  if (id === "deadline.margin")
    return !days
      ? "On deadline"
      : scheduleText("duration", n, lang) + (days > 0 ? " early" : " overdue");
  return !days
    ? "No change"
    : n + (n === 1 ? " day" : " days") + (days > 0 ? " later" : " earlier");
}
const fragments = [...glossary.keys()]
  .filter((k) => k.length > 2)
  .sort((a, b) => b.length - a.length);
const phrases = new RegExp(
  "(?<![\\p{L}])(?:" +
    fragments.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") +
    ")(?![\\p{L}])",
  "gu",
);
export function translate(text: string) {
  if (language !== "fr" || !text || authored.has(text)) return text;
  const key = normal(text);
  if (!key) return text;
  const value = glossary.get(key);
  if (value) return text.replace(/\S[\s\S]*\S|\S/, () => value);
  if (!/[a-zA-Z]{3}/.test(text)) return text;
  return text.replace(phrases, (k) =>
    authored.has(k) ? k : (glossary.get(k) ?? k),
  );
}
export function localizedCharter(run: RunState, lang = language) {
  return charterText(run.original, {
    start: run.startDate,
    fr: lang === "fr",
    local: (text) => narrative(run, text, lang),
  });
}
export function historyMessage(run: RunState, l: RunLog, lang = language) {
  if (lang !== "fr") return l.message;
  const local = (text: string) => narrative(run, text, lang);
  const task = run.project.tasks.find((t) => t.id === l.taskId);
  if (task && (l.type === "start" || l.type === "complete"))
    return (
      (l.type === "start" ? "Début de l’activité « " : "Fin de l’activité « ") +
      local(task.name) +
      " »."
    );
  const event = run.project.events.find((e) => e.id === l.eventId);
  const option = event?.options.find(
    (o) => o.id === (l.optionId ?? run.decisions[event.id]),
  );
  if (event && l.type === "event") return local(event.title);
  if (option && l.type === "decision") return local(option.title);
  if (option?.risk && l.type === "risk") return local(option.risk.description);
  if (l.approvedBy && option?.effects.acceptanceChange)
    return (
      "Dérogation approuvée par " +
      local(l.approvedBy) +
      " : " +
      local(option.effects.acceptanceChange.description)
    );
  switch (l.messageId) {
    case "plan.reserve":
      return "Remplacement qualifié réservé avant la perturbation. Le calendrier initial est maintenu.";
    case "plan.defer":
      return "Report d’un jour ouvré : " + local(task?.name ?? "");
    case "plan.priority":
      return (
        "Priorité sur les ressources disponibles dès que possible : " +
        local(task?.name ?? "")
      );
    case "effect.note":
      return local(l.message);
    case "availability.return":
      return (
        "Retour de " +
        local(String(l.parameters?.resource)) +
        " au jour " +
        l.parameters?.start +
        "."
      );
    case "availability.set": {
      const a = historyInterval(run, l);
      if (a)
        return (
          local(a.resource) +
          " · " +
          french[a.reason] +
          " à partir du jour " +
          a.start +
          (a.returnDay
            ? ", retour au jour " + a.returnDay
            : ", retour inconnu") +
          (a.cover ? ", remplacement qualifié approuvé." : ".")
        );
    }
  }
  return translate(l.message);
}
// Translate presentation strings only. Keep keys, input values, callbacks,
// resource IDs and simulation data in their original representation.
export function localProps(
  type: unknown,
  props: Record<string, unknown>,
  fragment: unknown,
) {
  if (
    language !== "fr" ||
    !props ||
    (typeof type !== "string" && type !== fragment) ||
    props.translate === "no"
  )
    return props;
  const next = { ...props };
  for (const attr of [
    "aria-label",
    "aria-description",
    "title",
    "placeholder",
    "alt",
  ])
    if (typeof props[attr] === "string") next[attr] = translate(props[attr]);
  const child = props.children;
  if (
    type === "option" &&
    props.value === undefined &&
    typeof child === "string"
  )
    next.value = child;
  const render = (v: unknown) => (typeof v === "string" ? translate(v) : v);
  if (
    type !== "textarea" &&
    type !== "code" &&
    type !== "pre" &&
    child !== undefined
  )
    next.children = Array.isArray(child) ? child.map(render) : render(child);
  return next;
}
