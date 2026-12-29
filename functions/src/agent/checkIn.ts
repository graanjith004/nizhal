// One check-in, end to end. Pure orchestration over the ports:
//   danger-word scan -> (no danger) model proposes tools -> validate ->
//   policy decides -> act, with every step written to the action log.

import type { CareStore, CheckInModel, ModelReply } from "./ports.ts";
import type { AgentAction, CarePlan, CheckInRecord, DayRecord, Parent, Status, ToolCall, ToolName } from "./types.ts";
import { findDangerSignals } from "./dangerSignals.ts";
import type { RedFlagMatch } from "./redFlags.ts";
import { decide, localMinutes } from "./policy.ts";
import { validateCheckInRecord, validateToolCall } from "./validate.ts";
import { scriptedReply } from "./scriptedModel.ts";
import { visitPriceInr } from "./pricing.ts";
import { AGENT_LIMITS, sanitizeFreeText } from "./sanitize.ts";

export type CheckInInput = { parentId: string; message: string; now: Date };

export type CheckInResult = {
  status: Status;
  summary: string;
  say: string;
  source: AgentAction["source"];
  actions: AgentAction[];
};

export type Deps = { store: CareStore; model: CheckInModel; modelTimeoutMs?: number };

export class CheckInError extends Error {
  code: "not-found" | "invalid-argument";
  constructor(code: "not-found" | "invalid-argument", message: string) {
    super(message);
    this.code = code;
  }
}

