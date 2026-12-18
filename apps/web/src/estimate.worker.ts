import { estimate, type Assumptions, type RunState } from "@aspen/core";
self.onmessage = ({
  data,
}: {
  data: { run: RunState; policy: Assumptions };
}) => {
  try {
    self.postMessage({ counts: estimate(data.run, data.policy) });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) });
  }
};
