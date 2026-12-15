// Shared input validation/sanitization rules for free-text and numeric
// fields across the app(s). Centralized here (not per-screen) because the
// same rules need to apply everywhere a value like this is entered AND
// everywhere it's written to Firestore — a check only at one entry point is
// exactly how "validated in the UI but stored raw" bugs happen. The planned
// caregiver/admin app (see project roadmap) will need these same rules for
// its own free-text fields, which is the other reason this lives in the
// shared package rather than being duplicated per screen.

// Strips angle brackets and trims/caps length. This does not claim today's
// React Native <Text> rendering is exploitable — it never parses this as
// HTML/DOM, so there is no XSS execution path on-device today. It matters
// for two other reasons: (1) this data drives real-world caregiver dispatch
// to a physical address, so garbage/markup characters are a data-integrity
// and safety concern on their own; (2) the planned admin/caregiver web app
// will read this same Firestore data, and raw HTML stored today becomes a
// real stored-XSS risk the moment a future screen renders it without
// escaping — sanitizing at the point of entry means that future screen
// doesn't have to remember to do it.
export function sanitizeFreeText(input: string, maxLength: number): string {
  return input.replace(/[<>]/g, "").trim().slice(0, maxLength);
}

export const FIELD_LIMITS = {
  name: 80,
  address: 300,
  area: 60,
  notes: 500,
  addressLabel: 40,
  // Nizhal care agent (see docs/nizhal/README.md)
  checkInMessage: 1000,
  agentNote: 280,
  carePlanChange: 300,
} as const;

// Duration value must be a whole number of hours/days/weeks/months between 1
// and 999 — rejects empty, non-numeric, zero, negative, decimal, and
// absurdly large values (which would otherwise silently produce a zero,
// negative, or nonsensical price from calculateEstimate).
export function isValidDurationValue(value: string): boolean {
  if (!/^\d+$/.test(value.trim())) return false;
  const n = Number(value);
  return n >= 1 && n <= 999;
}
