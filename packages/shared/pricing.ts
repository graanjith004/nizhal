export const HOURLY_RATES: Record<string, number> = {
  "Companion Care": 120,
  "Medication Support": 150,
  "Appointment Support": 170,
};

export const CARE_TYPE_DESCRIPTIONS: Record<string, string> = {
  "Companion Care": "Someone to be with them at home: company, conversation and light help",
  "Medication Support": "A trained carer to give medicines on time and keep a check on health",
  "Appointment Support": "Someone to take them to the doctor: travel, queues and paperwork handled",
};

// Care types where the caregiver is alone with the person in their home.
// acceptRequest refuses these jobs unless the caregiver's profile is
// "verified", so the safety promise below is enforced, not just displayed.
// Verification is a manual review today (see Caregiver.verificationStatus):
// whoever approves a caregiver must check ID + police verification first.
export const CARE_TYPES_REQUIRING_VERIFICATION = ["Companion Care"];

// Customer-facing safety promise, shown on Book/Edit under the description.
export const CARE_TYPE_SAFETY_ASSURANCE: Record<string, string> = {
  "Companion Care": "🛡️ Safe & trusted: every companion submits a photo, intro video and government ID, and only caregivers our team has approved can accept bookings.",
};

// Caregiver-facing view of each care type, shown in the Provider app so a
// caregiver knows what the role is, what they'd actually do on a job, and
// who it's meant for before they sign up to offer it. CARE_TYPE_DESCRIPTIONS
// above is the customer-facing one-liner.
//
// Companion Care is deliberately home-based and Appointment Support is
// deliberately outside-the-home, so the two never overlap -- keep it that
// way when editing duties.
export const CAREGIVER_ROLE_DETAILS: Record<string, { tagline: string; role: string; duties: string[]; requirement: string }> = {
  "Companion Care": {
    tagline: "Be with them at home",
    role: "Be a friendly companion who keeps the person company at home and helps with everyday needs.",
    duties: [
      "Spend time talking, reading, playing games or watching TV together",
      "Help with light tasks like serving meals, tidying up and moving around safely",
      "Go for a short walk nearby if they're able to",
      "Keep an eye on their wellbeing and update the family if something seems wrong",
    ],
    requirement: "No medical qualification needed. Great for students: while they rest, you can study or do your own work nearby. Your details will be carefully reviewed by our team. Mandatory: submit your photo, 1-minute video, and government ID/Aadhaar document during sign-up.",
  },
  "Medication Support": {
    tagline: "Give their medicines on time",
    role: "Nursing-style support to make sure the patient takes prescribed medicines correctly.",
    duties: [
      "Give medicines on time as per the doctor's prescription",
      "Check vitals like blood pressure, sugar levels and temperature",
      "Track doses taken and watch for side effects or missed doses",
      "Report any health changes to the family or doctor",
    ],
    requirement: "Must be a nursing/medical graduate or have proven experience in the medical field.",
  },
  "Appointment Support": {
    tagline: "Take them to the doctor",
    role: "Act as a trusted friend who takes care of the person's doctor appointments from start to finish.",
    duties: [
      "Pick them up and travel with them to and from the appointment",
      "Handle registration, queues, payments and paperwork at the hospital",
      "Sit with them during the consultation and note down the doctor's advice",
      "Help collect medicines and test reports, and share updates with the family",
    ],
    requirement: "No medical qualification needed. You should be organised, punctual and good with people.",
  },
};

export const DURATION_CONFIG: Record<string, { hoursPerUnit: number; discount: number }> = {
  Hours: { hoursPerUnit: 1, discount: 0 },
  Days: { hoursPerUnit: 24, discount: 0.5 },
  Weeks: { hoursPerUnit: 24 * 7, discount: 0.6 },
  Months: { hoursPerUnit: 24 * 30, discount: 0.7 },
};

// Hourly bookings: a 4-hour package at a fixed price, then a flat rate for
// each extra hour. Applies to every care type.
export const HOURS_PACKAGE = { hours: 4, price: 300 };
export const EXTRA_HOUR_RATE = 80;

// Cost of extra hours added to a booking after it was placed (during or
// after the job). Added on top of the original booking's price.
export function calculateExtensionCost(extraHours: number): number {
  return Math.round(extraHours * EXTRA_HOUR_RATE);
}

export function calculateEstimate(careType: string, durationType: string, durationValue: string) {
  if (durationType === "Hours") {
    const hours = parseFloat(durationValue) || 0;
    const price = hours <= HOURS_PACKAGE.hours
      ? HOURS_PACKAGE.price
      : HOURS_PACKAGE.price + calculateExtensionCost(hours - HOURS_PACKAGE.hours);
    return { estimatedCustomerCost: price, fullPrice: price, savings: 0, discountPercent: 0 };
  }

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

// What the caregiver keeps of the customer's price. During early access
// CareConnect charges no commission or platform fee (see docs/launch/terms.md),
// so this is 1. If a fee is introduced, change this AND the terms, and give
// users the 30 days' in-app notice the terms promise.
export const CAREGIVER_EARNINGS_RATE = 1;

export function calculateCaregiverEarnings(estimatedCustomerCost: number): number {
  return Math.round(estimatedCustomerCost * CAREGIVER_EARNINGS_RATE);
}

// ---- Price breakdown shown on the customer confirm screen ----

export type PriceLine = { label: string; amount: number; kind: "charge" | "discount" };

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

// Singular/plural for a duration unit, e.g. ("Days", 1) -> "1 day".
export function formatDuration(durationType: string, durationValue: string | number): string {
  const n = Number(durationValue) || 0;
  const unit = (durationType || "").toLowerCase().replace(/s$/, "");
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

// The lines shown on the confirm screen so the customer sees exactly how the
// estimate is built (rate x duration, discount, total). Mirrors
// calculateEstimate() in pricing.ts; the total is its estimatedCustomerCost.
export function priceBreakdown(careType: string, durationType: string, durationValue: string) {
  const estimate = calculateEstimate(careType, durationType, durationValue);
  const lines: PriceLine[] = [];

  if (durationType === "Hours") {
    const hours = Number(durationValue) || 0;
    lines.push({ label: `Up to ${HOURS_PACKAGE.hours} hours (package)`, amount: HOURS_PACKAGE.price, kind: "charge" });
    const extra = Math.max(0, hours - HOURS_PACKAGE.hours);
    if (extra > 0) {
      lines.push({
        label: `${formatDuration("Hours", extra)} extra × ${rupees(EXTRA_HOUR_RATE)}`,
        amount: Math.round(extra * EXTRA_HOUR_RATE),
        kind: "charge",
      });
    }
  } else {
    const rate = HOURLY_RATES[careType] ?? 0;
    const config = DURATION_CONFIG[durationType] ?? DURATION_CONFIG.Hours;
    lines.push({
      label: `${rupees(rate)}/hour × ${config.hoursPerUnit} h × ${formatDuration(durationType, durationValue)}`,
      amount: estimate.fullPrice,
      kind: "charge",
    });
    if (estimate.savings > 0) {
      lines.push({ label: `Longer-booking discount (${estimate.discountPercent}%)`, amount: estimate.savings, kind: "discount" });
    }
  }

  return { lines, total: estimate.estimatedCustomerCost };
}
