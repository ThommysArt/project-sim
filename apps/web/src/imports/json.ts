import { visit } from "jsonc-parser";

export function parseJson(text: string) {
  const stack: Set<string>[] = [];
  visit(text, {
    onObjectBegin() {
      stack.push(new Set());
    },
    onObjectProperty(name) {
      const keys = stack.at(-1)!;
      if (keys.has(name)) throw Error("Duplicate JSON key: " + name);
      keys.add(name);
    },
    onObjectEnd() {
      stack.pop();
    },
  });
  return JSON.parse(text);
}
