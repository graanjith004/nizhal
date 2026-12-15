// Geohash: a short string for a grid cell on the map. Nearby points share a
// prefix, so "caregivers near this job" becomes "caregivers in this cell or
// the 8 around it", a cheap indexed query instead of reading every caregiver.
//
// Raanjith: this is mentor challenge C2. Swap in your own `neighbours` and
// keep tests/unit/nizhal/geohash.test.ts passing.

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

export function encode(lat: number, lng: number, precision = 6): string {
  let latLo = -90, latHi = 90, lngLo = -180, lngHi = 180;
  let hash = "";
  let bits = 0, value = 0, evenBit = true;
  while (hash.length < precision) {
    if (evenBit) {
      const mid = (lngLo + lngHi) / 2;
      if (lng >= mid) { value = value * 2 + 1; lngLo = mid; } else { value *= 2; lngHi = mid; }
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) { value = value * 2 + 1; latLo = mid; } else { value *= 2; latHi = mid; }
    }
    evenBit = !evenBit;
    if (++bits === 5) { hash += BASE32[value]; bits = 0; value = 0; }
  }
  return hash;
}

export function decodeBounds(hash: string): { latLo: number; latHi: number; lngLo: number; lngHi: number } {
  let latLo = -90, latHi = 90, lngLo = -180, lngHi = 180;
  let evenBit = true;
  for (const ch of hash) {
    const idx = BASE32.indexOf(ch);
    if (idx < 0) throw new Error(`Invalid geohash character: ${ch}`);
    for (let bit = 4; bit >= 0; bit--) {
      const on = ((idx >> bit) & 1) === 1;
      if (evenBit) {
        const mid = (lngLo + lngHi) / 2;
        if (on) lngLo = mid; else lngHi = mid;
      } else {
        const mid = (latLo + latHi) / 2;
        if (on) latLo = mid; else latHi = mid;
      }
      evenBit = !evenBit;
    }
  }
  return { latLo, latHi, lngLo, lngHi };
}

// The cell itself plus the 8 cells around it (fewer at the poles).
export function neighbours(hash: string): string[] {
  const b = decodeBounds(hash);
  const latStep = b.latHi - b.latLo;
  const lngStep = b.lngHi - b.lngLo;
  const lat = (b.latLo + b.latHi) / 2;
  const lng = (b.lngLo + b.lngHi) / 2;
  const cells = new Set<string>();
  for (const dLat of [-1, 0, 1]) {
    for (const dLng of [-1, 0, 1]) {
      const nLat = lat + dLat * latStep;
      if (nLat > 90 || nLat < -90) continue;
      let nLng = lng + dLng * lngStep;
      if (nLng > 180) nLng -= 360;
      if (nLng < -180) nLng += 360;
      cells.add(encode(nLat, nLng, hash.length));
    }
  }
  return [...cells];
}
