// Expo push for the agent's alerts. Same API and chunking as the helper in
// functions/src/index.ts; tokens Expo reports as DeviceNotRegistered are
// removed so dead phones stop being tried.

import { FieldValue, getFirestore } from "firebase-admin/firestore";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export type PushTarget = { uid: string; collection: "users" | "caregivers"; token: string };
export type PushMessage = { title: string; body: string; data: Record<string, string>; priority?: "high" | "normal" };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function sendPush(targets: PushTarget[], message: PushMessage): Promise<void> {
  const valid = targets.filter((t) => t.token.startsWith("ExponentPushToken["));
  for (let offset = 0; offset < valid.length; offset += 100) {
    const chunk = valid.slice(offset, offset + 100);
    const body = JSON.stringify(chunk.map((t) => ({ to: t.token, sound: "default", priority: message.priority ?? "high", title: message.title, body: message.body, data: message.data })));
    let tickets: { status: string; details?: { error?: string } }[] = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(EXPO_PUSH_URL, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body });
      if (res.ok) {
        tickets = ((await res.json()) as { data?: typeof tickets }).data ?? [];
        break;
      }
      if (attempt === 2) throw new Error(`Expo Push API returned ${res.status}`);
      await sleep(500 * 2 ** attempt);
    }
    const dead = chunk.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered");
    await Promise.all(dead.map((t) => getFirestore().collection(t.collection).doc(t.uid).update({ expoPushToken: FieldValue.delete() })));
  }
}

export async function familyTargets(circleId: string): Promise<PushTarget[]> {
  const db = getFirestore();
  const circle = await db.collection("careCircles").doc(circleId).get();
  const uids: string[] = Array.isArray(circle.data()?.memberUids) ? circle.data()?.memberUids : [];
  const profiles = await Promise.all(uids.map((uid) => db.collection("users").doc(uid).get()));
  return profiles.flatMap((p) => {
    const token = p.data()?.expoPushToken;
    return typeof token === "string" ? [{ uid: p.id, collection: "users" as const, token }] : [];
  });
}
