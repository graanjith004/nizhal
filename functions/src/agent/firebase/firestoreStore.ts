// CareStore backed by Firestore (admin SDK, so it runs past the security
// rules; every caller is checked in callables.ts first).
//
// Collections, all server-write-only (see docs/nizhal/rules-proposal.md):
//   careCircles/{circleId}            { ownerUid, memberUids[] }
//   parents/{parentId}                { circleId, firstName, language, timezone, address, area, location }
//   carePlans/{parentId}              CarePlan
//   parents/{parentId}/days/{date}    DayRecord
//   parents/{parentId}/tasks/{id}     reminders and callbacks waiting to run
//   agentActions/{actionId}           append-only log, id = idempotency key
//   approvals/{actionId}              waiting for a circle admin's tap
//   alerts/{id}                       urgent alerts

import { getFirestore, Timestamp } from "firebase-admin/firestore";
import type { CareStore } from "../ports.ts";
import type { AgentAction, Alert, Approval, CarePlan, DayRecord, Parent, ToolCall } from "../types.ts";
import { localDate, localClock } from "../checkIn.ts";
import { familyTargets, sendPush } from "./push.ts";

const db = () => getFirestore();

function isAlreadyExists(e: unknown): boolean {
  const code = (e as { code?: unknown })?.code;
  return code === 6 || code === "already-exists";
}

export const firestoreStore: CareStore = {
  async getParent(parentId) {
    const snap = await db().collection("parents").doc(parentId).get();
    const d = snap.data();
    if (!d) return null;
    return {
      id: snap.id,
      circleId: String(d.circleId ?? ""),
      firstName: String(d.firstName ?? "your parent"),
      language: d.language === "en" ? "en" : "ta",
      timezone: String(d.timezone ?? "Asia/Kolkata"),
    };
  },

  async getCarePlan(parentId) {
    const d = (await db().collection("carePlans").doc(parentId).get()).data();
    if (!d) return null;
    return {
      parentId,
      allowedTools: Array.isArray(d.allowedTools) ? d.allowedTools : ["logCheckIn"],
      spendingLimitInr: Number(d.spendingLimitInr ?? 0),
      quietHours: d.quietHours ?? { start: "21:00", end: "07:00" },
      timezone: String(d.timezone ?? "Asia/Kolkata"),
      medicines: Array.isArray(d.medicines) ? d.medicines : [],
    } satisfies CarePlan;
  },

  async getDay(parentId, date) {
    const d = (await db().collection("parents").doc(parentId).collection("days").doc(date).get()).data();
    return (d as DayRecord | undefined) ?? null;
  },

  async saveDay(day) {
    await db().collection("parents").doc(day.parentId).collection("days").doc(day.date).set(day);
  },

  // create() fails if the id exists: that is the idempotency check, done by
  // Firestore itself so two concurrent retries can't both get through.
  async appendAction(action: AgentAction) {
    try {
      await db().collection("agentActions").doc(action.id).create({ ...action, createdAt: Timestamp.now() });
      return true;
    } catch (e) {
      if (isAlreadyExists(e)) return false;
      throw e;
    }
  },

  async saveApproval(approval: Approval) {
    try {
      await db().collection("approvals").doc(approval.id).create(approval);
    } catch (e) {
      if (!isAlreadyExists(e)) throw e;
    }
  },

  async raiseAlert(alert: Alert) {
    await db().collection("alerts").doc(alert.id).set(alert);
    const targets = await familyTargets(alert.circleId);
    await sendPush(targets, {
      title: alert.severity === "urgent" ? "Urgent: Nizhal alert" : "Nizhal update",
      body: alert.reason,
      data: { type: "nizhal_alert", parentId: alert.parentId, alertId: alert.id },
      priority: "high",
    });
  },

  async perform(call: ToolCall, ctx: { parent: Parent; actionId: string; costInr: number | null }) {
    const { parent, actionId } = ctx;
    switch (call.tool) {
      case "logCheckIn":
        return; // the day record is saved by the core
      case "remindMedicine":
      case "scheduleCallback": {
        const args = call.args as { inMinutes: number };
        await db().collection("parents").doc(parent.id).collection("tasks").doc(actionId).set({
          type: call.tool,
          args: call.args,
          dueAt: Timestamp.fromMillis(Date.now() + args.inMinutes * 60_000),
          status: "waiting",
          createdAt: Timestamp.now(),
        });
        return;
      }
      case "escalateToFamily": {
        const args = call.args as { reason: string; severity: "urgent" | "concern" };
        if (args.severity === "urgent") return; // raiseAlert already pushed the urgent alert
        const targets = await familyTargets(parent.circleId);
        await sendPush(targets, {
          title: `${parent.firstName}: worth a look`,
          body: args.reason,
          data: { type: "nizhal_concern", parentId: parent.id },
          priority: "normal",
        });
        return;
      }
      case "bookCaregiverVisit":
        await createVisitRequest(parent.id, actionId, call.args as ToolCall<"bookCaregiverVisit">["args"], ctx.costInr ?? 0);
        return;
      case "updateCarePlan":
        // Always goes through an approval first; once approved a family
        // member applies the change in the app.
        return;
    }
  },
};

// Same shape saveRequestToFirestore() writes (packages/shared/firestore.ts),
// so the caregiver app and the existing push trigger treat it like any
// booking. The parent's address comes from parents/{id}, never from the model.
export async function createVisitRequest(
  parentId: string,
  requestId: string,
  args: { careType: string; hours: number; reason: string },
  costInr: number,
): Promise<void> {
  const firestore = db();
  const parentSnap = await firestore.collection("parents").doc(parentId).get();
  const p = parentSnap.data() ?? {};
  const circle = (await firestore.collection("careCircles").doc(String(p.circleId)).get()).data() ?? {};
  const ownerId = String(circle.ownerUid ?? "");
  if (!ownerId) throw new Error("Care circle has no owner to book for");
  const owner = (await firestore.collection("users").doc(ownerId).get()).data() ?? {};

  const tz = String(p.timezone ?? "Asia/Kolkata");
  const start = new Date(Date.now() + 60 * 60_000);
  const location = p.location && typeof p.location.latitude === "number" ? { latitude: p.location.latitude, longitude: p.location.longitude } : null;
  const request = {
    ownerId,
    careType: args.careType,
    durationType: "Hours",
    durationValue: String(args.hours),
    startDate: localDate(start, tz),
    startTime: localClock(start, tz),
    repeatWeekly: false,
    address: String(p.address ?? ""),
    area: String(p.area ?? ""),
    location,
    customerName: String(owner.name ?? ""),
    customerPhone: String(owner.phone ?? ""),
    notes: `Booked by Nizhal for ${String(p.firstName ?? "your parent")}: ${args.reason}`.slice(0, 500),
    estimatedCustomerCost: costInr,
  };
  const rounded = location ? { latitude: Math.round(location.latitude * 100) / 100, longitude: Math.round(location.longitude * 100) / 100 } : null;
  const batch = firestore.batch();
  batch.create(firestore.collection("requests").doc(requestId), { ...request, status: "pending", createdAt: Timestamp.now(), bookedBy: "nizhal" });
  batch.create(firestore.collection("openJobs").doc(requestId), {
    careType: request.careType,
    durationType: request.durationType,
    durationValue: request.durationValue,
    startDate: request.startDate,
    startTime: request.startTime,
    repeatWeekly: false,
    area: request.area,
    estimatedCustomerCost: costInr,
    approxLocation: rounded,
    createdAt: Timestamp.now(),
  });
  await batch.commit();
}
