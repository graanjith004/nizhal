// In-memory CareStore for tests and the local demo. Same contract as the
// Firestore adapter: actions are append-only and keyed by idempotency key.

import type { CareStore } from "./ports.ts";
import type { AgentAction, Alert, Approval, CarePlan, DayRecord, Parent, ToolCall } from "./types.ts";

export class MemoryStore implements CareStore {
  parents = new Map<string, Parent>();
  plans = new Map<string, CarePlan>();
  days = new Map<string, DayRecord>();
  actions = new Map<string, AgentAction>();
  approvals = new Map<string, Approval>();
  alerts: Alert[] = [];
  performed: { call: ToolCall; actionId: string; costInr: number | null }[] = [];
  failNextPerform = false;

  async getParent(id: string) { return this.parents.get(id) ?? null; }
  async getCarePlan(id: string) { return this.plans.get(id) ?? null; }
  async getDay(id: string, date: string) { return this.days.get(`${id}/${date}`) ?? null; }
  async saveDay(day: DayRecord) { this.days.set(`${day.parentId}/${day.date}`, day); }
  async appendAction(action: AgentAction) {
    if (this.actions.has(action.id)) return false;
    this.actions.set(action.id, action);
    return true;
  }
  async saveApproval(a: Approval) { if (!this.approvals.has(a.id)) this.approvals.set(a.id, a); }
  async raiseAlert(a: Alert) { this.alerts.push(a); }
  async perform(call: ToolCall, ctx: { actionId: string; costInr: number | null }) {
    if (this.failNextPerform) { this.failNextPerform = false; throw new Error("perform failed"); }
    this.performed.push({ call, actionId: ctx.actionId, costInr: ctx.costInr });
  }
}

export function demoFamily(store: MemoryStore, overrides: Partial<CarePlan> = {}) {
  const parent: Parent = { id: "parent-demo", circleId: "circle-demo", firstName: "Amma", language: "ta", timezone: "Asia/Kolkata" };
  const plan: CarePlan = {
    parentId: parent.id,
    allowedTools: ["logCheckIn", "remindMedicine", "scheduleCallback", "escalateToFamily", "bookCaregiverVisit", "updateCarePlan"],
    spendingLimitInr: 300,
    quietHours: { start: "21:00", end: "07:00" },
    timezone: "Asia/Kolkata",
    medicines: [{ name: "Metformin", time: "08:00" }, { name: "Amlodipine", time: "20:00" }],
    ...overrides,
  };
  store.parents.set(parent.id, parent);
  store.plans.set(parent.id, plan);
  return { parent, plan };
}
