// Security-rules tests for firestore.rules, run against the local Firestore
// emulator (needs Java 21+):
//
//   npm run test:rules
//
// Each test mirrors a real read/write the apps make (packages/shared/
// firestore.ts), and proves the rules allow it for the right person and
// block it for everyone else -- above all, that a caregiver browsing jobs
// can never read a customer's address or phone.
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

const CUSTOMER = "customer-alice";
const OTHER_CUSTOMER = "customer-bob";
const CAREGIVER = "caregiver-priya"; // verified + online
const OTHER_CAREGIVER = "caregiver-ravi"; // verified + online
const UNVERIFIED_CAREGIVER = "caregiver-new"; // online, not verified
const OFFLINE_CAREGIVER = "caregiver-off"; // verified, offline
const JOB = "job-1";

const REQUEST = {
  ownerId: CUSTOMER,
  careType: "Companion Care",
  durationType: "Hours",
  durationValue: "4",
  startDate: "2026-10-22",
  startTime: "09:00",
  repeatWeekly: false,
  address: "12 Beach Road, Adyar, Chennai",
  area: "Adyar",
  location: { latitude: 13.0067, longitude: 80.2574 },
  customerName: "Alice",
  customerPhone: "9876543210",
  notes: "Gate code 1234",
  estimatedCustomerCost: 800,
  status: "pending",
};

const OPEN_JOB = {
  careType: REQUEST.careType,
  durationType: REQUEST.durationType,
  durationValue: REQUEST.durationValue,
  startDate: REQUEST.startDate,
  startTime: REQUEST.startTime,
  repeatWeekly: REQUEST.repeatWeekly,
  area: REQUEST.area,
  approxLocation: { latitude: 13.01, longitude: 80.26 },
  estimatedCustomerCost: REQUEST.estimatedCustomerCost,
};

function caregiverProfile(name, overrides = {}) {
  return {
    name,
    phone: `90000${name.length}0000`,
    careTypesOffered: ["Companion Care"],
    verificationStatus: "verified",
    isOnline: true,
    ...overrides,
  };
}

let env;

const db = (uid) => env.authenticatedContext(uid).firestore();

// Writes test fixtures directly, bypassing the rules under test.
async function seed(writes) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const admin = ctx.firestore();
    for (const [path, data] of Object.entries(writes)) {
      await setDoc(doc(admin, path), data);
    }
  });
}

async function seedPendingJob() {
  await seed({ [`requests/${JOB}`]: REQUEST, [`openJobs/${JOB}`]: OPEN_JOB });
}

async function seedAcceptedJob(status = "accepted") {
  await seed({
    [`requests/${JOB}`]: {
      ...REQUEST,
      status,
      caregiverId: CAREGIVER,
      caregiverName: "Priya",
      caregiverPhone: caregiverProfile("Priya").phone,
    },
  });
}

// The same transaction acceptRequest() runs in the Provider app.
function accept(uid, name, { deleteOpenJob = true, caregiverId = uid, caregiverName = name } = {}) {
  const firestore = db(uid);
  return runTransaction(firestore, async (tx) => {
    const openJobRef = doc(firestore, "openJobs", JOB);
    await tx.get(openJobRef);
    tx.update(doc(firestore, "requests", JOB), {
      status: "accepted",
      caregiverId,
      caregiverName,
      caregiverPhone: caregiverProfile(name).phone,
    });
    if (deleteOpenJob) tx.delete(openJobRef);
  });
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-careconnect",
    firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed({
    [`caregivers/${CAREGIVER}`]: caregiverProfile("Priya"),
    [`caregivers/${OTHER_CAREGIVER}`]: caregiverProfile("Ravi"),
    [`caregivers/${UNVERIFIED_CAREGIVER}`]: caregiverProfile("Newbie", { verificationStatus: "pending" }),
    [`caregivers/${OFFLINE_CAREGIVER}`]: caregiverProfile("Offline", { isOnline: false }),
  });
});

