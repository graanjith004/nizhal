// Pick the best few online caregivers for a new job.
// 1) query only the job's geohash cell and its 8 neighbours (adapter side)
// 2) keep caregivers who offer the care type, are online and verified when required
// 3) score: closer 60%, rating 30%, acceptance rate 10%; keep the top 3

import { distanceKm, type LatLng } from "./geo.ts";
import { topK } from "./topK.ts";

export type CaregiverCandidate = {
  id: string;
  location: LatLng | null;
  careTypesOffered: string[];
  isOnline: boolean;
  verified: boolean;
  rating: number | null; // 0-5
  acceptanceRate: number | null; // 0-1
};

export const MATCH_RADIUS_KM = 5;
export const MATCH_COUNT = 3;

export function scoreCandidate(c: CaregiverCandidate, job: LatLng): number {
  if (!c.location) return Number.NaN;
  const km = distanceKm(c.location, job);
  const closeness = Math.max(0, 1 - km / MATCH_RADIUS_KM);
  const rating = Math.min(5, Math.max(0, c.rating ?? 3.5)) / 5;
  const acceptance = Math.min(1, Math.max(0, c.acceptanceRate ?? 0.5));
  return 0.6 * closeness + 0.3 * rating + 0.1 * acceptance;
}

export function pickCaregivers(
  candidates: CaregiverCandidate[],
  job: { location: LatLng; careType: string; requiresVerification: boolean },
  count = MATCH_COUNT,
): CaregiverCandidate[] {
  const eligible = candidates.filter(
    (c) =>
      c.isOnline &&
      c.careTypesOffered.includes(job.careType) &&
      (!job.requiresVerification || c.verified) &&
      c.location !== null &&
      distanceKm(c.location, job.location) <= MATCH_RADIUS_KM,
  );
  return topK(eligible, count, (c) => scoreCandidate(c, job.location));
}
