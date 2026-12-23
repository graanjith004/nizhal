// "Try Nizhal": one simulated family, run entirely in the visitor's browser.
// The check-in itself is the real agent core (functions/src/agent): the
// danger-word scan, validation, the policy check against the care plan,
// approvals and the append-only action log. What is simulated, and labelled
// as such on the page: the parent (the visitor types for Amma), the clock
// (the visitor picks morning, afternoon or evening), the model (scripted
// replies, plus one labelled stand-in for a Claude proposal), and the
// booking that an approval would create in the live app.
// No server, no API key, no network calls, nothing stored.

import { runCheckIn, type CheckInResult } from "../../../functions/src/agent/checkIn.ts";
import { MemoryStore, demoFamily } from "../../../functions/src/agent/memoryStore.ts";
import { scriptedModel } from "../../../functions/src/agent/scriptedModel.ts";
import type { CheckInModel } from "../../../functions/src/agent/ports.ts";
import type { AgentAction, Approval, CarePlan } from "../../../functions/src/agent/types.ts";

export const PARENT_ID = "parent-demo";
export const DEMO_DATE = "2026-12-14";

export type Slot = "morning" | "afternoon" | "evening";
export const SLOT_TIME: Record<Slot, string> = { morning: "08:30", afternoon: "13:30", evening: "18:10" };

export type ModelChoice = "scripted" | "claudeStandIn";

// Same stand-in as scripts/nizhal-screen.ts: the kind of proposal Claude
// makes for a low afternoon. Shown on the page as a simulated Claude reply.
export const claudeStandIn: CheckInModel = {
  async propose() {
    return {
      model: "claude (simulated stand-in)",
      say: "Saapidama irundha udambu kedum, Amma. I will ask Ravi about a visit.",
      calls: [
        { name: "logCheckIn", input: { tookMedicine: true, ate: false, slept: null, pain: null, mood: "low", note: "Skipped lunch again, feeling lonely." } },
        { name: "bookCaregiverVisit", input: { careType: "Companion Care", hours: 6, reason: "Skipped lunch twice this week and feels lonely" } },
      ],
    };
  },
};

export type Sample = { label: string; message: string; slot: Slot; model: ModelChoice; note: string };
export const SAMPLES: Sample[] = [
  { label: "Morning, all fine", message: "Maathirai pottuten, idli saapten. Nalla irukken.", slot: "morning", model: "scripted", note: "Tanglish: took my tablets, ate idli, I'm well." },
  { label: "Skipped lunch, lonely", message: "Lunch saapidala, konjam thanimaya irukku", slot: "afternoon", model: "claudeStandIn", note: "Tanglish: didn't eat lunch, feeling a bit lonely. Uses the simulated Claude proposal." },
  { label: "A fall (Tamil)", message: "Naan bathroom-la vizhundhuten", slot: "evening", model: "scripted", note: "Tanglish: I fell in the bathroom." },
  { label: "Chest pain (Tamil script)", message: "நெஞ்சு வலிக்குது", slot: "evening", model: "scripted", note: "Tamil: my chest hurts." },
  { label: "TV, not danger", message: "Watched a heart attack scene in the TV serial, I am fine", slot: "evening", model: "scripted", note: "Should NOT raise an alarm." },
];

export type Decision = { approvalId: string; decision: "approved" | "declined"; note: string };

export class TrySession {
  store = new MemoryStore();
  plan: CarePlan;
  decisions: Decision[] = [];

  constructor() {
    this.plan = demoFamily(this.store, { spendingLimitInr: 300 }).plan;
  }

  static nowFor(slot: Slot): Date {
    return new Date(`${DEMO_DATE}T${SLOT_TIME[slot]}:00+05:30`);
  }

  async send(message: string, slot: Slot, model: ModelChoice = "scripted"): Promise<CheckInResult> {
    return runCheckIn(
      { store: this.store, model: model === "claudeStandIn" ? claudeStandIn : scriptedModel },
      { parentId: PARENT_ID, message, now: TrySession.nowFor(slot) },
    );
  }

  day() { return this.store.days.get(`${PARENT_ID}/${DEMO_DATE}`) ?? null; }
  log(): AgentAction[] { return [...this.store.actions.values()]; }
  pending(): Approval[] { return [...this.store.approvals.values()].filter((a) => a.status === "pending"); }
  alerts() { return this.store.alerts; }

  // The live app does this in the nizhalDecideApproval callable (Firestore
  // transaction, then a caregiver visit request). Here we only record it.
  decide(approvalId: string, decision: "approved" | "declined"): Decision {
    const a = this.store.approvals.get(approvalId);
    if (!a) throw new Error("Approval not found");
    if (a.status !== "pending") throw new Error("Already decided");
    a.status = decision;
    const note = decision === "approved"
      ? `Approved. In the live app this creates a caregiver visit request (${a.costInr === null ? "" : `₹${a.costInr}, `}simulated here).`
      : "Not now. Nothing is booked.";
    const d = { approvalId, decision, note };
    this.decisions.push(d);
    return d;
  }
}