describe("users/{uid}", () => {
  test("a customer can create and read their own profile", async () => {
    const ref = doc(db(CUSTOMER), "users", CUSTOMER);
    await assertSucceeds(setDoc(ref, { name: "Alice", phone: "9876543210" }));
    await assertSucceeds(getDoc(ref));
  });

  test("nobody else can read a customer's profile", async () => {
    await seed({ [`users/${CUSTOMER}`]: { name: "Alice", phone: "9876543210" } });
    await assertFails(getDoc(doc(db(OTHER_CUSTOMER), "users", CUSTOMER)));
    await assertFails(getDoc(doc(db(CAREGIVER), "users", CUSTOMER)));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "users", CUSTOMER)));
  });

  test("a customer can delete their own profile, nobody else can", async () => {
    await seed({ [`users/${CUSTOMER}`]: { name: "Alice", phone: "9876543210" } });
    await assertFails(deleteDoc(doc(db(OTHER_CUSTOMER), "users", CUSTOMER)));
    await assertSucceeds(deleteDoc(doc(db(CUSTOMER), "users", CUSTOMER)));
  });

  test("a customer can't write someone else's profile", async () => {
    await assertFails(setDoc(doc(db(OTHER_CUSTOMER), "users", CUSTOMER), { name: "Mallory", phone: "1" }));
  });
});

describe("caregivers/{uid}", () => {
  test("a caregiver can create their own unverified profile", async () => {
    await assertSucceeds(
      setDoc(doc(db("caregiver-fresh"), "caregivers", "caregiver-fresh"), caregiverProfile("Fresh", { verificationStatus: "unverified", isOnline: false })),
    );
  });

  test("a caregiver can't sign up as already verified", async () => {
    await assertFails(
      setDoc(doc(db("caregiver-fresh"), "caregivers", "caregiver-fresh"), caregiverProfile("Fresh")),
    );
  });

  test("a caregiver can't set their own verificationStatus to verified", async () => {
    await assertFails(
      updateDoc(doc(db(UNVERIFIED_CAREGIVER), "caregivers", UNVERIFIED_CAREGIVER), { verificationStatus: "verified" }),
    );
  });

  test("a caregiver can submit documents for review (status -> pending)", async () => {
    await seed({ [`caregivers/caregiver-fresh`]: caregiverProfile("Fresh", { verificationStatus: "unverified" }) });
    await assertSucceeds(
      updateDoc(doc(db("caregiver-fresh"), "caregivers", "caregiver-fresh"), {
        governmentProofUrl: "https://example.com/id.jpg",
        verificationStatus: "pending",
      }),
    );
  });

  test("a caregiver can go online/offline", async () => {
    await assertSucceeds(updateDoc(doc(db(CAREGIVER), "caregivers", CAREGIVER), { isOnline: false }));
  });

  test("a caregiver can delete their own profile (account deletion)", async () => {
    await assertSucceeds(deleteDoc(doc(db(CAREGIVER), "caregivers", CAREGIVER)));
  });

  test("nobody can delete another caregiver's profile", async () => {
    await assertFails(deleteDoc(doc(db(OTHER_CAREGIVER), "caregivers", CAREGIVER)));
    await assertFails(deleteDoc(doc(db(CUSTOMER), "caregivers", CAREGIVER)));
    await assertFails(deleteDoc(doc(env.unauthenticatedContext().firestore(), "caregivers", CAREGIVER)));
  });

  test("nobody can read another caregiver's profile (ID number, KYC)", async () => {
    await assertFails(getDoc(doc(db(CUSTOMER), "caregivers", CAREGIVER)));
    await assertFails(getDoc(doc(db(OTHER_CAREGIVER), "caregivers", CAREGIVER)));
  });
});

describe("booking a request", () => {
  test("a customer creates a request + its openJobs summary in one batch", async () => {
    const firestore = db(CUSTOMER);
    const batch = writeBatch(firestore);
    batch.set(doc(firestore, "requests", JOB), REQUEST);
    batch.set(doc(firestore, "openJobs", JOB), OPEN_JOB);
    await assertSucceeds(batch.commit());
  });

  test("a customer can't create a request owned by someone else", async () => {
    await assertFails(setDoc(doc(db(OTHER_CUSTOMER), "requests", JOB), REQUEST));
  });

  test("a customer can't create a request already assigned to a caregiver", async () => {
    await assertFails(
      setDoc(doc(db(CUSTOMER), "requests", JOB), { ...REQUEST, caregiverId: CAREGIVER }),
    );
  });

  test("an openJobs summary can't carry the address or phone", async () => {
    const firestore = db(CUSTOMER);
    const batch = writeBatch(firestore);
    batch.set(doc(firestore, "requests", JOB), REQUEST);
    batch.set(doc(firestore, "openJobs", JOB), { ...OPEN_JOB, address: REQUEST.address, customerPhone: REQUEST.customerPhone });
    await assertFails(batch.commit());
  });

  test("nobody can post an openJobs summary for someone else's request", async () => {
    await seed({ [`requests/${JOB}`]: REQUEST });
    await assertFails(setDoc(doc(db(OTHER_CUSTOMER), "openJobs", JOB), OPEN_JOB));
  });
});

