// Callable functions for Nizhal. Every one: App Check enforced, signed-in
// user required, roles read from Auth custom claims (set by an admin script,
// never by the client), and a per-user rate limit.
//
// Custom claim shape: { nizhalCircles: { [circleId]: "admin" | "member" } }

import { getFirestore, Timestamp, type Transaction } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { CheckInError, runCheckIn } from "../checkIn.ts";
import { scriptedModel } from "../scriptedModel.ts";
import { claudeModel } from "./claudeModel.ts";
import { createVisitRequest, firestoreStore } from "./firestoreStore.ts";
import { take, type Bucket } from "../rateLimit.ts";
import { canTransition, isJobStatus, allowedActor } from "../jobStateMachine.ts";
import { encode } from "../geohash.ts";
import { AGENT_LIMITS, sanitizeFreeText } from "../sanitize.ts";
import type { Approval } from "../types.ts";

const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");
const REGION = "asia-south1";
const db = () => getFirestore();

type Role = "admin" | "member";

function requireAuth(request: CallableRequest<unknown>): string {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  return request.auth.uid;
}

function circleRole(request: CallableRequest<unknown>, circleId: string): Role | null {
  const circles = (request.auth?.token as Record<string, unknown> | undefined)?.nizhalCircles;
  if (!circles || typeof circles !== "object") return null;
  const role = (circles as Record<string, unknown>)[circleId];
  return role === "admin" || role === "member" ? role : null;
}

// Token bucket in rateLimits/{uid}, read and written in one transaction so
// two calls at once can't both spend the last token.
async function rateLimit(uid: string): Promise<void> {
  const ref = db().collection("rateLimits").doc(uid);
  const allowed = await db().runTransaction(async (tx: Transaction) => {
    const snap = await tx.get(ref);
    const bucket = (snap.data() as Bucket | undefined) ?? null;
    const result = take(bucket, Date.now());
    tx.set(ref, result.bucket);
    return result.allowed;
  });
  if (!allowed) throw new HttpsError("resource-exhausted", "Too many requests. Try again in a few seconds.");
}

// The key is only read when set. Until then every check-in uses the
// scripted replies, so the demo works without a key or paid usage.
function pickModel() {
  let key = "";
  try {
    key = ANTHROPIC_API_KEY.value();
  } catch {
    key = "";
  }
  return key ? claudeModel(key) : scriptedModel;
}

export const nizhalCheckIn = onCall(
  { region: REGION, enforceAppCheck: true, secrets: [ANTHROPIC_API_KEY] },
  async (request) => {
    const uid = requireAuth(request);
    const data = (request.data ?? {}) as { parentId?: unknown; message?: unknown };
    if (typeof data.parentId !== "string" || typeof data.message !== "string") {
      throw new HttpsError("invalid-argument", "parentId and message are required.");
    }
    const parent = await firestoreStore.getParent(data.parentId);
    if (!parent) throw new HttpsError("not-found", "Parent not found.");
    if (circleRole(request, parent.circleId) !== "admin") {
      throw new HttpsError("permission-denied", "Only a care circle admin can run a check-in.");
    }
    await rateLimit(uid);
    try {
      const result = await runCheckIn(
        { store: firestoreStore, model: pickModel() },
        { parentId: data.parentId, message: sanitizeFreeText(data.message, AGENT_LIMITS.checkInMessage), now: new Date() },
      );
      return { status: result.status, summary: result.summary, say: result.say, source: result.source };
    } catch (e) {
      if (e instanceof CheckInError) throw new HttpsError(e.code, e.message);
      throw e;
    }
  },
);

