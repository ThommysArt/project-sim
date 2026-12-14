import { Tokenizer } from "@huggingface/tokenizers";
import { asset, ort, revision, session } from "./models";
import type { ImportDraft } from "@aspen/core";

async function load() {
  const json = async (key: "tokenizer" | "config") =>
    JSON.parse(new TextDecoder().decode(await asset(key)));
  const tokenizer = new Tokenizer(
    await json("tokenizer"),
    await json("config"),
  );
  return { tokenizer, model: await session(await asset("model")) };
}
let pending: ReturnType<typeof load> | undefined;
export function prepare() {
  return (pending ??= load().catch((error) => {
    pending = undefined;
    throw error;
  }));
}

const fields = {
  name: "Project task name",
  duration: "Task duration",
  cost: "Task cost",
  resource: "Assigned resource",
};
const categories = [
  "supplier delay",
  "resource unavailability",
  "requirements change",
  "quality defect",
  "site conditions",
  "other",
];

// Revision 5 boundary graph. Each marker and word points at its first subword.
async function predict(text: string, classify: boolean) {
  const { model, tokenizer } = await prepare();
  const labels = classify ? categories : Object.keys(fields);
  const prompt = classify
    ? "category"
    : "task" +
      Object.entries(fields)
        .map(([field, desc]) => " [DESCRIPTION] " + field + ": " + desc)
        .join("");
  const ids: number[] = [],
    markers: number[] = [],
    positions: number[] = [];
  const add = (token: string) =>
    ids.push(...tokenizer.encode(token, { add_special_tokens: false }).ids);
  ["(", "[P]", prompt, "("].forEach(add);
  for (const label of labels) {
    markers.push(ids.length);
    add(classify ? "[C]" : "[E]");
    add(label);
  }
  [")", ")", "[SEP_TEXT]"].forEach(add);
  const normalized = /[.!?]$/.test(text) ? text : text + ".";
  const words = Array.from(
    normalized.matchAll(/[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*|\S/gu),
  );
  for (const word of words) {
    positions.push(ids.length);
    add(word[0].toLowerCase());
  }
  const ints = (values: number[]) =>
    new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [
      1,
      values.length,
    ]);
  const mask = (size: number) =>
    new ort.Tensor("float32", new Float32Array(size || 1).fill(size ? 1 : 0), [
      1,
      size || 1,
    ]);
  const feeds: Record<string, ort.Tensor> = {
    input_ids: ints(ids),
    attention_mask: ints(ids.map(() => 1)),
    text_word_indices: ints(positions),
    text_word_mask: mask(positions.length),
  };
  for (const name of ["query", "cls", "rel"]) {
    const active = name === (classify ? "cls" : "query");
    feeds[name + "_marker_indices"] = ints(active ? markers : [0]);
    feeds[name + "_marker_mask"] = mask(active ? markers.length : 0);
  }
  const outputs = await model.run(
    feeds,
    classify ? ["cls_logits"] : ["pair_logits", "pair_indices", "pair_valid"],
  );
  return { outputs, words };
}
export async function classifyEvent(text: string) {
  const { outputs } = await predict(text.slice(0, 1800), true);
  const scores = Array.from(outputs.cls_logits.data as Float32Array);
  return categories[scores.indexOf(Math.max(...scores))];
}
export async function activities(text: string, page: number) {
  const rows: ImportDraft["tasks"] = [];
  for (const line of text.split("\n").slice(0, 120)) {
    const chunk = line.trim().slice(0, 1800);
    if (
      !/\b\d+(?:\.\d+)?\s*(?:working\s+)?(?:days?|hours?|weeks?)\b|(?:EUR|USD|GBP|€|\$|£)\s*\d/i.test(
        chunk,
      )
    )
      continue;
    const { outputs, words } = await predict(chunk, false);
    const { pair_logits, pair_indices, pair_valid } = outputs;
    const count = pair_logits.dims[2];
    const raw: Record<string, string> = {},
      evidence: Record<string, unknown> = {};
    Object.keys(fields).forEach((label, q) => {
      let best = 0.7;
      for (let i = q * count; i < (q + 1) * count; i++) {
        const score = 1 / (1 + Math.exp(-Number(pair_logits.data[i])));
        if (!pair_valid.data[i] || score < best) continue;
        const a = Number(pair_indices.data[2 * i]),
          b = Number(pair_indices.data[2 * i + 1]);
        if (a < 0 || b <= a || b > words.length) continue;
        const start = words[a].index!,
          end = words[b - 1].index! + words[b - 1][0].length;
        if (end > chunk.length) continue;
        const value = chunk.slice(start, end);
        if (
          label === "name" &&
          (value.length > 180 || /\b(costs?|days?|hours?)\b/i.test(value))
        )
          continue;
        if (
          label === "duration" &&
          !/^\d+(?:\.\d+)?\s*(?:working\s+)?(?:days?|hours?|weeks?)$/i.test(
            value,
          )
        )
          continue;
        if (
          label === "cost" &&
          !/^(?:(?:[A-Z]{3}|[€$£])\s*)?\d[\d,. ]*(?:\s*[A-Z]{3})?$/.test(value)
        )
          continue;
        const key = label === "resource" ? "resources" : label;
        raw[key] = value;
        evidence[key] = { start, end, score, text: value };
        best = score;
      }
    });
    if (raw.name && (raw.duration || raw.cost))
      rows.push({
        source: { page, line: chunk, evidence, revision },
        raw,
        fields: { ...raw },
      });
  }
  return rows;
}
