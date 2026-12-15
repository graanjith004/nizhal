// Visit price for a booking the agent proposes. Cloud Functions are deployed
// on their own and can't import packages/shared, so this mirrors the hourly
// part of calculateEstimate() in packages/shared/pricing.ts.
// tests/unit/nizhal/pricing.test.ts fails if the two ever drift apart.

export const VISIT_PACKAGE = { hours: 4, price: 300 };
export const VISIT_EXTRA_HOUR_RATE = 80;

export function visitPriceInr(hours: number): number {
  const h = Number.isFinite(hours) && hours > 0 ? hours : 0;
  if (h <= VISIT_PACKAGE.hours) return VISIT_PACKAGE.price;
  return VISIT_PACKAGE.price + Math.round((h - VISIT_PACKAGE.hours) * VISIT_EXTRA_HOUR_RATE);
}

// Mirrors CARE_TYPES_REQUIRING_VERIFICATION in packages/shared/pricing.ts.
export const CARE_TYPES_REQUIRING_VERIFICATION = ["Companion Care"];
