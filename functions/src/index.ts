import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { caregiversToNotify } from "./agent/firebase/matchingTrigger.ts";
import { sendPush } from "./agent/firebase/push.ts";
import { CARE_TYPES_REQUIRING_VERIFICATION } from "./agent/pricing.ts";

// Nizhal care agent (docs/nizhal/README.md).
export { nizhalCheckIn, nizhalDecideApproval, transitionJob, indexCaregiverLocation } from "./agent/firebase/callables.ts";

initializeApp();
const db = getFirestore();
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  sound: "default";
  data: Record<string, string>;
};

async function sendExpoPushMessages(messages: ExpoMessage[]) {
  for (let offset = 0; offset < messages.length; offset += 100) {
    const chunk = messages.slice(offset, offset + 100);
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(chunk),
    });
    if (!response.ok) {
      throw new Error(`Expo Push API returned ${response.status}: ${await response.text()}`);
    }
  }
}

export const savePushToken = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to register push notifications.");

  const role: unknown = request.data?.role;
  const token: unknown = request.data?.token;
  if ((role !== "customer" && role !== "caregiver") || typeof token !== "string" || !token.startsWith("ExponentPushToken[")) {
    throw new HttpsError("invalid-argument", "A valid role and Expo push token are required.");
  }

  const profileCollection = role === "customer" ? "users" : "caregivers";
  const profile = db.collection(profileCollection).doc(request.auth.uid);
  const snapshot = await profile.get();
  if (!snapshot.exists) throw new HttpsError("failed-precondition", "The account profile does not exist.");
  await profile.update({ expoPushToken: token });
  return { saved: true };
});

// Nearby, best-matched caregivers only (geohash cells + top 3), see
// agent/firebase/matchingTrigger.ts. Falls back to every online caregiver
// who offers the care type when no one has a location index yet.
export const notifyOnlineCaregiversOfNewRequest = onDocumentCreated("requests/{requestId}", async (event) => {
  const request = event.data?.data();
  if (!request || typeof request.careType !== "string") return;

  const location = request.location && typeof request.location.latitude === "number" && typeof request.location.longitude === "number"
    ? { latitude: request.location.latitude, longitude: request.location.longitude }
    : null;
  const targets = await caregiversToNotify({
    careType: request.careType,
    location,
    requiresVerification: CARE_TYPES_REQUIRING_VERIFICATION.includes(request.careType),
  });
  await sendPush(targets, {
    title: "New job available",
    body: `A new ${request.careType} job is available. Open CareConnect to view details.`,
    data: { requestId: event.params.requestId, type: "new_job_available" },
  });
});

export const notifyCustomerOfStatusChange = onDocumentUpdated("requests/{requestId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.status === after.status || typeof after.ownerId !== "string") return;

  const customer = await db.collection("users").doc(after.ownerId).get();
  const token = customer.data()?.expoPushToken;
  if (typeof token !== "string") return;

  await sendExpoPushMessages([{
    to: token,
    title: "Job status changed",
    body: `Your care request is now ${String(after.status).replaceAll("_", " ")}.`,
    sound: "default",
    data: { requestId: event.params.requestId, status: String(after.status), type: "job_status_changed" },
  }]);
});
