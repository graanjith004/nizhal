import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CARE_TYPES_REQUIRING_VERIFICATION as AGENT_VERIFY, visitPriceInr } from "../../../functions/src/agent/pricing.ts";
import { CARE_TYPES_REQUIRING_VERIFICATION, calculateEstimate } from "../../../packages/shared/pricing.ts";
import { AGENT_LIMITS, sanitizeFreeText as agentSanitize } from "../../../functions/src/agent/sanitize.ts";
import { FIELD_LIMITS, sanitizeFreeText } from "../../../packages/shared/validation.ts";

describe("agent copies stay in step with packages/shared", () => {
  test("visit price matches calculateEstimate for every care type and 1-12 hours", () => {
    for (const careType of ["Companion Care", "Medication Support", "Appointment Support"]) {
      for (let h = 1; h <= 12; h++) {
        assert.equal(visitPriceInr(h), calculateEstimate(careType, "Hours", String(h)).estimatedCustomerCost, `${careType} ${h}h`);
      }
    }
  });

  test("care types that need a verified caregiver match", () => {
    assert.deepEqual(AGENT_VERIFY, CARE_TYPES_REQUIRING_VERIFICATION);
  });

  test("sanitize and limits match", () => {
    assert.equal(AGENT_LIMITS.checkInMessage, FIELD_LIMITS.checkInMessage);
    assert.equal(AGENT_LIMITS.agentNote, FIELD_LIMITS.agentNote);
    assert.equal(AGENT_LIMITS.carePlanChange, FIELD_LIMITS.carePlanChange);
    assert.equal(AGENT_LIMITS.name, FIELD_LIMITS.name);
    for (const s of ["  <b>hi</b>  ", "x".repeat(400), "நல்லா"]) assert.equal(agentSanitize(s, 280), sanitizeFreeText(s, 280));
  });
});
