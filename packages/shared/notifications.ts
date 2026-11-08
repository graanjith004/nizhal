import { getApp } from "firebase/app";
import { getFunctions, httpsCallable } from "firebase/functions";

export type PushTokenRole = "customer" | "caregiver";

// Writes through an authenticated callable because the Firestore rules keep
// customer profile fields closed to client additions. The server verifies
// the caller's uid and updates users/{uid} or caregivers/{uid} with Admin SDK.
export async function savePushToken(role: PushTokenRole, token: string): Promise<void> {
  const saveToken = httpsCallable<{ role: PushTokenRole; token: string }, { saved: true }>(
    getFunctions(getApp()),
    "savePushToken",
  );
  await saveToken({ role, token });
}
