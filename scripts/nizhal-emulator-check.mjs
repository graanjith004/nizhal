// End-to-end check of Nizhal on the local Firebase emulators. No cloud, no
// keys, nothing deployed. It builds the functions, then:
//
//   npm run nizhal:check
//
// which runs this file inside
//   firebase emulators:exec --only auth,functions,firestore --project demo-careconnect
//
// It seeds a demo family, signs in as the circle admin through the real
// client SDK (so firestore.rules apply to every read), and calls the real
// callables: a calm check-in, a fall in Tamil, then approving a carer visit.
import { createRequire } from "node:module";
import { strict as assert } from "node:assert";

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error("Run this through `npm run nizhal:check`, so it only ever talks to the emulators.");
  process.exit(1);
}

const PROJECT = "demo-careconnect";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp: initAdmin } = require("firebase-admin/app");
const { getAuth: adminAuth } = require("firebase-admin/auth");
const { getFirestore: adminDb, Timestamp } = require("firebase-admin/firestore");
const { initializeApp } = await import("firebase/app");
const { getAuth, connectAuthEmulator, signInWithCustomToken } = await import("firebase/auth");
const { getFirestore, connectFirestoreEmulator, doc, getDoc, collection, query, where, getDocs } = await import("firebase/firestore");

initAdmin({ projectId: PROJECT });
const adb = adminDb();
const OWNER = "nizhal-family-admin";
const CIRCLE = "circle-demo";
const PARENT = "parent-demo";

// 1. Seed the family (server side, like scripts/seed-nizhal-demo.mjs).
await adb.doc(`users/${OWNER}`).set({ name: "Ravi", phone: "+910000000000", role: "customer" });
await adb.doc(`careCircles/${CIRCLE}`).set({ ownerUid: OWNER, memberUids: [OWNER], name: "Demo family" });
await adb.doc(`parents/${PARENT}`).set({
  circleId: CIRCLE, firstName: "Amma", language: "ta", timezone: "Asia/Kolkata",
  area: "Adyar", address: "Demo address, Adyar, Chennai", location: { latitude: 13.0067, longitude: 80.2575 },
});
await adb.doc(`carePlans/${PARENT}`).set({
  circleId: CIRCLE,
  allowedTools: ["logCheckIn", "remindMedicine", "scheduleCallback", "escalateToFamily", "bookCaregiverVisit", "updateCarePlan"],
  spendingLimitInr: 300, quietHours: { start: "21:00", end: "07:00" }, timezone: "Asia/Kolkata",
  medicines: [{ name: "Metformin", time: "08:00" }],
});
await adminAuth().createUser({ uid: OWNER, email: "family@example.com" }).catch(() => {});
await adminAuth().setCustomUserClaims(OWNER, { nizhalCircles: { [CIRCLE]: "admin" } });
const token = await adminAuth().createCustomToken(OWNER);

// 2. Sign in as the family admin with the client SDK.
const app = initializeApp({ projectId: PROJECT, apiKey: "demo-key", appId: "demo" });
const auth = getAuth(app);
connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
const db = getFirestore(app);
const [fh, fp] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
connectFirestoreEmulator(db, fh, Number(fp));
await signInWithCustomToken(auth, token);

// The callables enforce App Check. The functions emulator skips token
// signature checks, so a placeholder token stands in for the phone's real
// App Check token here. This only ever works against the emulator.
const fakeAppCheck = [{ alg: "none" }, { sub: "demo-app", aud: ["projects/demo-careconnect"] }]
  .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + ".";
const callable = (name) => async (data) => {
  const res = await fetch(`http://127.0.0.1:5001/${PROJECT}/asia-south1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
      "X-Firebase-AppCheck": fakeAppCheck,
    },
    body: JSON.stringify({ data }),
  });
  const body = await res.json();
  if (!res.ok || body.error) throw new Error(`${name} failed: ${JSON.stringify(body.error ?? body)}`);
  return { data: body.result };
};
const checkIn = callable("nizhalCheckIn");
const decide = callable("nizhalDecideApproval");
const show = (label, r) => console.log(`\n${label}\n  ${r.status.toUpperCase()}: ${r.summary}\n  Nizhal says: "${r.say}" (${r.source})`);

// 3. A calm check-in.
const calm = (await checkIn({ parentId: PARENT, message: "Maathirai pottuten, idli saapten. Nalla irukken." })).data;
show("Calm check-in", calm);
assert.equal(calm.status, "green");

// 4. A fall, in Tamil: alert at once, no model call.
const fall = (await checkIn({ parentId: PARENT, message: "Naan bathroom-la vizhundhuten" })).data;
show("Fall reported in Tamil", fall);
assert.equal(fall.status, "red");

// 5. The family reads today's card and the alert through firestore.rules.
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const day = (await getDoc(doc(db, "parents", PARENT, "days", today))).data();
assert.ok(day, "family admin can read today's day record");
const alerts = await getDocs(query(collection(db, "alerts"), where("circleId", "==", CIRCLE)));
console.log(`\nFamily app reads (through firestore.rules): day card ${day.status}, ${alerts.size} alert(s)`);
assert.ok(alerts.size >= 1);

// 6. An over-limit visit waiting for approval (what Claude proposes when a
//    key is set), approved with one tap: it becomes a real booking request.
const approvalId = `demo-visit-${Date.now()}`;
await adb.doc(`approvals/${approvalId}`).set({
  id: approvalId, parentId: PARENT, circleId: CIRCLE, tool: "bookCaregiverVisit",
  args: { careType: "Elderly Care", hours: 6, reason: "Amma skipped lunch and feels lonely" },
  costInr: 460, reason: "Visit costs ₹460, above the ₹300 limit", status: "pending", createdAt: Timestamp.now(),
});
const pending = await getDocs(query(collection(db, "approvals"), where("circleId", "==", CIRCLE), where("status", "==", "pending")));
console.log(`\nApprovals waiting for a tap: ${pending.size}`);
const decided = (await decide({ approvalId, decision: "approved" })).data;
const booked = (await adb.doc(`requests/${approvalId}`).get()).data();
const job = (await adb.doc(`openJobs/${approvalId}`).get()).data();
console.log(`Approved: ${decided.status}. Booking request ${booked ? "created" : "MISSING"} (${booked?.careType}, ${booked?.durationValue} h, ₹${booked?.estimatedCustomerCost}); caregivers ${job ? "can see the open job" : "can't see it"}.`);
assert.ok(booked && job);
assert.equal(booked.bookedBy, "nizhal");

console.log("\nAll Nizhal emulator checks passed.");
process.exit(0);
