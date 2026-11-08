// Security-rules tests for storage.rules, run against the local Storage
// emulator by `npm run test:rules`.
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";

const CAREGIVER = "caregiver-priya";
const OTHER = "caregiver-ravi";
const MB = 1024 * 1024;
let env;

const storage = (uid) => env.authenticatedContext(uid).storage();
const bytes = (n) => new Uint8Array(n);
const put = (uid, path, size, contentType) => uploadBytes(ref(storage(uid), path), bytes(size), { contentType });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-careconnect",
    storage: { rules: readFileSync(new URL("../storage.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 9199 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearStorage(); });

describe("caregiver verification uploads", () => {
  test("a caregiver uploads their own selfie, ID photo and intro video", async () => {
    await assertSucceeds(put(CAREGIVER, `caregivers/${CAREGIVER}/photo-1.jpeg`, 1 * MB, "image/jpeg"));
    await assertSucceeds(put(CAREGIVER, `caregivers/${CAREGIVER}/governmentProof-2.png`, 2 * MB, "image/png"));
    await assertSucceeds(put(CAREGIVER, `caregivers/${CAREGIVER}/video-3.mp4`, 20 * MB, "video/mp4"));
  });

  test("images over 5 MB and videos over 30 MB are refused", async () => {
    await assertFails(put(CAREGIVER, `caregivers/${CAREGIVER}/photo-1.jpeg`, 5 * MB + 1, "image/jpeg"));
    await assertFails(put(CAREGIVER, `caregivers/${CAREGIVER}/video-1.mp4`, 30 * MB + 1, "video/mp4"));
  });

  test("wrong content types and file names are refused", async () => {
    await assertFails(put(CAREGIVER, `caregivers/${CAREGIVER}/photo-1.jpeg`, 1000, "text/html"));
    await assertFails(put(CAREGIVER, `caregivers/${CAREGIVER}/photo-1.jpeg`, 1000, "video/mp4"));
    await assertFails(put(CAREGIVER, `caregivers/${CAREGIVER}/video-1.mp4`, 1000, "image/jpeg"));
    await assertFails(put(CAREGIVER, `caregivers/${CAREGIVER}/index.html`, 1000, "image/jpeg"));
    await assertFails(put(CAREGIVER, `caregivers/${CAREGIVER}/photo-1.svg`, 1000, "image/svg+xml"));
  });

  test("nobody can upload to, read or delete another caregiver's files", async () => {
    await assertSucceeds(put(CAREGIVER, `caregivers/${CAREGIVER}/photo-1.jpeg`, 1000, "image/jpeg"));
    await assertFails(put(OTHER, `caregivers/${CAREGIVER}/photo-2.jpeg`, 1000, "image/jpeg"));
    await assertFails(getBytes(ref(storage(OTHER), `caregivers/${CAREGIVER}/photo-1.jpeg`)));
    await assertFails(deleteObject(ref(storage(OTHER), `caregivers/${CAREGIVER}/photo-1.jpeg`)));
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), `caregivers/${CAREGIVER}/photo-1.jpeg`)));
  });

  test("a caregiver can read and delete their own files (account deletion)", async () => {
    await assertSucceeds(put(CAREGIVER, `caregivers/${CAREGIVER}/photo-1.jpeg`, 1000, "image/jpeg"));
    await assertSucceeds(getBytes(ref(storage(CAREGIVER), `caregivers/${CAREGIVER}/photo-1.jpeg`)));
    await assertSucceeds(deleteObject(ref(storage(CAREGIVER), `caregivers/${CAREGIVER}/photo-1.jpeg`)));
  });
});
