import { db, storage } from "./firebaseConfig";
import { File } from "expo-file-system";
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  runTransaction,
  writeBatch,
  serverTimestamp,
  collection,
  query,
  where,
  onSnapshot,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import type { CareRequest, Caregiver, GeoPoint, OpenJob, UserProfile } from "./types";
import { calculateEstimate, calculateExtensionCost } from "./pricing";

// Data layout (enforced by firestore.rules):
//   users/{uid}         customer profile -- that customer only
//   caregivers/{uid}    caregiver profile + KYC -- that caregiver only
//   requests/{id}       full booking incl. address/phone -- the customer who
//                       made it + the caregiver who accepted it
//   openJobs/{id}       redacted summary of a still-pending request -- any
//                       verified, online caregiver. Same id as the request.

// Firestore-generated id (replaces Date.now(), which could collide when two
// customers book in the same millisecond).
export function newRequestId(): string {
  return doc(collection(db, "requests")).id;
}

// ---------------------------------------------------------------------------
// Customer profile
// ---------------------------------------------------------------------------

export async function saveUserProfile(uid: string, profile: { name: string; phone: string }) {
  await setDoc(doc(db, "users", uid), { ...profile, createdAt: serverTimestamp() });
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return { id: snap.id, name: data.name ?? "", phone: data.phone ?? "" };
}

// ---------------------------------------------------------------------------
// Requests + their openJobs summary
// ---------------------------------------------------------------------------

// ~1.1 km precision: enough for "X km away" on a job card, not enough to
// find the house.
function roundLocation(location: GeoPoint | null | undefined): GeoPoint | null {
  if (!location) return null;
  return {
    latitude: Math.round(location.latitude * 100) / 100,
    longitude: Math.round(location.longitude * 100) / 100,
  };
}

const OPEN_JOB_FIELDS = [
  "careType",
  "durationType",
  "durationValue",
  "startDate",
  "startTime",
  "repeatWeekly",
  "area",
  "estimatedCustomerCost",
] as const;

// Picks only the fields caregivers may see before accepting. Everything
// else (address, exact pin, customer name/phone, notes) stays on the
// request doc, which caregivers can't read until they own the job.
function toOpenJobFields(request: Partial<CareRequest>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of OPEN_JOB_FIELDS) {
    if (request[key] !== undefined) out[key] = request[key];
  }
  if (request.location !== undefined) out.approxLocation = roundLocation(request.location);
  return out;
}

