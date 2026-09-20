export const HOURLY_RATES: Record<string, number> = {
  "Companion Care": 120,
  "Medication Support": 150,
  "Appointment Support": 170,
};

export const CARE_TYPE_DESCRIPTIONS: Record<string, string> = {
  "Companion Care": "Friendly visits, conversation, light help around the house",
  "Medication Support": "Reminders and help administering prescribed medication",
  "Appointment Support": "Accompaniment to and from doctor visits and errands",
};

export const DURATION_CONFIG: Record<string, { hoursPerUnit: number; discount: number }> = {
  Hours: { hoursPerUnit: 1, discount: 0 },
  Days: { hoursPerUnit: 24, discount: 0.5 },
  Weeks: { hoursPerUnit: 24 * 7, discount: 0.6 },
  Months: { hoursPerUnit: 24 * 30, discount: 0.7 },
};

export function calculateEstimate(careType: string, durationType: string, durationValue: string) {
  const hourlyRate = HOURLY_RATES[careType] ?? 0;
  const config = DURATION_CONFIG[durationType] ?? DURATION_CONFIG.Hours;
  const units = parseFloat(durationValue) || 0;

  const fullPrice = hourlyRate * config.hoursPerUnit * units;
  const discountedPrice = fullPrice * (1 - config.discount);

  return {
    estimatedCustomerCost: Math.round(discountedPrice),
    fullPrice: Math.round(fullPrice),
    savings: Math.round(fullPrice - discountedPrice),
    discountPercent: config.discount * 100,
  };
}