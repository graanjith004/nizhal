import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { validateToolCall } from "../../../functions/src/agent/validate.ts";
import { TOOL_DEFINITIONS } from "../../../functions/src/agent/prompt.ts";
import { ALL_TOOLS } from "../../../functions/src/agent/types.ts";
import { scriptedReply } from "../../../functions/src/agent/scriptedModel.ts";

describe("validateToolCall", () => {
  test("every tool has a definition with a strict schema", () => {
    assert.deepEqual(TOOL_DEFINITIONS.map((t) => t.name).sort(), [...ALL_TOOLS].sort());
    for (const t of TOOL_DEFINITIONS) {
      assert.equal(t.strict, true);
      assert.equal(t.input_schema.additionalProperties, false);
    }
  });

  test("rejects unknown tools, extra fields and out-of-range values", () => {
    assert.equal(validateToolCall("deleteAccount", {}).ok, false);
    assert.equal(validateToolCall("remindMedicine", { medicine: "x", inMinutes: 30, extra: 1 }).ok, false);
    assert.equal(validateToolCall("bookCaregiverVisit", { careType: "Companion Care", hours: 48, reason: "r" }).ok, false);
    assert.equal(validateToolCall("bookCaregiverVisit", { careType: "Massage", hours: 2, reason: "r" }).ok, false);
    assert.equal(validateToolCall("escalateToFamily", { reason: "r", severity: "panic" }).ok, false);
  });

  test("strips markup from model text", () => {
    const v = validateToolCall("escalateToFamily", { reason: "<b>fell</b>", severity: "urgent" });
    assert.ok(v.ok && (v.call.args as { reason: string }).reason === "bfell/b");
  });

  test("accepts a correct logCheckIn with nulls", () => {
    const v = validateToolCall("logCheckIn", { tookMedicine: null, ate: true, slept: null, pain: null, mood: "unknown", note: "" });
    assert.equal(v.ok, true);
  });
});

describe("scriptedReply", () => {
  test("reads romanized Tamil", () => {
    const r = scriptedReply("maathirai pottuten, saapten");
    const log = r.calls[0].input as { tookMedicine: boolean; ate: boolean };
    assert.equal(log.tookMedicine, true);
    assert.equal(log.ate, true);
    assert.equal(r.calls.length, 1);
  });

  test("leaves what wasn't said as null", () => {
    const log = scriptedReply("watching TV").calls[0].input as Record<string, unknown>;
    assert.equal(log.tookMedicine, null);
    assert.equal(log.ate, null);
  });

  test("a missed tablet tells the family as a concern", () => {
    const r = scriptedReply("I forgot my tablet");
    assert.deepEqual(r.calls[1], { name: "escalateToFamily", input: { reason: "Said they missed the medicines.", severity: "concern" } });
  });

  test("'later' sets a reminder and 'busy' a callback", () => {
    assert.equal(scriptedReply("I will take it later").calls[1].name, "remindMedicine");
    assert.equal(scriptedReply("busy now, call me later").calls[1].name, "scheduleCallback");
  });

  test("its output always passes validation", () => {
    for (const msg of ["hello", "forgot my tablet", "had lunch", "lonely today", "call me later"]) {
      for (const c of scriptedReply(msg).calls) assert.equal(validateToolCall(c.name, c.input).ok, true, `${msg}: ${c.name}`);
    }
  });
});
