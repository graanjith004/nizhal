import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { decide, inQuietHours, localMinutes, parseClock } from "../../../functions/src/agent/policy.ts";
import type { CarePlan } from "../../../functions/src/agent/types.ts";

const plan: CarePlan = {
  parentId: "p1",
  allowedTools: ["logCheckIn", "remindMedicine", "scheduleCallback", "bookCaregiverVisit", "updateCarePlan"],
  spendingLimitInr: 300,
  quietHours: { start: "21:00", end: "07:00" },
  timezone: "Asia/Kolkata",
  medicines: [],
};

// 10:00 and 22:30 in India (UTC+5:30).
const morning = new Date("2026-12-13T04:30:00Z");
const night = new Date("2026-12-13T17:00:00Z");

describe("policy", () => {
  test("parseClock", () => {
    assert.equal(parseClock("07:30"), 450);
    assert.equal(parseClock("24:00"), null);
    assert.equal(parseClock("7pm"), null);
  });

  test("localMinutes uses the parent's time zone", () => {
    assert.equal(localMinutes(morning, "Asia/Kolkata"), 600);
    assert.equal(localMinutes(morning, "Asia/Dubai"), 510);
  });

  test("quiet hours wrap past midnight", () => {
    assert.equal(inQuietHours(night, plan), true);
    assert.equal(inQuietHours(morning, plan), false);
    assert.equal(inQuietHours(new Date("2026-12-13T01:00:00Z"), plan), true); // 06:30 IST
  });

  test("logging a check-in is allowed", () => {
    const d = decide({ tool: "logCheckIn", args: { tookMedicine: true, ate: true, slept: null, pain: null, mood: "good", note: "" } }, plan, morning);
    assert.equal(d.verdict, "allow");
  });

  test("telling the family is allowed even when switched off and at night", () => {
    const off = { ...plan, allowedTools: [] };
    assert.equal(decide({ tool: "escalateToFamily", args: { reason: "x", severity: "urgent" } }, off, night).verdict, "allow");
  });

  test("a tool not in the plan is denied", () => {
    const off = { ...plan, allowedTools: [] as CarePlan["allowedTools"] };
    assert.equal(decide({ tool: "remindMedicine", args: { medicine: "x", inMinutes: 30 } }, off, morning).verdict, "deny");
  });

  test("reminders and callbacks are denied in quiet hours", () => {
    assert.equal(decide({ tool: "remindMedicine", args: { medicine: "x", inMinutes: 30 } }, plan, night).verdict, "deny");
    assert.equal(decide({ tool: "scheduleCallback", args: { inMinutes: 30, reason: "r" } }, plan, night).verdict, "deny");
    assert.equal(decide({ tool: "scheduleCallback", args: { inMinutes: 30, reason: "r" } }, plan, morning).verdict, "allow");
  });

  test("a visit within the spending limit is allowed; above it needs a tap", () => {
    const visit = (hours: number) => decide({ tool: "bookCaregiverVisit", args: { careType: "Companion Care", hours, reason: "r" } }, plan, morning);
    assert.equal(visit(4).verdict, "allow"); // ₹300
    assert.equal(visit(5).verdict, "needs_approval"); // ₹380
    assert.equal(decide({ tool: "bookCaregiverVisit", args: { careType: "Companion Care", hours: 2, reason: "r" } }, { ...plan, spendingLimitInr: 0 }, morning).verdict, "needs_approval");
  });

  test("care plan changes always need a tap", () => {
    assert.equal(decide({ tool: "updateCarePlan", args: { change: "move walk to 6pm" } }, plan, morning).verdict, "needs_approval");
  });
});
