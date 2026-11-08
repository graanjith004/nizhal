import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";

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

export const notifyOnlineCaregiversOfNewRequest = onDocumentCreated("requests/{requestId}", async (event) => {
  const request = event.data?.data();
  if (!request || typeof request.careType !== "string") return;

  const caregivers = await db.collection("caregivers").where("isOnline", "==", true).get();
  const messages: ExpoMessage[] = caregivers.docs.flatMap((caregiver) => {
    const data = caregiver.data();
    const token = data.expoPushToken;
    if (typeof token !== "string" || !Array.isArray(data.careTypesOffered) || !data.careTypesOffered.includes(request.careType)) {
      return [];
    }
    return [{
      to: token,
      title: "New job available",
      body: `A new ${request.careType} job is available. Open CareConnect to view details.`,
      sound: "default",
      data: { requestId: event.params.requestId, type: "new_job_available" },
    }];
  });
  await sendExpoPushMessages(messages);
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
