import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { JOB_STATUSES, allowedActor, canTransition, isFinal, isJobStatus } from "../../../functions/src/agent/jobStateMachine.ts";

describe("jobStateMachine", () => {
  test("the happy path is allowed step by step", () => {
    const path = ["pending", "accepted", "on_the_way", "arrived", "in_progress", "completed"] as const;
    for (let i = 0; i < path.length - 1; i++) assert.equal(canTransition(path[i], path[i + 1]), true, `${path[i]} -> ${path[i + 1]}`);
  });

  test("skipping a step is refused", () => {
    assert.equal(canTransition("pending", "completed"), false);
    assert.equal(canTransition("accepted", "in_progress"), false);
    assert.equal(canTransition("on_the_way", "completed"), false);
  });

  test("going backwards is refused", () => {
    assert.equal(canTransition("arrived", "on_the_way"), false);
    assert.equal(canTransition("completed", "in_progress"), false);
  });

  test("cancel works from every non-final state, and final states are final", () => {
    for (const s of JOB_STATUSES) {
      if (isFinal(s)) {
        for (const t of JOB_STATUSES) assert.equal(canTransition(s, t), false, `${s} -> ${t}`);
      } else {
        assert.equal(canTransition(s, "cancelled"), true, `${s} -> cancelled`);
      }
    }
    assert.deepEqual(JOB_STATUSES.filter(isFinal), ["completed", "cancelled"]);
  });

  test("isJobStatus and allowedActor", () => {
    assert.equal(isJobStatus("arrived"), true);
    assert.equal(isJobStatus("done"), false);
    assert.equal(allowedActor("cancelled"), "customer_or_caregiver");
    assert.equal(allowedActor("arrived"), "caregiver");
  });
});