export async function saveRequestToFirestore(id: string, request: {
  ownerId: string;
  careType: string;
  durationType: string;
  durationValue: string;
  startDate: string;
  startTime: string;
  repeatWeekly: boolean;
  address: string;
  area: string;
  location?: { latitude: number; longitude: number } | null;
  customerName: string;
  customerPhone: string;
  notes: string;
  estimatedCustomerCost: number;
}) {
  const batch = writeBatch(db);
  batch.set(doc(db, "requests", id), {
    ...request,
    status: "pending",
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, "openJobs", id), {
    ...toOpenJobFields(request),
    approxLocation: roundLocation(request.location),
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

// Customer edits, only while the request is still pending (the Edit screen
// is only reachable then, and the rules reject it otherwise) -- so the
// openJobs summary still exists and is kept in step in the same batch.
export async function updateRequestInFirestore(id: string, changes: Partial<{
  careType: string;
  durationType: string;
  durationValue: string;
  startDate: string;
  startTime: string;
  repeatWeekly: boolean;
  address: string;
  area: string;
  location: { latitude: number; longitude: number } | null;
  notes: string;
  estimatedCustomerCost: number;
}>) {
  const batch = writeBatch(db);
  batch.update(doc(db, "requests", id), changes);
  const summary = toOpenJobFields(changes);
  if (Object.keys(summary).length > 0) {
    batch.update(doc(db, "openJobs", id), summary);
  }
  await batch.commit();
}

// Customer cancels their own request. Pulls it off the open-jobs board in
// the same batch (deleting an openJobs doc that's already gone, because a
// caregiver accepted it, is a harmless no-op).
export async function cancelRequestInFirestore(id: string) {
  const batch = writeBatch(db);
  batch.update(doc(db, "requests", id), { status: "cancelled" });
  batch.delete(doc(db, "openJobs", id));
  await batch.commit();
}

// Statuses in which the customer may add hours. Pending bookings are edited
// instead; cancelled ones can't be extended.
export const EXTENDABLE_STATUSES = ["accepted", "on_the_way", "arrived", "in_progress", "completed"];

// Customer adds hours to a booking, during or after the job. The new total is
// computed inside the transaction from the stored booking, so it can't be
// set by the client. Returns the new total price.
export async function extendRequestInFirestore(id: string, addHours: number): Promise<number> {
  if (!Number.isInteger(addHours) || addHours < 1) {
    throw new Error("Add at least 1 hour.");
  }
  const requestRef = doc(db, "requests", id);
  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(requestRef);
    if (!snap.exists()) {
      throw new Error("This booking no longer exists.");
    }
    const data = snap.data();
    if (!EXTENDABLE_STATUSES.includes(data.status)) {
      throw new Error("This booking can't be extended.");
    }
    const extraHours = (data.extraHours ?? 0) + addHours;
    const baseCost = calculateEstimate(data.careType, data.durationType, data.durationValue).estimatedCustomerCost;
    const estimatedCustomerCost = baseCost + calculateExtensionCost(extraHours);
    transaction.update(requestRef, { extraHours, estimatedCustomerCost });
    return estimatedCustomerCost;
  });
}

// Only allowed once a request is cancelled or completed (see firestore.rules),
// by which point it no longer has an openJobs summary.
export async function deleteRequestFromFirestore(id: string) {
  await deleteDoc(doc(db, "requests", id));
}

// Converts one Firestore doc into the shape the app's Redux store expects.
// Defensive about missing fields on purpose: a doc written before a field
// existed (e.g. startTime, repeatWeekly were added later) should still load
// instead of crashing the customer's Home/Detail screens.
function toCareRequest(docSnap: QueryDocumentSnapshot<DocumentData>): CareRequest {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    ownerId: data.ownerId ?? "",
    caregiverId: data.caregiverId ?? null,
    caregiverName: data.caregiverName ?? null,
    caregiverPhone: data.caregiverPhone ?? null,
    careType: data.careType ?? "",
    durationType: data.durationType ?? "",
    durationValue: data.durationValue ?? "",
    startDate: data.startDate ?? "",
    startTime: data.startTime ?? "",
    repeatWeekly: data.repeatWeekly ?? false,
    address: data.address ?? "",
    area: data.area ?? "",
    location: data.location ?? null,
    customerName: data.customerName ?? "",
    customerPhone: data.customerPhone ?? "",
    notes: data.notes ?? "",
    estimatedCustomerCost: data.estimatedCustomerCost ?? 0,
    extraHours: data.extraHours ?? 0,
    status: data.status ?? "pending",
    cancellationReason: data.cancellationReason ?? null,
  };
}

// Live, real-time sync for one customer's requests. Fires immediately with
// whatever's cached/local, then again every time anything changes on the
// server — including a caregiver/admin updating status from their own app.
// Call the returned unsubscribe function when the caller (e.g. the screen or
// hook that owns this) no longer needs updates — an onSnapshot listener left
// running forever is a leak and keeps billing you for reads.
export function subscribeToRequests(
  ownerId: string,
  onChange: (requests: CareRequest[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, "requests"), where("ownerId", "==", ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      onChange(snapshot.docs.map(toCareRequest));
    },
    (error) => {
      console.log("Firestore requests listener failed:", error);
      onError?.(error);
    },
  );
}

// ---------------------------------------------------------------------------
// Provider-app functions below. These read/write the same "requests"
// collection the Customer app writes to — the two apps share one backend.
// ---------------------------------------------------------------------------

function toOpenJob(docSnap: QueryDocumentSnapshot<DocumentData>): OpenJob {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    careType: data.careType ?? "",
    durationType: data.durationType ?? "",
    durationValue: data.durationValue ?? "",
    startDate: data.startDate ?? "",
    startTime: data.startTime ?? "",
    repeatWeekly: data.repeatWeekly ?? false,
    area: data.area ?? "",
    approxLocation: data.approxLocation ?? null,
    estimatedCustomerCost: data.estimatedCustomerCost ?? 0,
  };
}

// Lets screens that render a full CareRequest (job cards, Job Detail) show
// an open job too. Private fields are blank -- they were never fetched.
export function openJobToPreview(job: OpenJob): CareRequest {
  return {
    ...job,
    ownerId: "",
    caregiverId: null,
    address: "",
    location: job.approxLocation,
    customerName: "",
    customerPhone: "",
    notes: "",
    status: "pending",
  };
}

