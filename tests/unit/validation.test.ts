// Unit tests for packages/shared/validation.ts. Run with `npm test`.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FIELD_LIMITS, isValidDurationValue, sanitizeFreeText } from "../../packages/shared/validation.ts";

describe("sanitizeFreeText", () => {
  test("removes angle brackets so stored text can't carry markup", () => {
    assert.equal(sanitizeFreeText("<script>alert(1)</script>", 100), "scriptalert(1)/script");
  });

  test("trims surrounding whitespace", () => {
    assert.equal(sanitizeFreeText("   Adyar  ", 100), "Adyar");
  });

  test("cuts text to the field limit", () => {
    const long = "a".repeat(FIELD_LIMITS.notes + 50);
    assert.equal(sanitizeFreeText(long, FIELD_LIMITS.notes).length, FIELD_LIMITS.notes);
  });

  test("leaves ordinary text, including Tamil, untouched", () => {
    assert.equal(sanitizeFreeText("12 Beach Road, அடையார்", 100), "12 Beach Road, அடையார்");
  });

  test("whitespace-only input becomes empty, so required-field checks catch it", () => {
    assert.equal(sanitizeFreeText("    ", 100), "");
  });
});

describe("FIELD_LIMITS", () => {
  test("has the limits the screens and firestore writes rely on", () => {
    assert.deepEqual(FIELD_LIMITS, { name: 80, address: 300, area: 60, notes: 500, addressLabel: 40, checkInMessage: 1000, agentNote: 280, carePlanChange: 300 });
  });
});

describe("isValidDurationValue", () => {
  test("accepts whole numbers from 1 to 999", () => {
    for (const value of ["1", "4", "30", "999", " 12 "]) assert.equal(isValidDurationValue(value), true, value);
  });

  test("rejects empty, zero, negative, decimal, non-numeric and too-large values", () => {
    for (const value of ["", " ", "0", "-1", "1.5", "abc", "1e3", "1000"]) {
      assert.equal(isValidDurationValue(value), false, JSON.stringify(value));
    }
  });
});