describe("privacy: who can read a booking", () => {
  beforeEach(seedPendingJob);

  test("the customer reads their own requests (Home list query)", async () => {
    const firestore = db(CUSTOMER);
    await assertSucceeds(getDocs(query(collection(firestore, "requests"), where("ownerId", "==", CUSTOMER))));
  });

  test("another customer can't read it", async () => {
    await assertFails(getDoc(doc(db(OTHER_CUSTOMER), "requests", JOB)));
  });

  test("a browsing caregiver can't read the full request (address/phone)", async () => {
    await assertFails(getDoc(doc(db(CAREGIVER), "requests", JOB)));
    await assertFails(getDocs(query(collection(db(CAREGIVER), "requests"), where("status", "==", "pending"))));
  });

  test("a verified, online caregiver can browse openJobs", async () => {
    await assertSucceeds(getDocs(collection(db(CAREGIVER), "openJobs")));
  });

  test("an unverified caregiver can't browse openJobs", async () => {
    await assertFails(getDocs(collection(db(UNVERIFIED_CAREGIVER), "openJobs")));
  });

  test("an offline caregiver can't browse openJobs", async () => {
    await assertFails(getDocs(collection(db(OFFLINE_CAREGIVER), "openJobs")));
  });

  test("customers and signed-out users can't browse openJobs", async () => {
    await assertFails(getDocs(collection(db(CUSTOMER), "openJobs")));
    await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), "openJobs")));
  });
});

describe("accepting a job", () => {
  beforeEach(seedPendingJob);

  test("a verified, online caregiver accepts it and can then read the full request", async () => {
    await assertSucceeds(accept(CAREGIVER, "Priya"));
    await assertSucceeds(getDoc(doc(db(CAREGIVER), "requests", JOB)));
    await assertSucceeds(
      getDocs(query(collection(db(CAREGIVER), "requests"), where("caregiverId", "==", CAREGIVER))),
    );
  });

  test("a second caregiver can't take a job that's already accepted", async () => {
    await assertSucceeds(accept(CAREGIVER, "Priya"));
    await assertFails(accept(OTHER_CAREGIVER, "Ravi"));
    await assertFails(getDoc(doc(db(OTHER_CAREGIVER), "requests", JOB)));
  });

  test("accepting must remove the job from openJobs in the same write", async () => {
    await assertFails(accept(CAREGIVER, "Priya", { deleteOpenJob: false }));
  });

  test("an unverified caregiver can't accept", async () => {
    await assertFails(accept(UNVERIFIED_CAREGIVER, "Newbie"));
  });

  test("an offline caregiver can't accept", async () => {
    await assertFails(accept(OFFLINE_CAREGIVER, "Offline"));
  });

  test("a caregiver can't assign the job to someone else", async () => {
    await assertFails(accept(CAREGIVER, "Priya", { caregiverId: OTHER_CAREGIVER }));
  });

  test("a caregiver can't put a fake name on the job", async () => {
    await assertFails(accept(CAREGIVER, "Priya", { caregiverName: "Someone Trusted" }));
  });

  test("a caregiver can't delete an openJobs entry they didn't accept", async () => {
    await assertFails(deleteDoc(doc(db(CAREGIVER), "openJobs", JOB)));
  });
});