// Live feed of every job a caregiver could pick up, from the redacted
// openJobs collection (never the full requests). The rules only allow this
// for a verified caregiver who is online, so callers subscribe only then.
// The Provider Home screen filters this client-side by careTypesOffered.
export function subscribeToOpenJobs(
  onChange: (jobs: OpenJob[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, "openJobs"),
    (snapshot) => {
      onChange(snapshot.docs.map(toOpenJob));
    },
    (error) => {
      console.log("Firestore available-requests listener failed:", error);
      onError?.(error);
    },
  );
}

// Live feed of the jobs a specific caregiver has accepted (any status other
// than pending — accepted, completed, or cancelled on them).
export function subscribeToCaregiverJobs(
  caregiverId: string,
  onChange: (requests: CareRequest[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, "requests"), where("caregiverId", "==", caregiverId));
  return onSnapshot(
    q,
    (snapshot) => {
      onChange(snapshot.docs.map(toCareRequest));
    },
    (error) => {
      console.log("Firestore caregiver-jobs listener failed:", error);
      onError?.(error);
    },
  );
}

// Claims a job for a caregiver. Wrapped in a Firestore transaction so that
// if two caregivers tap "Accept" on the same job within milliseconds of
// each other, only one of them actually gets it — the openJobs doc is read
// inside the transaction and deleted by the winner, so the loser's retry
// finds it gone and fails with a clear error instead of double-booking.
// The caregiver can't read requests/{id} before owning it, so the request
// update is a blind write; the rules check it is still pending/unclaimed.
export async function acceptRequest(requestId: string, caregiverId: string): Promise<void> {
  if (!caregiverId?.trim()) {
    throw new Error("Please complete your caregiver signup before accepting jobs.");
  }

  const requestRef = doc(db, "requests", requestId);
  const openJobRef = doc(db, "openJobs", requestId);
  const caregiverRef = doc(db, "caregivers", caregiverId);
  await runTransaction(db, async (transaction) => {
    // Firestore transactions require every read before any write, so the
    // caregiver's own profile is read here too -- this is what lets the
    // customer see who's coming (name + phone) the instant a job is
    // accepted, without a second round-trip or a live join later.
    const [openJobSnap, caregiverSnap] = await Promise.all([
      transaction.get(openJobRef),
      transaction.get(caregiverRef),
    ]);
    if (!openJobSnap.exists()) {
      throw new Error("This job has already been taken or was cancelled.");
    }
    const caregiverData = caregiverSnap.exists() ? caregiverSnap.data() : null;
    if (caregiverData?.verificationStatus !== "verified") {
      throw new Error(
        "Your details need to be validated by our team before you can accept jobs. Upload your photo, 1-minute video and government proof in Settings, and we'll review them.",
      );
    }
    if (!caregiverData.isOnline) {
      throw new Error("Go online before accepting jobs.");
    }
    transaction.update(requestRef, {
      status: "accepted",
      caregiverId,
      caregiverName: caregiverData.name ?? null,
      caregiverPhone: caregiverData.phone ?? null,
    });
    transaction.delete(openJobRef);
  });
}

// The four lifecycle steps between "accepted" and "completed". Each is a
// simple, unconditional status write (no transaction needed -- unlike
// accept, there's no race here: only the one caregiver already assigned to
// this job can reach these buttons in the UI, so there's nobody else who
// could be writing to the same doc at the same time).
export async function startTravelToJob(requestId: string): Promise<void> {
  await updateDoc(doc(db, "requests", requestId), { status: "on_the_way" });
}

export async function markArrivedAtJob(requestId: string): Promise<void> {
  await updateDoc(doc(db, "requests", requestId), { status: "arrived" });
}

export async function startJob(requestId: string): Promise<void> {
  await updateDoc(doc(db, "requests", requestId), { status: "in_progress" });
}

// Marks a job as completed. Only meaningful once a caregiver has accepted
// it — the Provider UI should only show this action on jobs already
// assigned to the current caregiver.
export async function completeRequest(requestId: string): Promise<void> {
  await updateDoc(doc(db, "requests", requestId), { status: "completed" });
}

