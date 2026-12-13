// Seeds one demo family for Nizhal in the TEST Firebase project only.
//
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/test-service-account.json \
//     node scripts/seed-nizhal-demo.mjs <familyAdminUid> [familyMemberUid]
//
// It writes careCircles/circle-demo, parents/parent-demo and
// carePlans/parent-demo, and gives the uids the nizhalCircles custom claim.
// The uids must be existing Auth users in the test project (sign up in the
// customer app first). Run it from the functions folder's node_modules:
//   cd functions && npm install && node ../scripts/seed-nizhal-demo.mjs <uid>
//
// It refuses to run against production.
import { createRequire } from "node:module";

const TEST_PROJECT = "care-app-bd8e4";
const CIRCLE_ID = "circle-demo";
const PARENT_ID = "parent-demo";

if (process.env.EXPO_PUBLIC_APP_ENV === "production") {
  console.error("Refusing to run: EXPO_PUBLIC_APP_ENV is production. This script only seeds the test project.");
  process.exit(1);
}
const projectFlag = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT ?? TEST_PROJECT;
if (projectFlag !== TEST_PROJECT) {
  console.error(`Refusing to run: project is ${projectFlag}, not the test project ${TEST_PROJECT}.`);
  process.exit(1);
}

const [adminUid, memberUid] = process.argv.slice(2);
if (!adminUid) {
  console.error("Usage: node scripts/seed-nizhal-demo.mjs <familyAdminUid> [familyMemberUid]");
  process.exit(1);
}

// firebase-admin lives in functions/node_modules, so resolve it from there.
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

initializeApp({ credential: applicationDefault(), projectId: TEST_PROJECT });
const db = getFirestore();
const auth = getAuth();

async function grant(uid, role) {
  const user = await auth.getUser(uid); // throws if the uid isn't in the test project
  const claims = user.customClaims ?? {};
  const circles = { ...(claims.nizhalCircles ?? {}), [CIRCLE_ID]: role };
  await auth.setCustomUserClaims(uid, { ...claims, nizhalCircles: circles });
  console.log(`  ${uid}: ${role} of ${CIRCLE_ID}`);
}

const memberUids = [adminUid, ...(memberUid ? [memberUid] : [])];
const now = Timestamp.now();

await db.collection("careCircles").doc(CIRCLE_ID).set({
  ownerUid: adminUid,
  memberUids,
  name: "Demo family",
  updatedAt: now,
});
await db.collection("parents").doc(PARENT_ID).set({
  circleId: CIRCLE_ID,
  firstName: "Amma",
  language: "ta",
  timezone: "Asia/Kolkata",
  area: "Adyar",
  // A public landmark in Chennai, not a real person's home.
  location: { latitude: 13.0067, longitude: 80.2575 },
  address: "Demo address, Adyar, Chennai",
  updatedAt: now,
});
await db.collection("carePlans").doc(PARENT_ID).set({
  circleId: CIRCLE_ID,
  allowedTools: ["logCheckIn", "remindMedicine", "scheduleCallback", "escalateToFamily", "bookCaregiverVisit", "updateCarePlan"],
  spendingLimitInr: 300,
  quietHours: { start: "21:00", end: "07:00" },
  timezone: "Asia/Kolkata",
  medicines: [{ name: "Metformin", time: "08:00" }, { name: "Amlodipine", time: "20:00" }],
  updatedAt: now,
});
console.log(`Seeded ${CIRCLE_ID} and ${PARENT_ID} in ${TEST_PROJECT}. Claims:`);
await grant(adminUid, "admin");
if (memberUid) await grant(memberUid, "member");
console.log("Sign out and back in on the phone so the new claim reaches the app.");