describe("working an accepted job", () => {
  beforeEach(() => seedAcceptedJob());

  test("the assigned caregiver walks the status forward one step", async () => {
    await assertSucceeds(updateDoc(doc(db(CAREGIVER), "requests", JOB), { status: "on_the_way" }));
  });

  test("the assigned caregiver can't skip straight to completed", async () => {
    await assertFails(updateDoc(doc(db(CAREGIVER), "requests", JOB), { status: "completed" }));
  });

  test("the assigned caregiver can't change the price or address", async () => {
    await assertFails(updateDoc(doc(db(CAREGIVER), "requests", JOB), { estimatedCustomerCost: 99999 }));
    await assertFails(updateDoc(doc(db(CAREGIVER), "requests", JOB), { address: "elsewhere" }));
  });

  test("another caregiver can't touch it", async () => {
    await assertFails(updateDoc(doc(db(OTHER_CAREGIVER), "requests", JOB), { status: "on_the_way" }));
  });

  test("the assigned caregiver can cancel with a reason, not without", async () => {
    await assertFails(updateDoc(doc(db(CAREGIVER), "requests", JOB), { status: "cancelled" }));
    await assertSucceeds(
      updateDoc(doc(db(CAREGIVER), "requests", JOB), { status: "cancelled", cancellationReason: "Unwell today" }),
    );
  });

  test("the customer can't mark it completed or reassign it", async () => {
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { status: "completed" }));
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { caregiverId: OTHER_CAREGIVER }));
  });

  test("the customer can't edit details once it's accepted", async () => {
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { address: "new address" }));
  });

  test("the customer can still cancel it", async () => {
    const firestore = db(CUSTOMER);
    const batch = writeBatch(firestore);
    batch.update(doc(firestore, "requests", JOB), { status: "cancelled" });
    batch.delete(doc(firestore, "openJobs", JOB));
    await assertSucceeds(batch.commit());
  });
});

describe("customer edits, cancels and deletes", () => {
  beforeEach(seedPendingJob);

  test("the customer edits a pending request and its openJobs summary together", async () => {
    const firestore = db(CUSTOMER);
    const batch = writeBatch(firestore);
    batch.update(doc(firestore, "requests", JOB), { durationValue: "6", estimatedCustomerCost: 1200 });
    batch.update(doc(firestore, "openJobs", JOB), { durationValue: "6", estimatedCustomerCost: 1200 });
    await assertSucceeds(batch.commit());
  });

  test("the customer can't set their own request to accepted/completed", async () => {
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { status: "accepted" }));
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { status: "completed" }));
  });

  test("the customer cancels and the openJobs summary goes with it", async () => {
    const firestore = db(CUSTOMER);
    const batch = writeBatch(firestore);
    batch.update(doc(firestore, "requests", JOB), { status: "cancelled" });
    batch.delete(doc(firestore, "openJobs", JOB));
    await assertSucceeds(batch.commit());
  });

  test("a pending request can't be deleted (cancel it first)", async () => {
    await assertFails(deleteDoc(doc(db(CUSTOMER), "requests", JOB)));
  });

  test("a cancelled request can be deleted by its owner only", async () => {
    await seed({ [`requests/${JOB}`]: { ...REQUEST, status: "cancelled" } });
    await assertFails(deleteDoc(doc(db(OTHER_CUSTOMER), "requests", JOB)));
    await assertSucceeds(deleteDoc(doc(db(CUSTOMER), "requests", JOB)));
  });

  test("another customer can't cancel it", async () => {
    await assertFails(updateDoc(doc(db(OTHER_CUSTOMER), "requests", JOB), { status: "cancelled" }));
  });
});

describe("customer adds hours to a booking", () => {
  test("adds hours to an accepted job, raising the price", async () => {
    await seedAcceptedJob("accepted");
    await assertSucceeds(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 2, estimatedCustomerCost: 960 }));
  });

  test("adds hours during the job and after it is completed", async () => {
    await seedAcceptedJob("in_progress");
    await assertSucceeds(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 1, estimatedCustomerCost: 880 }));
    await seed({ [`requests/${JOB}`]: { ...REQUEST, status: "completed", caregiverId: CAREGIVER } });
    await assertSucceeds(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 3, estimatedCustomerCost: 1040 }));
  });

  test("can't lower the price or the hours", async () => {
    await seedAcceptedJob("accepted");
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 2, estimatedCustomerCost: 700 }));
    await seed({ [`requests/${JOB}`]: { ...REQUEST, status: "accepted", caregiverId: CAREGIVER, extraHours: 2, estimatedCustomerCost: 960 } });
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 1, estimatedCustomerCost: 880 }));
  });

  test("can't change anything besides the extension fields", async () => {
    await seedAcceptedJob("accepted");
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 2, estimatedCustomerCost: 960, address: "new address" }));
  });

  test("can't extend a pending or cancelled booking this way", async () => {
    await seedPendingJob();
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 2, estimatedCustomerCost: 960 }));
    await seed({ [`requests/${JOB}`]: { ...REQUEST, status: "cancelled" } });
    await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), { extraHours: 2, estimatedCustomerCost: 960 }));
  });

  test("the caregiver and other customers can't add hours", async () => {
    await seedAcceptedJob("accepted");
    await assertFails(updateDoc(doc(db(CAREGIVER), "requests", JOB), { extraHours: 2, estimatedCustomerCost: 960 }));
    await assertFails(updateDoc(doc(db(OTHER_CUSTOMER), "requests", JOB), { extraHours: 2, estimatedCustomerCost: 960 }));
  });
});

