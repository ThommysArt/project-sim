import type { PlanAction, ProjectCase, RunState } from "@aspen/core";

export interface SavedRun {
  _id: string;
  title: string;
  state: RunState;
  updatedAt: number;
}

export interface Workspace {
  mode: "local" | "hosted";
  connected: boolean;
  activeRunKey: string;
  library?: { document: ProjectCase }[];
  records?: SavedRun[];
  saveCase(args: { document: ProjectCase }): Promise<unknown>;
  start(args: {
    caseId: string;
    startDate: string;
    seed: number;
  }): Promise<string>;
  advance(args: {
    id: string;
    expectedVersion: number;
    targetDay: number;
  }): Promise<RunState>;
  plan(args: {
    id: string;
    expectedVersion: number;
    action: PlanAction;
  }): Promise<RunState>;
  decide(args: {
    id: string;
    expectedVersion: number;
    eventId: string;
    optionId: string;
    approved?: boolean;
  }): Promise<RunState>;
  replay(args: { id: string }): Promise<string>;
}
