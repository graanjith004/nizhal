import type { GeoPoint } from "./types";

// Haversine great-circle distance in kilometers. Good enough for "X km
// away" on a job card -- doesn't account for actual roads/traffic, which
// would need a real directions API call (costs money, needs network) per
// card on every list render. A rough straight-line distance is what every
// partner app shows before you actually start navigating, too.
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

// Rough ETA: assumes 25 km/h average urban travel speed. A placeholder
// like distanceKm() above -- a real ETA needs a directions/routing API.
export function estimateEtaMinutes(km: number): number {
  const AVG_SPEED_KMH = 25;
  return Math.max(1, Math.round((km / AVG_SPEED_KMH) * 60));
}