export function localDate(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function localClock(now: Date, timeZone: string): string {
  const m = localMinutes(now, timeZone);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function slotOf(now: Date, timeZone: string): "morning" | "afternoon" | "evening" {
  const h = Math.floor(localMinutes(now, timeZone) / 60);
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

// Idempotency key: parentId:tool:date:slot. A retried call in the same slot
// finds the key taken and does nothing twice.
export function actionKey(parentId: string, tool: ToolName, date: string, slot: string): string {
  return `${parentId}:${tool}:${date}:${slot}`;
}

function twelveHour(clock: string): string {
  const [h, m] = clock.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

const DANGER_WORDS: Record<RedFlagMatch["category"], string> = {
  fall: "a fall",
  chest_pain: "chest pain",
  breathing: "trouble breathing",
  unconscious: "fainting",
  bleeding: "bleeding",
  confused: "confusion",
  help: "needing help",
};

export function summarize(firstName: string, record: CheckInRecord | null, concerns: string[]): string {
  if (!record) return `No check-in from ${firstName} yet today.`;
  const parts: string[] = [];
  if (record.tookMedicine === true) parts.push("took the medicines");
  if (record.tookMedicine === false) parts.push("missed the medicines");
  if (record.ate === true) parts.push("ate");
  if (record.ate === false) parts.push("did not eat");
  if (record.slept === false) parts.push("slept badly");
  if (record.pain !== null && record.pain > 0) parts.push(`mentioned pain (${record.pain}/10)`);
  const body = parts.length ? `${firstName} ${parts.join(", ")}.` : `${firstName} checked in.`;
  const mood = record.mood === "unknown" ? "" : ` Mood: ${record.mood}.`;
  const extra = concerns.length ? ` ${concerns.join(" ")}` : "";
  return `${body}${mood}${extra}`;
}

export function statusFor(record: CheckInRecord | null, urgent: boolean, concern: boolean, pendingApproval: boolean): Status {
  if (urgent) return "red";
  if (concern || pendingApproval) return "amber";
  if (!record) return "amber";
  if (record.tookMedicine === false || record.ate === false || record.mood === "low" || (record.pain ?? 0) >= 6) return "amber";
  return "green";
}

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("model timed out")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function record(
  deps: Deps,
  base: { parent: Parent; plan: CarePlan; now: Date; date: string; key: string; source: AgentAction["source"]; model: string | null },
  call: ToolCall,
): Promise<AgentAction> {
  const { parent, plan, now } = base;
  const decision = decide(call, plan, now);
  const costInr = call.tool === "bookCaregiverVisit" ? visitPriceInr((call.args as ToolCall<"bookCaregiverVisit">["args"]).hours) : null;
  const action: AgentAction = {
    id: base.key,
    parentId: parent.id,
    circleId: parent.circleId,
    at: now.toISOString(),
    source: base.source,
    model: base.model,
    tool: call.tool,
    args: call.args,
    decision: decision.verdict,
    reason: decision.reason,
    outcome: decision.verdict === "allow" ? "done" : decision.verdict === "needs_approval" ? "waiting_for_approval" : "refused",
  };

  const fresh = await deps.store.appendAction(action);
  if (!fresh) return { ...action, outcome: "duplicate" };

  if (decision.verdict === "allow") {
    try {
      await deps.store.perform(call, { parent, actionId: action.id, costInr });
    } catch {
      // The log line stays "done" as proposed; a failed side effect is
      // recorded as its own append-only line so nothing is rewritten.
      const failed: AgentAction = { ...action, id: `${action.id}:failed`, outcome: "failed", reason: "Side effect failed" };
      await deps.store.appendAction(failed);
      return failed;
    }
  } else if (decision.verdict === "needs_approval") {
    await deps.store.saveApproval({
      id: action.id,
      parentId: parent.id,
      circleId: parent.circleId,
      tool: call.tool,
      args: call.args,
      costInr,
      reason: decision.reason,
      status: "pending",
      createdAt: now.toISOString(),
    });
  }
  return action;
}

export async function runCheckIn(deps: Deps, input: CheckInInput): Promise<CheckInResult> {
  const message = sanitizeFreeText(String(input.message ?? ""), AGENT_LIMITS.checkInMessage);
  if (!message) throw new CheckInError("invalid-argument", "Message is empty");

  const parent = await deps.store.getParent(input.parentId);
  const plan = await deps.store.getCarePlan(input.parentId);
  if (!parent || !plan) throw new CheckInError("not-found", "Parent or care plan not found");

  const { now } = input;
  const tz = plan.timezone || parent.timezone || "Asia/Kolkata";
  const date = localDate(now, tz);
  const clock = localClock(now, tz);
  const slot = slotOf(now, tz);
  const existing = await deps.store.getDay(parent.id, date);
  const turns = [...(existing?.turns ?? []), { from: "parent" as const, text: message, at: now.toISOString() }];
  const actions: AgentAction[] = [];

  // 1. Danger words first, in plain code. No model call, no waiting.
  const flags = findDangerSignals(message);
  if (flags.length > 0) {
    const categories = [...new Set(flags.map((f) => f.category))];
    const what = categories.map((c) => DANGER_WORDS[c]).join(" and ");
    const reason = `${parent.firstName} reported ${what} at ${twelveHour(clock)}.`;
    const call: ToolCall<"escalateToFamily"> = { tool: "escalateToFamily", args: { reason, severity: "urgent" } };
    // Keyed to the minute, so a second fall later the same morning still alerts.
    const key = actionKey(parent.id, "escalateToFamily", date, clock.replace(":", ""));
    const action = await record(deps, { parent, plan, now, date, key, source: "red_flag_scan", model: null }, call);
    actions.push(action);
    if (action.outcome !== "duplicate") {
      await deps.store.raiseAlert({
        id: key,
        parentId: parent.id,
        circleId: parent.circleId,
        at: now.toISOString(),
        severity: "urgent",
        reason,
        matched: flags.map((f) => f.phrase),
      });
    }
    const say = "I am telling your family right now. Please stay where you are.";
    const day: DayRecord = {
      parentId: parent.id,
      date,
      status: "red",
      summary: reason,
      record: existing?.record ?? null,
      redFlags: [...(existing?.redFlags ?? []), ...flags.map((f) => f.phrase)],
      turns: [...turns, { from: "nizhal", text: say, at: now.toISOString() }],
      updatedAt: now.toISOString(),
    };
    await deps.store.saveDay(day);
    return { status: "red", summary: reason, say, source: "red_flag_scan", actions };
  }

  // 2. Ask the model (or fall back to the script).
  let reply: ModelReply;
  let source: AgentAction["source"] = "model";
  const modelInput = { firstName: parent.firstName, localTime: clock, message, medicines: plan.medicines.map((m) => m.name) };
  try {
    reply = await withTimeout(deps.model.propose(modelInput), deps.modelTimeoutMs ?? 8000);
    if (!reply.calls.some((c) => c.name === "logCheckIn" && typeof validateCheckInRecord(c.input) !== "string")) {
      throw new Error("model gave no valid check-in record");
    }
  } catch {
    reply = scriptedReply(message);
    source = "scripted_fallback";
  }
  if (reply.model === "scripted") source = "scripted_fallback";

  // 3. Validate, decide, act. One logCheckIn and at most one other tool.
  const valid: ToolCall[] = [];
  for (const c of reply.calls) {
    const v = validateToolCall(c.name, c.input);
    if (!v.ok) continue;
    if (v.call.tool === "logCheckIn" && valid.some((x) => x.tool === "logCheckIn")) continue;
    if (v.call.tool !== "logCheckIn" && valid.some((x) => x.tool !== "logCheckIn")) continue;
    valid.push(v.call);
  }

  let checkIn: CheckInRecord | null = existing?.record ?? null;
  let concern = false;
  let urgent = (existing?.status ?? "green") === "red";
  let pendingApproval = false;
  const concerns: string[] = [];

  for (const call of valid) {
    const key = actionKey(parent.id, call.tool, date, slot);
    const action = await record(deps, { parent, plan, now, date, key, source, model: reply.model }, call);
    actions.push(action);
    if (call.tool === "logCheckIn") checkIn = call.args as CheckInRecord;
    if (call.tool === "escalateToFamily") {
      const args = call.args as ToolCall<"escalateToFamily">["args"];
      if (args.severity === "urgent") urgent = true;
      else concern = true;
    }
    if (action.outcome === "waiting_for_approval") {
      pendingApproval = true;
      if (call.tool === "bookCaregiverVisit") concerns.push("Book a visit?");
      if (call.tool === "updateCarePlan") concerns.push("Change the care plan?");
    }
  }

  const status = statusFor(checkIn, urgent, concern, pendingApproval);
  const summary = urgent && existing?.status === "red" ? existing.summary : summarize(parent.firstName, checkIn, concerns);
  const say = sanitizeFreeText(reply.say || "Thank you. I will check in again later.", AGENT_LIMITS.agentNote);
  await deps.store.saveDay({
    parentId: parent.id,
    date,
    status,
    summary,
    record: checkIn,
    redFlags: existing?.redFlags ?? [],
    turns: [...turns, { from: "nizhal", text: say, at: now.toISOString() }],
    updatedAt: now.toISOString(),
  });
  return { status, summary, say, source, actions };
}
