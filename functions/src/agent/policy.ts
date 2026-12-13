// The policy engine: a pure function that decides whether a tool the model
// proposed may run. The model only suggests; this code decides.
//
// allow          -> run it now
// needs_approval -> save it and wait for one tap from a circle admin
// deny           -> don't run it; the reason goes in the action log

import type { CarePlan, PolicyDecision, ToolCall } from "./types.ts";
import { visitPriceInr } from "./pricing.ts";

// "HH:MM" -> minutes after midnight, or null when malformed.
export function parseClock(value: string): number | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Minutes after midnight in the given time zone.
export function localMinutes(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

// Quiet hours may wrap past midnight (21:00 - 07:00).
export function inQuietHours(now: Date, plan: Pick<CarePlan, "quietHours" | "timezone">): boolean {
  const start = parseClock(plan.quietHours.start);
  const end = parseClock(plan.quietHours.end);
  if (start === null || end === null || start === end) return false;
  const t = localMinutes(now, plan.timezone);
  return start < end ? t >= start && t < end : t >= start || t < end;
}

export function decide(call: ToolCall, plan: CarePlan, now: Date): PolicyDecision {
  // Telling the family is never blocked, by settings or by quiet hours.
  if (call.tool === "escalateToFamily") return { verdict: "allow", reason: "Telling the family is always allowed" };

  if (!plan.allowedTools.includes(call.tool)) {
    return { verdict: "deny", reason: `${call.tool} is not switched on in this care plan` };
  }

  switch (call.tool) {
    case "logCheckIn":
      return { verdict: "allow", reason: "Logging a check-in changes nothing outside the day record" };

    case "remindMedicine":
    case "scheduleCallback":
      if (inQuietHours(now, plan)) {
        return { verdict: "deny", reason: "Inside the parent's quiet hours" };
      }
      return { verdict: "allow", reason: "Outside quiet hours" };

    case "bookCaregiverVisit": {
      const args = call.args as ToolCall<"bookCaregiverVisit">["args"];
      const cost = visitPriceInr(args.hours);
      if (cost > plan.spendingLimitInr) {
        return { verdict: "needs_approval", reason: `Visit costs ₹${cost}, above the ₹${plan.spendingLimitInr} limit` };
      }
      return { verdict: "allow", reason: `Visit costs ₹${cost}, within the ₹${plan.spendingLimitInr} limit` };
    }

    case "updateCarePlan":
      return { verdict: "needs_approval", reason: "Care plan changes always need a family member's tap" };

    default:
      return { verdict: "deny", reason: "Unknown tool" };
  }
}
