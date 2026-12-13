import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { topK } from "../../../functions/src/agent/topK.ts";

describe("topK", () => {
  test("returns the k highest, best first", () => {
    assert.deepEqual(topK([5, 1, 9, 3, 7, 8], 3, (x) => x), [9, 8, 7]);
  });

  test("fewer items than k returns them all sorted", () => {
    assert.deepEqual(topK([2, 1], 3, (x) => x), [2, 1]);
  });

  test("k of zero returns nothing and NaN scores are skipped", () => {
    assert.deepEqual(topK([1, 2], 0, (x) => x), []);
    assert.deepEqual(topK([1, Number.NaN, 3], 2, (x) => x), [3, 1]);
  });

  test("matches a full sort on random data", () => {
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const data = Array.from({ length: 500 }, () => Math.round(rand() * 10_000));
    const expected = [...data].sort((a, b) => b - a).slice(0, 10);
    assert.deepEqual(topK(data, 10, (x) => x), expected);
  });
});
