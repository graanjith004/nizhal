import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { pickCaregivers, scoreCandidate, type CaregiverCandidate } from "../../../functions/src/agent/matching.ts";

const job = { latitude: 13.0827, longitude: 80.2707 };
const near = (dLat: number) => ({ latitude: job.latitude + dLat, longitude: job.longitude });

const base: CaregiverCandidate = {
  id: "",
  location: near(0),
  careTypesOffered: ["Companion Care"],
  isOnline: true,
  verified: true,
  rating: 4,
  acceptanceRate: 0.8,
};

describe("matching", () => {
  test("closer and better rated caregivers score higher", () => {
    assert.ok(scoreCandidate({ ...base, location: near(0.005) }, job) > scoreCandidate({ ...base, location: near(0.03) }, job));
    assert.ok(scoreCandidate({ ...base, rating: 5 }, job) > scoreCandidate({ ...base, rating: 2 }, job));
  });

  test("filters out offline, wrong care type, unverified and far away", () => {
    const people: CaregiverCandidate[] = [
      { ...base, id: "ok" },
      { ...base, id: "offline", isOnline: false },
      { ...base, id: "wrong-type", careTypesOffered: ["Medication Support"] },
      { ...base, id: "unverified", verified: false },
      { ...base, id: "far", location: near(0.2) },
      { ...base, id: "no-location", location: null },
    ];
    const picked = pickCaregivers(people, { location: job, careType: "Companion Care", requiresVerification: true });
    assert.deepEqual(picked.map((c) => c.id), ["ok"]);
  });

  test("returns the best 3 in order", () => {
    const people = [0.04, 0.001, 0.02, 0.01, 0.03].map((d, i) => ({ ...base, id: `c${i}`, location: near(d) }));
    const picked = pickCaregivers(people, { location: job, careType: "Companion Care", requiresVerification: false });
    assert.deepEqual(picked.map((c) => c.id), ["c1", "c3", "c2"]);
  });
});
