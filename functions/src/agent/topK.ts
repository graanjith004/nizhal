// Keep the k highest-scoring items with a min-heap of size k: the weakest of
// the current best sits on top and is the one pushed out. O(n log k).
//
// Raanjith: this is mentor challenge C3. Swap in your own heap and keep
// tests/unit/nizhal/topK.test.ts passing.

export function topK<T>(items: Iterable<T>, k: number, score: (item: T) => number): T[] {
  if (k <= 0) return [];
  const heap: { item: T; s: number }[] = [];

  const up = (i: number) => {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].s <= heap[i].s) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const down = (i: number) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < heap.length && heap[l].s < heap[m].s) m = l;
      if (r < heap.length && heap[r].s < heap[m].s) m = r;
      if (m === i) break;
      [heap[m], heap[i]] = [heap[i], heap[m]];
      i = m;
    }
  };

  for (const item of items) {
    const s = score(item);
    if (!Number.isFinite(s)) continue;
    if (heap.length < k) {
      heap.push({ item, s });
      up(heap.length - 1);
    } else if (s > heap[0].s) {
      heap[0] = { item, s };
      down(0);
    }
  }
  return heap.sort((a, b) => b.s - a.s).map((e) => e.item);
}
