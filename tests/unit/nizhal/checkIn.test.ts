import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { actionKey, localDate, runCheckIn, slotOf } from "../../../functions/src/agent/checkIn.ts";
import { MemoryStore, demoFamily } from "../../../functions/src/agent/memoryStore.ts";
import { scriptedModel } from "../../../functions/src/agent/scriptedModel.ts";
import type { CheckInModel, ModelReply } from "../../../functions/src/agent/ports.ts";

const at10am = new Date("2026-12-13T04:30:00Z"); // 10:00 IST
const at1042 = new Date("2026-12-13T05:12:00Z"); // 10:42 IST

const fixed = (reply: ModelReply): CheckInModel & { calls: number } => {
  const m = { calls: 0, async propose() { m.calls++; return reply; } };
  return m;
};
const failing: CheckInModel = { async propose() { throw new Error("no key"); } };

function setup(overrides = {}) {
  const store = new MemoryStore();
  demoFamily(store, overrides);
  return store;
}

describe("runCheckIn", () => {
  test("a normal morning is logged green, with the model's record", async () => {
    const store = setup();
    const model = fixed({
      model: "claude-haiku-5-5",
      say: "Wonderful, Amma.",
      calls: [{ name: "logCheckIn", input: { tookMedicine: true, ate: true, slept: true, pain: null, mood: "good", note: "Took tablets, had breakfast." } }],
    });
    const r = await runCheckIn({ store, model }, { parentId: "parent-demo", message: "Took my tablets and had breakfast", now: at10am });
    assert.equal(r.status, "green");
    assert.equal(r.source, "model");
    assert.equal(r.summary, "Amma took the medicines, ate. Mood: good.");
    assert.equal(store.actions.size, 1);
    assert.equal(store.days.get("parent-demo/2026-12-13")?.turns.length, 2);
  });

  test("danger words alert at once, red, without calling the model", async () => {
    const store = setup();
    const model = fixed({ model: "x", say: "", calls: [] });
    const r = await runCheckIn({ store, model }, { parentId: "parent-demo", message: "Naan bathroom-la vizhundhuten", now: at1042 });
    assert.equal(model.calls, 0);
    assert.equal(r.status, "red");
    assert.equal(r.source, "red_flag_scan");
    assert.equal(r.summary, "Amma reported a fall at 10:42 AM.");
    assert.equal(store.alerts.length, 1);
    assert.equal(store.performed[0].call.tool, "escalateToFamily");
  });

  test("danger still alerts when escalation is switched off in the plan", async () => {
    const store = setup({ allowedTools: [] });
    const r = await runCheckIn({ store, model: scriptedModel }, { parentId: "parent-demo", message: "chest pain", now: at10am });
    assert.equal(r.status, "red");
    assert.equal(store.alerts.length, 1);
  });

  test("a failing model falls back to the scripted reply", async () => {
    const store = setup();
    const r = await runCheckIn({ store, model: failing }, { parentId: "parent-demo", message: "maathirai pottuten, saapten", now: at10am });
    assert.equal(r.source, "scripted_fallback");
    assert.equal(r.status, "green");
  });

  test("a slow model times out and falls back", async () => {
    const store = setup();
    const slow: CheckInModel = { propose: () => new Promise(() => {}) };
    const r = await runCheckIn({ store, model: slow, modelTimeoutMs: 20 }, { parentId: "parent-demo", message: "had lunch", now: at10am });
    assert.equal(r.source, "scripted_fallback");
  });

  test("invalid model output is never run", async () => {
    const store = setup();
    const model = fixed({
      model: "claude-haiku-5-5",
      say: "ok",
      calls: [
        { name: "logCheckIn", input: { tookMedicine: "yes", ate: true } },
        { name: "transferMoney", input: { amount: 5000 } },
      ],
    });
    const r = await runCheckIn({ store, model }, { parentId: "parent-demo", message: "fine", now: at10am });
    assert.equal(r.source, "scripted_fallback");
    assert.ok(![...store.actions.values()].some((a) => (a.tool as string) === "transferMoney"));
  });

  test("a visit above the spending limit waits for a tap and turns the card amber", async () => {
    const store = setup({ spendingLimitInr: 300 });
    const model = fixed({
      model: "claude-haiku-5-5",
      say: "I will ask your family.",
      calls: [
        { name: "logCheckIn", input: { tookMedicine: true, ate: false, slept: null, pain: null, mood: "okay", note: "Skipped lunch." } },
        { name: "bookCaregiverVisit", input: { careType: "Companion Care", hours: 6, reason: "Skipped lunch twice this week" } },
      ],
    });
    const r = await runCheckIn({ store, model }, { parentId: "parent-demo", message: "skipped lunch again", now: at10am });
    assert.equal(r.status, "amber");
    assert.match(r.summary, /Book a visit\?$/);
    const approval = [...store.approvals.values()][0];
    assert.equal(approval.costInr, 460);
    assert.equal(approval.status, "pending");
    assert.equal(store.performed.filter((p) => p.call.tool === "bookCaregiverVisit").length, 0);
  });

  test("a visit within the limit is booked straight away", async () => {
    const store = setup({ spendingLimitInr: 500 });
    const model = fixed({
      model: "claude-haiku-5-5",
      say: "ok",
      calls: [
        { name: "logCheckIn", input: { tookMedicine: true, ate: true, slept: null, pain: 3, mood: "okay", note: "Knee pain." } },
        { name: "bookCaregiverVisit", input: { careType: "Companion Care", hours: 4, reason: "Knee pain" } },
      ],
    });
    await runCheckIn({ store, model }, { parentId: "parent-demo", message: "knee is aching", now: at10am });
    const booked = store.performed.find((p) => p.call.tool === "bookCaregiverVisit");
    assert.equal(booked?.costInr, 300);
  });

  test("the same check-in twice in one slot does each action once", async () => {
    const store = setup();
    const input = { parentId: "parent-demo", message: "forgot my tablet", now: at10am };
    await runCheckIn({ store, model: scriptedModel }, input);
    const second = await runCheckIn({ store, model: scriptedModel }, input);
    assert.ok(second.actions.every((a) => a.outcome === "duplicate"));
    assert.equal(store.performed.filter((p) => p.call.tool === "escalateToFamily").length, 1);
  });

  test("empty messages and unknown parents are refused", async () => {
    const store = setup();
    await assert.rejects(runCheckIn({ store, model: scriptedModel }, { parentId: "parent-demo", message: "  <> ", now: at10am }), /empty/);
    await assert.rejects(runCheckIn({ store, model: scriptedModel }, { parentId: "nobody", message: "hi", now: at10am }), /not found/);
  });

  test("the model only ever sees the first name", async () => {
    const store = setup();
    let seen = "";
    const spy: CheckInModel = { async propose(input) { seen = JSON.stringify(input); throw new Error("stop"); } };
    await runCheckIn({ store, model: spy }, { parentId: "parent-demo", message: "hello", now: at10am });
    assert.match(seen, /"firstName":"Amma"/);
    assert.doesNotMatch(seen, /parent-demo|circle-demo/);
  });

  test("dates, slots and keys use the parent's time zone", () => {
    assert.equal(localDate(new Date("2026-12-13T20:00:00Z"), "Asia/Kolkata"), "2026-12-14");
    assert.equal(slotOf(at10am, "Asia/Kolkata"), "morning");
    assert.equal(actionKey("p", "logCheckIn", "2026-12-13", "morning"), "p:logCheckIn:2026-12-13:morning");
  });
});
