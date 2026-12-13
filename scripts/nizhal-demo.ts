// Nizhal local demo: one day with Amma, run entirely on this computer.
// No Firebase, no API key, no network. Uses the same agent core as the Cloud
// Function, with the in-memory store and scripted replies.
//
//   node scripts/nizhal-demo.ts
//
// Good for the championship's 2-minute video: it prints what the child's
// card would show after each check-in, then the action log.

import { runCheckIn } from "../functions/src/agent/checkIn.ts";
import { MemoryStore, demoFamily } from "../functions/src/agent/memoryStore.ts";
import { scriptedModel } from "../functions/src/agent/scriptedModel.ts";
import type { CheckInModel } from "../functions/src/agent/ports.ts";

const store = new MemoryStore();
demoFamily(store, { spendingLimitInr: 300 });

// Stands in for a Claude reply that proposes a longer visit, so the demo
// shows the "needs your tap" path without an API key.
const proposesVisit: CheckInModel = {
  async propose() {
    return {
      model: "claude-haiku-5-5 (simulated)",
      say: "Saapidama irundha udambu kedum, Amma. I will ask Ravi about a visit.",
      calls: [
        { name: "logCheckIn", input: { tookMedicine: true, ate: false, slept: null, pain: null, mood: "low", note: "Skipped lunch again, feeling lonely." } },
        { name: "bookCaregiverVisit", input: { careType: "Companion Care", hours: 6, reason: "Skipped lunch twice this week and feels lonely" } },
      ],
    };
  },
};

const at = (ist: string) => new Date(`2026-12-14T${ist}:00+05:30`);
const icon = { green: "🟢", amber: "🟠", red: "🔴" } as const;

const steps: { time: string; said: string; model: CheckInModel; label: string }[] = [
  { time: "08:30", said: "Maathirai pottuten, idli saapten. Nalla irukken.", model: scriptedModel, label: "Morning check-in" },
  { time: "13:30", said: "Lunch saapidala, konjam thanimaya irukku", model: proposesVisit, label: "Afternoon: Claude proposes a 6-hour visit (₹460)" },
  { time: "18:10", said: "Naan bathroom-la vizhundhuten", model: scriptedModel, label: "Danger words: alert at once, no model call" },
  { time: "18:10", said: "Naan bathroom-la vizhundhuten", model: scriptedModel, label: "Same message retried: nothing runs twice" },
];

for (const step of steps) {
  const r = await runCheckIn({ store, model: step.model }, { parentId: "parent-demo", message: step.said, now: at(step.time) });
  console.log(`\n── ${step.time}  ${step.label}`);
  console.log(`   Amma: "${step.said}"`);
  console.log(`   Nizhal: "${r.say}"`);
  console.log(`   Child's card: ${icon[r.status]} ${r.summary}`);
  for (const a of r.actions) console.log(`   • ${a.tool} → ${a.decision} (${a.outcome}): ${a.reason}`);
}

console.log("\n── Waiting for a tap");
for (const a of store.approvals.values()) console.log(`   ${a.tool} ₹${a.costInr}: ${a.reason}  [Approve] [Not now]`);
console.log("\n── Alerts pushed to the family");
for (const a of store.alerts) console.log(`   ${a.severity}: ${a.reason} (matched: ${a.matched.join(", ")})`);
console.log(`\n── Action log: ${store.actions.size} entries, append-only, keyed parentId:tool:date:slot`);
for (const id of store.actions.keys()) console.log(`   ${id}`);
