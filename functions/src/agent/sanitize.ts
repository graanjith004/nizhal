// Mirrors sanitizeFreeText and the Nizhal FIELD_LIMITS in
// packages/shared/validation.ts (functions deploy separately).
// tests/unit/nizhal/sanitize.test.ts fails if they drift apart.

export const AGENT_LIMITS = {
  checkInMessage: 1000,
  agentNote: 280,
  carePlanChange: 300,
  name: 80,
} as const;

export function sanitizeFreeText(input: string, maxLength: number): string {
  return input.replace(/[<>]/g, "").trim().slice(0, maxLength);
}