// Caregiver-initiated cancellation after already accepting a job (distinct
// from the Customer app's own cancelRequest, which reuses the same
// "cancelled" status but never sets cancellationReason). caregiverId is
// deliberately left in place -- clearing it would drop the job out of
// this caregiver's own subscribeToCaregiverJobs query, which is exactly
// where the Provider app's "Cancelled" history tab reads from. There's no
// "reopen as pending for someone else" flow yet, so keeping the caregiver
// link doesn't risk anything being silently reassigned.
export async function cancelAcceptedJob(requestId: string, reason: string): Promise<void> {
  await updateDoc(doc(db, "requests", requestId), {
    status: "cancelled",
    cancellationReason: reason,
  });
}

function toCaregiver(docSnap: DocumentSnapshot<DocumentData>): Caregiver {
  const data = docSnap.data() ?? {};
  return {
    id: docSnap.id,
    name: data.name ?? "",
    phone: data.phone ?? "",
    careTypesOffered: Array.isArray(data.careTypesOffered) ? data.careTypesOffered : [],
    verificationStatus: data.verificationStatus ?? "unverified",
    createdAt: data.createdAt ?? "",
    isOnline: data.isOnline ?? false,
    currentLocation: data.currentLocation ?? null,
    idNumber: data.idNumber ?? null,
    emergencyContactPhone: data.emergencyContactPhone ?? null,
    photoUrl: data.photoUrl ?? null,
    videoUrl: data.videoUrl ?? null,
    governmentProofUrl: data.governmentProofUrl ?? null,
  };
}

// Creates or updates a caregiver's profile, keyed by their Firebase Auth
// uid. The status defaults are only written for a brand-new caregiver: a
// returning one must keep their existing verificationStatus, or saving the
// profile again would silently revoke an approval the team already gave
// (and the rules forbid a caregiver writing "verified" themselves anyway).
export async function saveCaregiverToFirestore(id: string, caregiver: {
  name: string;
  phone: string;
  careTypesOffered: string[];
}) {
  const caregiverRef = doc(db, "caregivers", id);
  const existing = await getDoc(caregiverRef);
  await setDoc(caregiverRef, existing.exists() ? caregiver : {
    ...caregiver,
    verificationStatus: "unverified",
    isOnline: false,
    createdAt: serverTimestamp(),
  }, { merge: true });
}

// Updates just the caregiver's editable profile fields (care types,
// emergency contact, KYC id number) without touching verificationStatus,
// isOnline, or createdAt -- those are managed by their own dedicated
// functions below so a profile edit can never accidentally clobber them.
// The ID number alone no longer triggers review; submitting all three
// verification documents does (see uploadVerificationDocument).
export async function updateCaregiverProfile(id: string, changes: Partial<{
  careTypesOffered: string[];
  emergencyContactPhone: string | null;
  idNumber: string | null;
}>) {
  await updateDoc(doc(db, "caregivers", id), { ...changes });
}

// Toggles a caregiver's availability. Optionally updates their current
// position in the same write (called when going online, so the caregiver's
// location on record is fresh the moment they start receiving jobs --
// not continuously tracked in the background afterward).
export async function setCaregiverOnlineStatus(
  id: string,
  isOnline: boolean,
  location?: { latitude: number; longitude: number } | null,
) {
  if (!id?.trim()) {
    throw new Error("Caregiver profile is not initialized yet.");
  }

  const updates: Record<string, unknown> = { isOnline };
  if (location !== undefined) {
    updates.currentLocation = location;
  }
  await updateDoc(doc(db, "caregivers", id), updates);
}

export async function getCaregiverFromFirestore(id: string): Promise<Caregiver | null> {
  const snap = await getDoc(doc(db, "caregivers", id));
  if (!snap.exists()) return null;
  return toCaregiver(snap);
}

// Live copy of the caregiver's own profile, so an approval the team makes
// in the console (verificationStatus -> "verified") reaches the app without
// signing out and back in.
export function subscribeToCaregiverProfile(
  id: string,
  onChange: (caregiver: Caregiver | null) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, "caregivers", id),
    (snap) => onChange(snap.exists() ? toCaregiver(snap) : null),
    (error) => {
      console.log("Firestore caregiver profile listener failed:", error);
      onError?.(error);
    },
  );
}

// The three documents a caregiver must submit before the team can approve
// them for Companion Care. Each maps to the Caregiver field it's stored in.
export type VerificationDocument = "photo" | "video" | "governmentProof";

const VERIFICATION_DOCUMENT_FIELDS: Record<VerificationDocument, "photoUrl" | "videoUrl" | "governmentProofUrl"> = {
  photo: "photoUrl",
  video: "videoUrl",
  governmentProof: "governmentProofUrl",
};