// One tap from a circle admin on an amber card. Approve books the visit
// with the same request shape the app uses; Not now just closes it.
export const nizhalDecideApproval = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const uid = requireAuth(request);
  const data = (request.data ?? {}) as { approvalId?: unknown; decision?: unknown };
  if (typeof data.approvalId !== "string" || (data.decision !== "approved" && data.decision !== "declined")) {
    throw new HttpsError("invalid-argument", "approvalId and decision (approved|declined) are required.");
  }
  await rateLimit(uid);
  const ref = db().collection("approvals").doc(data.approvalId);
  const approval = await db().runTransaction(async (tx: Transaction) => {
    const snap = await tx.get(ref);
    const a = snap.data() as Approval | undefined;
    if (!a) throw new HttpsError("not-found", "Approval not found.");
    if (circleRole(request, a.circleId) !== "admin") throw new HttpsError("permission-denied", "Only a care circle admin can decide.");
    if (a.status !== "pending") throw new HttpsError("failed-precondition", `Already ${a.status}.`);
    tx.update(ref, { status: data.decision, decidedBy: uid, decidedAt: Timestamp.now() });
    return a;
  });

  await firestoreStore.appendAction({
    id: `${approval.id}:${data.decision}`,
    parentId: approval.parentId,
    circleId: approval.circleId,
    at: new Date().toISOString(),
    source: "model",
    model: null,
    tool: approval.tool,
    args: approval.args,
    decision: data.decision === "approved" ? "allow" : "deny",
    reason: `Family member ${data.decision} it`,
    outcome: data.decision === "approved" ? "done" : "refused",
  });

  if (data.decision === "approved" && approval.tool === "bookCaregiverVisit") {
    await createVisitRequest(approval.parentId, approval.id, approval.args as { careType: string; hours: number; reason: string }, approval.costInr ?? 0);
  }
  return { status: data.decision };
});

// Job status moves through the state machine, in a transaction. Accepting a
// job stays with the existing acceptRequest flow, which also assigns the
// caregiver. The apps still write status directly today; switching them to
// this callable is listed in docs/nizhal/approval-needed.md.
export const transitionJob = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const uid = requireAuth(request);
  const data = (request.data ?? {}) as { requestId?: unknown; to?: unknown; reason?: unknown };
  if (typeof data.requestId !== "string" || !isJobStatus(data.to)) {
    throw new HttpsError("invalid-argument", "requestId and a valid status are required.");
  }
  const to = data.to;
  if (to === "accepted") throw new HttpsError("failed-precondition", "Use the accept flow to take a job.");
  await rateLimit(uid);

  const ref = db().collection("requests").doc(data.requestId);
  await db().runTransaction(async (tx: Transaction) => {
    const snap = await tx.get(ref);
    const job = snap.data();
    if (!job) throw new HttpsError("not-found", "Job not found.");
    const from = isJobStatus(job.status) ? job.status : "pending";
    if (!canTransition(from, to)) throw new HttpsError("failed-precondition", `Can't move a job from ${from} to ${to}.`);

    const isCaregiver = job.caregiverId === uid;
    const isOwner = job.ownerId === uid;
    if (allowedActor(to) === "caregiver" ? !isCaregiver : !(isCaregiver || isOwner)) {
      throw new HttpsError("permission-denied", "You can't make this change to this job.");
    }
    const update: Record<string, unknown> = { status: to, statusUpdatedAt: Timestamp.now() };
    if (to === "cancelled" && isCaregiver && typeof data.reason === "string") {
      update.cancellationReason = sanitizeFreeText(data.reason, AGENT_LIMITS.agentNote);
    }
    tx.update(ref, update);
    if (to === "cancelled" && from === "pending") tx.delete(db().collection("openJobs").doc(data.requestId as string));
  });
  return { status: to };
});

// Keeps caregivers/{id}.geohash in step with currentLocation, so matching
// can query a few map cells instead of every online caregiver.
export const indexCaregiverLocation = onDocumentWritten({ document: "caregivers/{caregiverId}", region: REGION }, async (event) => {
  const after = event.data?.after.data();
  if (!after) return;
  const loc = after.currentLocation;
  const hash = loc && typeof loc.latitude === "number" && typeof loc.longitude === "number" ? encode(loc.latitude, loc.longitude, 6) : null;
  if ((after.geohash ?? null) === hash) return; // nothing changed; also stops a write loop
  await event.data!.after.ref.update({ geohash: hash });
});
