import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { take } from "../../../functions/src/agent/rateLimit.ts";

describe("rateLimit token bucket", () => {
  test("a new user can make 10 calls, then the 11th waits", () => {
    let bucket = null;
    for (let i = 0; i < 10; i++) {
      const r = take(bucket, 0);
      assert.equal(r.allowed, true, `call ${i + 1}`);
      bucket = r.bucket;
    }
    const r = take(bucket, 0);
    assert.equal(r.allowed, false);
    assert.equal(r.retryAfterMs, 6000);
  });

  test("refills at 10 per minute", () => {
    const empty = { tokens: 0, updatedAtMs: 0 };
    assert.equal(take(empty, 5_999).allowed, false);
    assert.equal(take(empty, 6_000).allowed, true);
  });

  test("never refills past capacity", () => {
    const r = take({ tokens: 3, updatedAtMs: 0 }, 3_600_000);
    assert.equal(r.bucket.tokens, 9);
  });

  test("a clock going backwards doesn't add tokens", () => {
    const r = take({ tokens: 0, updatedAtMs: 10_000 }, 0);
    assert.equal(r.allowed, false);
  });
});