export function hasAllVerificationDocuments(caregiver: Partial<Pick<Caregiver, "photoUrl" | "videoUrl" | "governmentProofUrl">> | null | undefined): boolean {
  return !!(caregiver?.photoUrl && caregiver?.videoUrl && caregiver?.governmentProofUrl);
}

// Local camera/gallery URIs (file:// or content://) can't be read with fetch()
// on Android, and SDK 57 removed readAsBytesAsync. Each method is tried in
// turn; if all fail, the error lists what went wrong with each.
async function readLocalFileBytes(fileUri: string): Promise<Uint8Array> {
  const errors: string[] = [];
  const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

  // `bytes()` / `base64()` exist at runtime on SDK 57's File but are missing
  // from the shipped type definitions, hence the narrow local type.
  type FileReader57 = { bytes(): Promise<Uint8Array>; base64(): Promise<string> };

  try {
    return await (new File(fileUri) as unknown as FileReader57).bytes();
  } catch (e) {
    errors.push(`bytes: ${msg(e)}`);
  }

  try {
    const binary = atob(await (new File(fileUri) as unknown as FileReader57).base64());
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch (e) {
    errors.push(`base64: ${msg(e)}`);
  }

  try {
    return await new Promise<Uint8Array>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.onload = () => resolve(new Uint8Array(xhr.response as ArrayBuffer));
      xhr.onerror = () => reject(new Error("XHR could not read the file"));
      xhr.responseType = "arraybuffer";
      xhr.open("GET", fileUri);
      xhr.send();
    });
  } catch (e) {
    errors.push(`xhr: ${msg(e)}`);
  }

  throw new Error(`Unable to read the selected file. ${errors.join(" | ")}`);
}

// The Firebase Storage SDK can't turn raw bytes into a Blob in React Native
// ("Creating blobs from 'ArrayBuffer' ... not supported"), so upload through
// Storage's REST endpoint instead and build the download URL from the token it
// returns. Access is still governed by the project's Storage security rules.
async function uploadBytesToStorage(path: string, bytes: Uint8Array, mimeType: string): Promise<string> {
  const bucket = storage.app.options.storageBucket;
  const base = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o`;
  // fetch's RN/TS typings don't accept a Uint8Array directly as the body --
  // slice out exactly the bytes this view covers (not the whole underlying
  // buffer, which can be larger) into a plain ArrayBuffer, which they do accept.
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const res = await fetch(`${base}?name=${encodeURIComponent(path)}`, {
    method: "POST",
    headers: { "Content-Type": mimeType },
    body: arrayBuffer,
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Storage upload failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const token = JSON.parse(text).downloadTokens?.split(",")[0];
  return `${base}/${encodeURIComponent(path)}?alt=media${token ? `&token=${token}` : ""}`;
}

// Uploads one verification document to Firebase Storage under
// caregivers/{id}/ and saves its download URL on the caregiver's profile.
// Once all three documents are on file, an "unverified" caregiver moves to
// "pending" so the team knows they're ready to review. A caregiver who is
// already "verified" and re-uploads something goes back to "pending" too --
// the team approved the old documents, not the new one.
// Returns the new URL and the resulting verificationStatus.
export async function uploadVerificationDocument(
  caregiverId: string,
  kind: VerificationDocument,
  fileUri: string,
  mimeType: string,
): Promise<{ url: string; verificationStatus: Caregiver["verificationStatus"] }> {
  if (!caregiverId?.trim()) {
    throw new Error("Caregiver profile is not initialized yet.");
  }

  const extension = mimeType.split("/")[1]?.split(";")[0] || "bin";
  const storagePath = `caregivers/${caregiverId}/${kind}-${Date.now()}.${extension}`;
  const fileData = await readLocalFileBytes(fileUri);
  const url = await uploadBytesToStorage(storagePath, fileData, mimeType);

  const caregiverRef = doc(db, "caregivers", caregiverId);
  const field = VERIFICATION_DOCUMENT_FIELDS[kind];
  const current = toCaregiver(await getDoc(caregiverRef));
  const next = { ...current, [field]: url };
  const verificationStatus: Caregiver["verificationStatus"] =
    hasAllVerificationDocuments(next) ? "pending" : current.verificationStatus === "verified" ? "pending" : current.verificationStatus;

  await updateDoc(caregiverRef, { [field]: url, verificationStatus });
  return { url, verificationStatus };
}