describe("ratings", () => {
  // The same transaction submitRating() runs in packages/shared/ratings.ts.
  function rate(uid, { role, toId, stars = 5, comment = "Kind and on time", id } = {}) {
    const firestore = db(uid);
    const ratingRef = doc(firestore, "ratings", id ?? `${JOB}_${role}`);
    return runTransaction(firestore, async (tx) => {
      await tx.get(ratingRef);
      await tx.get(doc(firestore, "requests", JOB));
      tx.set(ratingRef, { requestId: JOB, fromId: uid, toId, role, stars, comment, createdAt: serverTimestamp() });
    });
  }

  const customerRatesCaregiver = (opts = {}) => rate(CUSTOMER, { role: "customer", toId: CAREGIVER, ...opts });
  const caregiverRatesCustomer = (opts = {}) => rate(CAREGIVER, { role: "caregiver", toId: CUSTOMER, ...opts });

  test("each side can rate the other once the job is completed", async () => {
    await seedAcceptedJob("completed");
    await assertSucceeds(customerRatesCaregiver());
    await assertSucceeds(caregiverRatesCustomer());
  });

  test("nobody can rate a job that isn't completed", async () => {
    await seedAcceptedJob("in_progress");
    await assertFails(customerRatesCaregiver());
    await assertFails(caregiverRatesCustomer());
  });

  test("a rating can't be submitted twice, edited or deleted", async () => {
    await seedAcceptedJob("completed");
    await assertSucceeds(customerRatesCaregiver());
    await assertFails(customerRatesCaregiver({ stars: 1 }));
    await assertFails(updateDoc(doc(db(CUSTOMER), "ratings", `${JOB}_customer`), { stars: 1 }));
    await assertFails(deleteDoc(doc(db(CUSTOMER), "ratings", `${JOB}_customer`)));
  });

  test("only people on the job can rate it, and only each other", async () => {
    await seedAcceptedJob("completed");
    await assertFails(rate(OTHER_CUSTOMER, { role: "customer", toId: CAREGIVER }));
    await assertFails(rate(OTHER_CAREGIVER, { role: "caregiver", toId: CUSTOMER }));
    await assertFails(customerRatesCaregiver({ toId: OTHER_CAREGIVER }));
    await assertFails(caregiverRatesCustomer({ role: "customer" }));
  });

  test("stars must be 1-5 and comments at most 300 characters", async () => {
    await seedAcceptedJob("completed");
    await assertFails(customerRatesCaregiver({ stars: 0 }));
    await assertFails(customerRatesCaregiver({ stars: 6 }));
    await assertFails(customerRatesCaregiver({ comment: "x".repeat(301) }));
  });

  test("any signed-in user can read customers' reviews of a caregiver", async () => {
    await seedAcceptedJob("completed");
    await assertSucceeds(customerRatesCaregiver());
    const reviews = query(
      collection(db(OTHER_CUSTOMER), "ratings"),
      where("toId", "==", CAREGIVER),
      where("role", "==", "customer"),
    );
    await assertSucceeds(getDocs(reviews));
  });

  test("a caregiver's rating of a customer stays private to the two of them", async () => {
    await seedAcceptedJob("completed");
    await assertSucceeds(caregiverRatesCustomer());
    const ref = `ratings/${JOB}_caregiver`;
    await assertSucceeds(getDoc(doc(db(CUSTOMER), ref)));
    await assertSucceeds(getDoc(doc(db(CAREGIVER), ref)));
    await assertFails(getDoc(doc(db(OTHER_CUSTOMER), ref)));
    await assertFails(getDoc(doc(db(OTHER_CAREGIVER), ref)));
  });

  test("each side can list the ratings they gave and received", async () => {
    await seedAcceptedJob("completed");
    await assertSucceeds(customerRatesCaregiver());
    await assertSucceeds(caregiverRatesCustomer());
    for (const uid of [CUSTOMER, CAREGIVER]) {
      await assertSucceeds(getDocs(query(collection(db(uid), "ratings"), where("toId", "==", uid))));
      await assertSucceeds(getDocs(query(collection(db(uid), "ratings"), where("fromId", "==", uid))));
    }
    // Asking for someone else's ratings without the role filter is refused.
    await assertFails(getDocs(query(collection(db(OTHER_CUSTOMER), "ratings"), where("fromId", "==", CAREGIVER))));
  });
});

