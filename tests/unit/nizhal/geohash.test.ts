import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { decodeBounds, encode, neighbours } from "../../../functions/src/agent/geohash.ts";

describe("geohash", () => {
  test("encodes known points", () => {
    // Reference values from the public geohash algorithm.
    assert.equal(encode(57.64911, 10.40744, 11), "u4pruydqqvj");
    assert.equal(encode(57.64911, 10.40744, 6), "u4pruy");
  });

  test("a point sits inside its own cell", () => {
    const b = decodeBounds(encode(13.0827, 80.2707, 6));
    assert.ok(13.0827 >= b.latLo && 13.0827 <= b.latHi);
    assert.ok(80.2707 >= b.lngLo && 80.2707 <= b.lngHi);
  });

  test("neighbours returns the cell and the 8 around it", () => {
    const hash = encode(13.0827, 80.2707, 6); // Chennai
    const n = neighbours(hash);
    assert.equal(n.length, 9);
    assert.ok(n.includes(hash));
    assert.equal(new Set(n).size, 9);
    // Every neighbour is exactly one cell step away in latitude and/or longitude.
    const c = decodeBounds(hash);
    const latStep = c.latHi - c.latLo, lngStep = c.lngHi - c.lngLo;
    for (const cell of n) {
      const b = decodeBounds(cell);
      const dLat = Math.round((b.latLo - c.latLo) / latStep);
      const dLng = Math.round((b.lngLo - c.lngLo) / lngStep);
      assert.ok(Math.abs(dLat) <= 1 && Math.abs(dLng) <= 1, `${cell} is not adjacent`);
    }
  });

  test("a point just across a cell edge lands in a neighbour", () => {
    const hash = encode(13.0827, 80.2707, 6);
    const b = decodeBounds(hash);
    const across = encode(b.latHi + 0.0001, 80.2707, 6);
    assert.notEqual(across, hash);
    assert.ok(neighbours(hash).includes(across));
  });

  test("wraps across the date line", () => {
    const n = neighbours(encode(0, 179.999, 5));
    assert.ok(n.some((c) => decodeBounds(c).lngLo < 0));
  });
});
