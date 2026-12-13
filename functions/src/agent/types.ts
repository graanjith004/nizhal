// Data shapes for the Nizhal care agent. Everything in functions/src/agent/
// except the firebase/ folder is plain TypeScript with no Firebase or model
// imports, so it runs in unit tests, the local demo, and Cloud Functions alike.

export type ToolName =
  | "logCheckIn"
  | "remindMedicine"
  | "scheduleCallback"
  | "escalateToFamily"
  | "bookCaregiverVisit"
  | "updateCarePlan";

export const ALL_TOOLS: readonly ToolName[] = [
  "logCheckIn",
  "remindMedicine",
  "scheduleCallback",
  "escalateToFamily",
  "bookCaregiverVisit",
  "updateCarePlan",
];

export type Mood = "good" | "okay" | "low" | "unknown";

// One structured record for one check-in. "unknown" / null means the parent
// did not say; summaries must never turn that into a yes.
export type CheckInRecord = {
  tookMedicine: boolean | null;
  ate: boolean | null;
  slept: boolean | null;
  pain: number | null; // 0-10
  mood: Mood;
  note: string; // short, sanitized
};

export type CareType = "Companion Care" | "Medication Support" | "Appointment Support";
export const CARE_TYPES: readonly CareType[] = ["Companion Care", "Medication Support", "Appointment Support"];

export type ToolArgs = {
  logCheckIn: CheckInRecord;
  remindMedicine: { medicine: string; inMinutes: number };
  scheduleCallback: { inMinutes: number; reason: string };
  escalateToFamily: { reason: string; severity: "urgent" | "concern" };
  bookCaregiverVisit: { careType: CareType; hours: number; reason: string };
  updateCarePlan: { change: string };
};

export type ToolCall<T extends ToolName = ToolName> = { tool: T; args: ToolArgs[T] };

export type CarePlan = {
  parentId: string;
  allowedTools: ToolName[];
  // A booking at or under this price runs straight away; above it waits for
  // one tap from a circle admin. 0 means every booking waits.
  spendingLimitInr: number;
  quietHours: { start: string; end: string }; // "21:00" - "07:00", parent's local time
  timezone: string; // IANA, e.g. "Asia/Kolkata"
  medicines: { name: string; time: string }[];
};

export type Parent = {
  id: string;
  circleId: string;
  firstName: string; // the only identity detail the model ever sees
  language: "ta" | "en";
  timezone: string;
};

export type Status = "green" | "amber" | "red";

export type PolicyDecision =
  | { verdict: "allow"; reason: string }
  | { verdict: "needs_approval"; reason: string }
  | { verdict: "deny"; reason: string };

export type ActionOutcome = "done" | "waiting_for_approval" | "refused" | "duplicate" | "failed";

// One line of the append-only action log.
export type AgentAction = {
  id: string; // idempotency key: parentId:tool:date:slot
  parentId: string;
  circleId: string;
  at: string; // ISO time
  source: "red_flag_scan" | "model" | "scripted_fallback";
  model: string | null;
  tool: ToolName;
  args: unknown;
  decision: PolicyDecision["verdict"];
  reason: string;
  outcome: ActionOutcome;
};

export type Turn = { from: "parent" | "nizhal"; text: string; at: string };

// One small document per parent per day: parents/{parentId}/days/{yyyy-mm-dd}.
export type DayRecord = {
  parentId: string;
  date: string;
  status: Status;
  summary: string; // the one sentence on the child's card
  record: CheckInRecord | null;
  redFlags: string[];
  turns: Turn[];
  updatedAt: string;
};

export type Approval = {
  id: string; // same as the action id
  parentId: string;
  circleId: string;
  tool: ToolName;
  args: unknown;
  costInr: number | null;
  reason: string;
  status: "pending" | "approved" | "declined";
  createdAt: string;
};

export type Alert = {
  id: string;
  parentId: string;
  circleId: string;
  at: string;
  severity: "urgent" | "concern";
  reason: string;
  matched: string[];
};
