// Allowed moves for a care job. Anything not listed is refused, so a job
// can't jump from pending to completed or come back from cancelled.
//
// Raanjith: this is mentor challenge C5. Swap in your own table and keep
// tests/unit/nizhal/jobStateMachine.test.ts passing.

export type JobStatus = "pending" | "accepted" | "on_the_way" | "arrived" | "in_progress" | "completed" | "cancelled";

export const JOB_STATUSES: readonly JobStatus[] = [
  "pending",
  "accepted",
  "on_the_way",
  "arrived",
  "in_progress",
  "completed",
  "cancelled",
];

const NEXT: Record<JobStatus, readonly JobStatus[]> = {
  pending: ["accepted", "cancelled"],
  accepted: ["on_the_way", "cancelled"],
  on_the_way: ["arrived", "cancelled"],
  arrived: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function isJobStatus(value: unknown): value is JobStatus {
  return typeof value === "string" && (JOB_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return NEXT[from].includes(to);
}

export function isFinal(status: JobStatus): boolean {
  return NEXT[status].length === 0;
}

// Who may make each move: the caregiver drives the visit; the family (the
// customer who booked) may only cancel.
export function allowedActor(to: JobStatus): "caregiver" | "customer_or_caregiver" {
  return to === "cancelled" ? "customer_or_caregiver" : "caregiver";
}
