// Finds who to tell about a new job: caregivers in the job's geohash cell
// and the 8 around it, filtered and ranked by matching.ts, top 3 notified.
// Falls back to the old "every online caregiver" read when no caregiver has
// a geohash yet (before indexCaregiverLocation has run on them).

import { getFirestore } from "firebase-admin/firestore";
import { encode, neighbours } from "../geohash.ts";
import { pickCaregivers, type CaregiverCandidate } from "../matching.ts";
import type { PushTarget } from "./push.ts";

type Doc = { id: string; data(): Record<string, unknown> };

type Candidate = CaregiverCandidate & { token: string | null };

function toCandidate(d: Doc): Candidate {
  const x = d.data();
  const loc = x.currentLocation as { latitude?: unknown; longitude?: unknown } | null | undefined;
  return {
    id: d.id,
    location: loc && typeof loc.latitude === "number" && typeof loc.longitude === "number" ? { latitude: loc.latitude, longitude: loc.longitude } : null,
    careTypesOffered: Array.isArray(x.careTypesOffered) ? (x.careTypesOffered as string[]) : [],
    isOnline: x.isOnline === true,
    verified: x.verificationStatus === "verified",
    rating: typeof x.rating === "number" ? x.rating : null,
    acceptanceRate: typeof x.acceptanceRate === "number" ? x.acceptanceRate : null,
    token: typeof x.expoPushToken === "string" ? x.expoPushToken : null,
  };
}

export async function caregiversToNotify(job: {
  careType: string;
  location: { latitude: number; longitude: number } | null;
  requiresVerification: boolean;
}): Promise<PushTarget[]> {
  const db = getFirestore();
  const toTargets = (list: Candidate[]) =>
    list.flatMap((c) => (c.token ? [{ uid: c.id, collection: "caregivers" as const, token: c.token }] : []));

  if (job.location) {
    const cells = neighbours(encode(job.location.latitude, job.location.longitude, 6));
    const snap = await db.collection("caregivers").where("isOnline", "==", true).where("geohash", "in", cells).get();
    const nearby: Candidate[] = snap.docs.map((d: Doc) => toCandidate(d));
    if (nearby.length > 0) {
      const best = pickCaregivers(nearby, { location: job.location, careType: job.careType, requiresVerification: job.requiresVerification });
      return toTargets(best.map((b) => nearby.find((n) => n.id === b.id)!));
    }
  }

  // Fallback: same as before this change.
  const all: Candidate[] = (await db.collection("caregivers").where("isOnline", "==", true).get()).docs.map((d: Doc) => toCandidate(d));
  const offering = all.filter((c) => c.careTypesOffered.includes(job.careType) && (!job.requiresVerification || c.verified));
  if (job.location) {
    const best = pickCaregivers(offering, { location: job.location, careType: job.careType, requiresVerification: job.requiresVerification });
    if (best.length > 0) return toTargets(best.map((b) => offering.find((n) => n.id === b.id)!));
  }
  return toTargets(offering);
}
