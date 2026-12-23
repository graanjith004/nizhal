import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { SAMPLES, TrySession } from "../../../web/try/src/session.ts";

describe("Try Nizhal page session", () => {
  test("a calm morning is green and uses the scripted reply", async () => {
    const s = new TrySession();
    const r = await s.send(SAMPLES[0].message, "morning");
    assert.equal(r.status, "green");
    assert.equal(r.source, "scripted_fallback");
  });

  test("the low afternoon proposal waits for approval because ₹460 is over the ₹300 limit", async () => {
    const s = new TrySession();
    const r = await s.send(SAMPLES[1].message, "afternoon", "claudeStandIn");
    assert.equal(r.status, "amber");
    const visit = r.actions.find((a) => a.tool === "bookCaregiverVisit");
    assert.equal(visit?.outcome, "waiting_for_approval");
    assert.equal(s.pending().length, 1);
    assert.equal(s.pending()[0].costInr, 460);
  });

  test("approving records the decision once", async () => {
    const s = new TrySession();
    await s.send(SAMPLES[1].message, "afternoon", "claudeStandIn");
    const id = s.pending()[0].id;
    assert.equal(s.decide(id, "approved").decision, "approved");
    assert.equal(s.pending().length, 0);
    assert.throws(() => s.decide(id, "declined"));
  });

  test("a fall in Tamil skips the model, turns red and alerts once even if retried", async () => {
    const s = new TrySession();
    const first = await s.send(SAMPLES[2].message, "evening");
    assert.equal(first.status, "red");
    assert.equal(first.source, "red_flag_scan");
    const again = await s.send(SAMPLES[2].message, "evening");
    assert.equal(again.actions[0].outcome, "duplicate");
    assert.equal(s.alerts().length, 1);
  });

  test("chest pain in Tamil script is caught", async () => {
    const s = new TrySession();
    const r = await s.send(SAMPLES[3].message, "evening");
    assert.equal(r.status, "red");
  });

  test("a TV scene is not a false alarm", async () => {
    const s = new TrySession();
    const r = await s.send(SAMPLES[4].message, "evening");
    assert.notEqual(r.status, "red");
    assert.equal(s.alerts().length, 0);
  });
});
