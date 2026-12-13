// The two things the agent core needs from the outside world. Firestore and
// Claude are plugged in by functions/src/agent/firebase/; the demo and the
// tests plug in memoryStore.ts and scriptedModel.ts instead.

import type { AgentAction, Alert, Approval, CarePlan, DayRecord, Parent, ToolCall } from "./types.ts";

export type ModelReply = {
  calls: { name: string; input: unknown }[];
  say: string;
  model: string;
};

export interface CheckInModel {
  // Throw (or return no calls) and the core falls back to the scripted reply.
  propose(input: { firstName: string; localTime: string; message: string; medicines: string[] }): Promise<ModelReply>;
}

export interface CareStore {
  getParent(parentId: string): Promise<Parent | null>;
  getCarePlan(parentId: string): Promise<CarePlan | null>;
  getDay(parentId: string, date: string): Promise<DayRecord | null>;
  saveDay(day: DayRecord): Promise<void>;
  // Must not overwrite: returns false when an action with this id exists.
  appendAction(action: AgentAction): Promise<boolean>;
  saveApproval(approval: Approval): Promise<void>;
  raiseAlert(alert: Alert): Promise<void>;
  // Side effects of allowed tools. Each adapter decides how (push, task, request doc).
  perform(call: ToolCall, ctx: { parent: Parent; actionId: string; costInr: number | null }): Promise<void>;
}
