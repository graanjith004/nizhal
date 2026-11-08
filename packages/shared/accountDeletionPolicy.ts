export type CustomerRequestCleanupAction = "delete" | "anonymize" | "skip";

export function customerRequestCleanupAction(
  status: string,
  caregiverId: string | null | undefined,
): CustomerRequestCleanupAction {
  if (status === "completed" || (status === "cancelled" && Boolean(caregiverId))) {
    return "anonymize";
  }
  if (status === "cancelled") return "delete";
  return "skip";
}
