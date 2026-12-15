// Tests for the PROPOSED Nizhal rules (docs/nizhal/rules-proposal.rules).
// firestore.rules is not edited: this file splices the proposal into a copy
// in memory and checks it in the Firestore emulator.
//
//   firebase emulators:exec --only firestore --project demo-careconnect \
//     "node --test tests/nizhal.rules.test.mjs"
//
// 60 of 60 pass (2026-12-15). Run it on its own, not in the same node --test
// call as firestore.rules.test.mjs: both clear the same emulator.
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

const CIRCLE = "circle-demo";
const PARENT = "parent-demo";
const ADMIN = "family-admin";
const MEMBER = "family-member";
const STRANGER = "someone-else";

function rulesWithProposal() {
  const base = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const block = readFileSync(new URL("../docs/nizhal/rules-proposal.rules", import.meta.url), "utf8");
  const end = base.lastIndexOf("\n  }\n}");
  if (end < 0) throw new Error("Could not find the end of the documents block in firestore.rules");
  return `${base.slice(0, end)}\n${block}${base.slice(end)}`;
}

let env;
const db = (uid, circles) =>
  uid ? env.authenticatedContext(uid, circles ? { nizhalCircles: circles } : {}).firestore()
      : env.unauthenticatedContext().firestore();
const admin = () => db(ADMIN, { [CIRCLE]: "admin" });
const member = () => db(MEMBER, { [CIRCLE]: "member" });
const stranger = () => db(STRANGER);
const otherCircle = () => db(STRANGER, { "circle-other": "admin" });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-careconnect",
    firestore: { rules: rulesWithProposal() },
  });
});

after(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = ctx.firestore();
    await setDoc(doc(fs, "careCircles", CIRCLE), { ownerUid: ADMIN, memberUids: [ADMIN, MEMBER] });
    await setDoc(doc(fs, "parents", PARENT), { circleId: CIRCLE, firstName: "Amma" });
    await setDoc(doc(fs, "parents", PARENT, "days", "2026-12-13"), { status: "green" });
    await setDoc(doc(fs, "parents", PARENT, "tasks", "t1"), { kind: "reminder" });
    await setDoc(doc(fs, "carePlans", PARENT), { circleId: CIRCLE, medicines: [] });
    await setDoc(doc(fs, "agentActions", "a1"), { circleId: CIRCLE, tool: "logCheckIn" });
    await setDoc(doc(fs, "approvals", "ap1"), { circleId: CIRCLE, status: "pending" });
    await setDoc(doc(fs, "alerts", "al1"), { circleId: CIRCLE, level: "red" });
    await setDoc(doc(fs, "rateLimits", MEMBER), { tokens: 10 });
  });
});

const readable = [
  ["careCircles", CIRCLE],
  ["parents", PARENT],
  ["parents", PARENT, "days", "2026-12-13"],
  ["parents", PARENT, "tasks", "t1"],
  ["carePlans", PARENT],
  ["agentActions", "a1"],
  ["approvals", "ap1"],
  ["alerts", "al1"],
];

describe("circle members can read their parent's Nizhal data", () => {
  for (const path of readable) {
    const name = path.join("/");
    test(`admin reads ${name}`, async () => { await assertSucceeds(getDoc(doc(admin(), ...path))); });
    test(`member reads ${name}`, async () => { await assertSucceeds(getDoc(doc(member(), ...path))); });
    test(`signed-in stranger cannot read ${name}`, async () => { await assertFails(getDoc(doc(stranger(), ...path))); });
    test(`another circle's admin cannot read ${name}`, async () => { await assertFails(getDoc(doc(otherCircle(), ...path))); });
    test(`signed-out user cannot read ${name}`, async () => { await assertFails(getDoc(doc(db(null), ...path))); });
  }
});

describe("only the server writes Nizhal data", () => {
  for (const path of readable) {
    const name = path.join("/");
    test(`admin cannot overwrite ${name}`, async () => { await assertFails(setDoc(doc(admin(), ...path), { hacked: true })); });
    test(`admin cannot delete ${name}`, async () => { await assertFails(deleteDoc(doc(admin(), ...path))); });
  }
  test("admin cannot approve by writing the approval directly", async () => {
    await assertFails(updateDoc(doc(admin(), "approvals", "ap1"), { status: "approved" }));
  });
  test("member cannot add an action to the log", async () => {
    await assertFails(setDoc(doc(member(), "agentActions", "fake"), { circleId: CIRCLE, tool: "escalate" }));
  });
});

describe("rate limits are private to the server", () => {
  test("owner of the bucket cannot read it", async () => { await assertFails(getDoc(doc(member(), "rateLimits", MEMBER))); });
  test("owner of the bucket cannot reset it", async () => { await assertFails(setDoc(doc(member(), "rateLimits", MEMBER), { tokens: 999 })); });
});
