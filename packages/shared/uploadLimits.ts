// Upload limits for caregiver verification files. storage.rules enforces the
// same numbers server-side; the app checks first so the caregiver sees a
// clear message instead of a generic "permission denied".
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

export function uploadTooLargeMessage(kind: "image" | "video", sizeBytes: number | null | undefined): string | null {
  if (!sizeBytes) return null; // size unknown: let the server decide
  const limit = kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (sizeBytes <= limit) return null;
  const mb = (n: number) => Math.round((n / (1024 * 1024)) * 10) / 10;
  return kind === "video"
    ? `This video is ${mb(sizeBytes)} MB; the limit is ${mb(limit)} MB. Please record a shorter video (about 30 seconds).`
    : `This photo is ${mb(sizeBytes)} MB; the limit is ${mb(limit)} MB. Please take it again or choose a smaller photo.`;
}
