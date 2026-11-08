// Customer-facing booking timeline (request detail screen). Pure, so it is
// unit-tested in tests/unit/statusTimeline.test.ts.
export const TIMELINE_STEPS = [
  { status: "pending", label: "Booked", hint: "We're finding a caregiver near you." },
  { status: "accepted", label: "Accepted", hint: "A caregiver has accepted your request." },
  { status: "on_the_way", label: "On the way", hint: "Your caregiver is travelling to you." },
  { status: "arrived", label: "Arrived", hint: "Your caregiver has arrived." },
  { status: "in_progress", label: "In progress", hint: "Care is underway." },
  { status: "completed", label: "Completed", hint: "Care is complete. Please rate your caregiver." },
] as const;

export type TimelineStepState = "done" | "current" | "upcoming";

export function timelineSteps(status: string): { label: string; hint: string; state: TimelineStepState }[] | null {
  if (status === "cancelled") return null;
  const index = TIMELINE_STEPS.findIndex((step) => step.status === status);
  const current = index === -1 ? 0 : index;
  return TIMELINE_STEPS.map((step, i) => ({
    label: step.label,
    hint: step.hint,
    state: i < current || status === "completed" ? "done" : i === current ? "current" : "upcoming",
  }));
}
