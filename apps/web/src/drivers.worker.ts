import { finishDrivers, type RunState } from "@aspen/core";
self.onmessage = ({ data }: MessageEvent<RunState>) =>
  self.postMessage(finishDrivers(data));
