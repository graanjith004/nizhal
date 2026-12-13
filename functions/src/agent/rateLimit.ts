// Token bucket: each user has `capacity` tokens; each call spends one; the
// bucket refills at `refillPerMinute`. Pure maths here; the Firestore adapter
// runs it inside a transaction on rateLimits/{uid}.
//
// Raanjith: this is mentor challenge C1. Swap in your own `take` and keep
// tests/unit/nizhal/rateLimit.test.ts passing.

export type Bucket = { tokens: number; updatedAtMs: number };

export const DEFAULT_LIMIT = { capacity: 10, refillPerMinute: 10 };

export function take(
  bucket: Bucket | null,
  nowMs: number,
  limit: { capacity: number; refillPerMinute: number } = DEFAULT_LIMIT,
): { allowed: boolean; bucket: Bucket; retryAfterMs: number } {
  const start = bucket ?? { tokens: limit.capacity, updatedAtMs: nowMs };
  const elapsed = Math.max(0, nowMs - start.updatedAtMs);
  const refilled = Math.min(limit.capacity, start.tokens + (elapsed / 60_000) * limit.refillPerMinute);
  if (refilled >= 1) {
    return { allowed: true, bucket: { tokens: refilled - 1, updatedAtMs: nowMs }, retryAfterMs: 0 };
  }
  const retryAfterMs = Math.ceil(((1 - refilled) / limit.refillPerMinute) * 60_000);
  return { allowed: false, bucket: { tokens: refilled, updatedAtMs: nowMs }, retryAfterMs };
}