// ------------------------------------------------- account deletion flow
// Mirrors deleteCustomerAccount / deleteCaregiverAccount in
// packages/shared/accountDeletion.ts.
const ANON_CUSTOMER = {
  customerName: "Deleted user",
  customerPhone: "",
  address: "",
  notes: "",
  location: null,
  customerDeleted: true,
};
const ANON_CAREGIVER = { caregiverName: "Deleted caregiver", caregiverPhone: "", caregiverDeleted: true };

describe("account deletion", () => {
  test("a pending request is cancelled with its openJobs summary (no ghost job), then deleted", async () => {
    await seedPendingJob();
    const customerDb = db(CUSTOMER);
    const batch = writeBatch(customerDb);
    batch.update(doc(customerDb, "requests", JOB), { status: "cancelled" });
    batch.delete(doc(customerDb, "openJobs", JOB));
    await assertSucceeds(batch.commit());
    const openJob = await assertSucceeds(getDoc(doc(db(CAREGIVER), "openJobs", JOB)));
    if (openJob.exists()) throw new Error("ghost openJobs doc left behind");
    await assertSucceeds(deleteDoc(doc(db(CUSTOMER), "requests", JOB)));
  });

  test("an accepted / in-progress request can't be deleted or anonymized", async () => {
    for (const status of ["accepted", "in_progress"]) {
      await seedAcceptedJob(status);
      await assertFails(deleteDoc(doc(db(CUSTOMER), "requests", JOB)));
      await assertFails(updateDoc(doc(db(CUSTOMER), "requests", JOB), ANON_CUSTOMER));
      await assertFails(updateDoc(doc(db(CAREGIVER), "requests", JOB), ANON_CAREGIVER));
    }
  });

  test("the customer anonymizes a completed job; the caregiver still sees it without name/phone/address", async () => {
    await seedAcceptedJob("completed");
    await assertSucceeds(updateDoc(doc(db(CUSTOMER), "requests", JOB), ANON_CUSTOMER));
    const snap = await assertSucceeds(getDoc(doc(db(CAREGIVER), "requests", JOB)));
    const data = snap.data();
    if (data.customerName !== "Deleted user" || data.customerPhone || data.address || data.location || data.notes) {
      throw new Error("personal details still present");
    }
  });

  test("anonymizing must use the exact erased values and touch nothing else", async () => {
    await seedAcceptedJob("completed");
    const ref = doc(db(CUSTOMER), "requests", JOB);
    await assertFails(updateDoc(ref, { ...ANON_CUSTOMER, customerName: "Someone else" }));
    await assertFails(updateDoc(ref, { ...ANON_CUSTOMER, estimatedCustomerCost: 1 }));
    await assertFails(updateDoc(doc(db(OTHER_CUSTOMER), "requests", JOB), ANON_CUSTOMER));
  });

  test("the caregiver anonymizes their name/phone on a completed job; nobody else can", async () => {
    await seedAcceptedJob("completed");
    await assertFails(updateDoc(doc(db(OTHER_CAREGIVER), "requests", JOB), ANON_CAREGIVER));
    await assertFails(updateDoc(doc(db(CAREGIVER), "requests", JOB), { ...ANON_CAREGIVER, caregiverName: "X" }));
    await assertSucceeds(updateDoc(doc(db(CAREGIVER), "requests", JOB), ANON_CAREGIVER));
  });
});
