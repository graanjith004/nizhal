import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatDuration, priceBreakdown } from "../../packages/shared/pricing.ts";
import { calculateEstimate } from "../../packages/shared/pricing.ts";
import { timelineSteps } from "../../packages/shared/statusTimeline.ts";

describe("priceBreakdown", () => {
  test("hours within the package is one line at the package price", () => {
    const { lines, total } = priceBreakdown("Companion Care", "Hours", "3");
    assert.equal(lines.length, 1);
    assert.equal(total, 300);
  });

  test("extra hours are itemised and add up to the total", () => {
    const { lines, total } = priceBreakdown("Companion Care", "Hours", "6");
    assert.equal(lines.length, 2);
    assert.equal(lines[1].amount, 160);
    assert.equal(total, 460);
  });

  test("days show rate x hours x days, the discount, and match calculateEstimate", () => {
    for (const [type, value] of [["Days", "2"], ["Weeks", "1"], ["Months", "1"]]) {
      const { lines, total } = priceBreakdown("Medication Support", type, value);
      const charges = lines.filter((l) => l.kind === "charge").reduce((s, l) => s + l.amount, 0);
      const discounts = lines.filter((l) => l.kind === "discount").reduce((s, l) => s + l.amount, 0);
      assert.equal(charges - discounts, total, type);
      assert.equal(total, calculateEstimate("Medication Support", type, value).estimatedCustomerCost);
    }
  });

  test("formatDuration uses the right singular/plural unit", () => {
    assert.equal(formatDuration("Days", "1"), "1 day");
    assert.equal(formatDuration("Hours", 4), "4 hours");
  });
});

describe("timelineSteps", () => {
  test("pending: Booked is current, the rest upcoming", () => {
    const steps = timelineSteps("pending");
    assert.equal(steps?.[0].state, "current");
    assert.ok(steps?.slice(1).every((s) => s.state === "upcoming"));
  });

  test("arrived: earlier steps done, Arrived current", () => {
    const steps = timelineSteps("arrived")!;
    assert.deepEqual(steps.map((s) => s.state), ["done", "done", "done", "current", "upcoming", "upcoming"]);
  });

  test("completed: every step done", () => {
    assert.ok(timelineSteps("completed")!.every((s) => s.state === "done"));
  });

  test("cancelled has no timeline; unknown falls back to Booked", () => {
    assert.equal(timelineSteps("cancelled"), null);
    assert.equal(timelineSteps("weird")![0].state, "current");
  });
});
