// Unit tests for packages/shared/pricing.ts. Run with `npm test` (Node's
// built-in runner strips the TypeScript types, no build step needed).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  CAREGIVER_EARNINGS_RATE,
  EXTRA_HOUR_RATE,
  HOURLY_RATES,
  HOURS_PACKAGE,
  calculateCaregiverEarnings,
  calculateEstimate,
  calculateExtensionCost,
} from "../../packages/shared/pricing.ts";

describe("calculateEstimate: hourly bookings", () => {
  test("anything up to the 4-hour package costs the package price", () => {
    for (const hours of ["1", "2", "4"]) {
      assert.equal(calculateEstimate("Companion Care", "Hours", hours).estimatedCustomerCost, HOURS_PACKAGE.price);
    }
  });

  test("hours past the package are charged at the extra-hour rate", () => {
    const { estimatedCustomerCost, savings, discountPercent } = calculateEstimate("Medication Support", "Hours", "6");
    assert.equal(estimatedCustomerCost, HOURS_PACKAGE.price + 2 * EXTRA_HOUR_RATE);
    assert.equal(savings, 0);
    assert.equal(discountPercent, 0);
  });

  test("the hourly price is the same for every care type", () => {
    const prices = Object.keys(HOURLY_RATES).map((type) => calculateEstimate(type, "Hours", "5").estimatedCustomerCost);
    assert.equal(new Set(prices).size, 1);
  });
});

describe("calculateEstimate: day, week and month bookings", () => {
  test("days get a 50% discount on the care type's hourly rate", () => {
    const rate = HOURLY_RATES["Companion Care"];
    const result = calculateEstimate("Companion Care", "Days", "2");
    assert.equal(result.fullPrice, rate * 24 * 2);
    assert.equal(result.estimatedCustomerCost, Math.round(rate * 24 * 2 * 0.5));
    assert.equal(result.savings, result.fullPrice - result.estimatedCustomerCost);
    assert.equal(result.discountPercent, 50);
  });

  test("weeks and months get 60% and 70% off", () => {
    assert.equal(calculateEstimate("Appointment Support", "Weeks", "1").discountPercent, 60);
    assert.equal(calculateEstimate("Appointment Support", "Months", "1").discountPercent, 70);
  });

  test("longer bookings never cost less in total than shorter ones", () => {
    const day = calculateEstimate("Companion Care", "Days", "1").estimatedCustomerCost;
    const week = calculateEstimate("Companion Care", "Weeks", "1").estimatedCustomerCost;
    const month = calculateEstimate("Companion Care", "Months", "1").estimatedCustomerCost;
    assert.ok(day < week && week < month);
  });

  test("an unknown care type or empty duration costs nothing rather than NaN", () => {
    assert.equal(calculateEstimate("Unknown", "Days", "2").estimatedCustomerCost, 0);
    assert.equal(calculateEstimate("Companion Care", "Days", "").estimatedCustomerCost, 0);
  });
});

describe("extensions and caregiver earnings", () => {
  test("extra hours are charged at the extra-hour rate", () => {
    assert.equal(calculateExtensionCost(3), 3 * EXTRA_HOUR_RATE);
    assert.equal(calculateExtensionCost(0), 0);
  });

  test("caregivers earn their share of the customer price, rounded to whole rupees", () => {
    assert.equal(calculateCaregiverEarnings(300), Math.round(300 * CAREGIVER_EARNINGS_RATE));
    assert.equal(calculateCaregiverEarnings(333), Math.round(333 * CAREGIVER_EARNINGS_RATE));
    assert.ok(Number.isInteger(calculateCaregiverEarnings(457)));
  });
});
