// Checks a tool call the model proposed before anything runs. The model's
// output is treated as untrusted input: wrong tool name, missing field,
// wrong type or out-of-range number -> rejected, and the check-in falls back
// to the scripted reply. Hand-written so the functions bundle needs no extra
// dependency; the shapes match the JSON schemas in prompt.ts.

import { ALL_TOOLS, CARE_TYPES } from "./types.ts";
import type { CareType, CheckInRecord, Mood, ToolCall, ToolName } from "./types.ts";
import { AGENT_LIMITS, sanitizeFreeText } from "./sanitize.ts";

export type Validated = { ok: true; call: ToolCall } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function onlyKeys(o: Obj, allowed: string[]): string | null {
  const extra = Object.keys(o).filter((k) => !allowed.includes(k));
  return extra.length ? `unexpected field ${extra[0]}` : null;
}
const text = (v: unknown, max: number) => (typeof v === "string" ? sanitizeFreeText(v, max) : null);
const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;
const triBool = (v: unknown) => (v === true || v === false || v === null ? v : undefined);

const MOODS: Mood[] = ["good", "okay", "low", "unknown"];

export function validateCheckInRecord(v: unknown): CheckInRecord | string {
  if (!isObj(v)) return "record must be an object";
  const bad = onlyKeys(v, ["tookMedicine", "ate", "slept", "pain", "mood", "note"]);
  if (bad) return bad;
  const tookMedicine = triBool(v.tookMedicine);
  const ate = triBool(v.ate);
  const slept = triBool(v.slept);
  if (tookMedicine === undefined || ate === undefined || slept === undefined) return "tookMedicine, ate and slept must be true, false or null";
  const pain = v.pain === null ? null : int(v.pain, 0, 10);
  if (pain === null && v.pain !== null) return "pain must be 0-10 or null";
  if (typeof v.mood !== "string" || !MOODS.includes(v.mood as Mood)) return "mood must be good, okay, low or unknown";
  const note = text(v.note, AGENT_LIMITS.agentNote);
  if (note === null) return "note must be text";
  return { tookMedicine, ate, slept, pain, mood: v.mood as Mood, note };
}

export function validateToolCall(name: unknown, input: unknown): Validated {
  if (typeof name !== "string" || !(ALL_TOOLS as readonly string[]).includes(name)) {
    return { ok: false, error: `unknown tool ${String(name)}` };
  }
  const tool = name as ToolName;
  if (!isObj(input)) return { ok: false, error: "tool input must be an object" };

  switch (tool) {
    case "logCheckIn": {
      const r = validateCheckInRecord(input);
      return typeof r === "string" ? { ok: false, error: r } : { ok: true, call: { tool, args: r } };
    }
    case "remindMedicine": {
      const bad = onlyKeys(input, ["medicine", "inMinutes"]);
      const medicine = text(input.medicine, AGENT_LIMITS.name);
      const inMinutes = int(input.inMinutes, 1, 720);
      if (bad || !medicine || inMinutes === null) return { ok: false, error: bad ?? "medicine and inMinutes (1-720) are required" };
      return { ok: true, call: { tool, args: { medicine, inMinutes } } };
    }
    case "scheduleCallback": {
      const bad = onlyKeys(input, ["inMinutes", "reason"]);
      const inMinutes = int(input.inMinutes, 5, 720);
      const reason = text(input.reason, AGENT_LIMITS.agentNote);
      if (bad || inMinutes === null || !reason) return { ok: false, error: bad ?? "inMinutes (5-720) and reason are required" };
      return { ok: true, call: { tool, args: { inMinutes, reason } } };
    }
    case "escalateToFamily": {
      const bad = onlyKeys(input, ["reason", "severity"]);
      const reason = text(input.reason, AGENT_LIMITS.agentNote);
      const severity = input.severity === "urgent" || input.severity === "concern" ? input.severity : null;
      if (bad || !reason || !severity) return { ok: false, error: bad ?? "reason and severity (urgent|concern) are required" };
      return { ok: true, call: { tool, args: { reason, severity } } };
    }
    case "bookCaregiverVisit": {
      const bad = onlyKeys(input, ["careType", "hours", "reason"]);
      const careType = (CARE_TYPES as readonly string[]).includes(String(input.careType)) ? (input.careType as CareType) : null;
      const hours = int(input.hours, 1, 12);
      const reason = text(input.reason, AGENT_LIMITS.agentNote);
      if (bad || !careType || hours === null || !reason) return { ok: false, error: bad ?? "careType, hours (1-12) and reason are required" };
      return { ok: true, call: { tool, args: { careType, hours, reason } } };
    }
    case "updateCarePlan": {
      const bad = onlyKeys(input, ["change"]);
      const change = text(input.change, AGENT_LIMITS.carePlanChange);
      if (bad || !change) return { ok: false, error: bad ?? "change is required" };
      return { ok: true, call: { tool, args: { change } } };
    }
  }
}
