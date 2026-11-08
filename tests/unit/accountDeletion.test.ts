import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { customerRequestCleanupAction } from "../../packages/shared/accountDeletionPolicy.ts";

describe("customerRequestCleanupAction", () => {
  test("skips pending and active jobs", () => {
    for (const status of ["pending", "accepted", "on_the_way", "arrived", "in_progress"]) {
      assert.equal(customerRequestCleanupAction(status, null), "skip", status);
    }
  });

  test("deletes cancelled requests without an assigned caregiver", () => {
    assert.equal(customerRequestCleanupAction("cancelled", null), "delete");
    assert.equal(customerRequestCleanupAction("cancelled", undefined), "delete");
    assert.equal(customerRequestCleanupAction("cancelled", ""), "delete");
  });

  test("anonymizes cancelled assigned and completed requests", () => {
    assert.equal(customerRequestCleanupAction("cancelled", "caregiver-1"), "anonymize");
    assert.equal(customerRequestCleanupAction("completed", null), "anonymize");
    assert.equal(customerRequestCleanupAction("completed", "caregiver-1"), "anonymize");
  });
});
