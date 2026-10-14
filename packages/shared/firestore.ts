import { db, storage } from "./firebaseConfig";
import { File } from "expo-file-system";
import { CARE_TYPES_REQUIRING_VERIFICATION } from "./pricing";
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  runTransaction,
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
import type { CareRequest, Caregiver } from "./types";

export async function saveRequestToFirestore(id: string, request: {
  ownerId: string;
  careType: string;
  durationType: string;
  durationValue: string;
  startDate: string;
  startTime: string;
  repeatWeekly: boolean;
  address: string;
  location?: { latitude: number; longitude: number } | null;
  customerName: string;
  customerPhone: string;
  notes: string;
  estimatedCustomerCost: number;
}) {
  await setDoc(doc(db, "requests", id), {
    ...request,
    status: "pending",
    createdAt: serverTimestamp(),
  });
}

export async function updateRequestInFirestore(id: string, changes: Partial<{
  careType: string;
  durationType: string;
  durationValue: string;
  startDate: string;
  startTime: string;
  repeatWeekly: boolean;
  address: string;
  location: { latitude: number; longitude: number } | null;
  notes: string;
  status: string;
  estimatedCustomerCost: number;
}>) {
  await updateDoc(doc(db, "requests", id), changes);
}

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
    location: data.location ?? null,
    customerName: data.customerName ?? "",
    customerPhone: data.customerPhone ?? "",
    notes: data.notes ?? "",
    estimatedCustomerCost: data.estimatedCustomerCost ?? 0,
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

// Live feed of every job a caregiver could pick up: any request that's
// still "pending" (no caregiver has claimed it yet). The Provider Home
// screen filters this client-side by the caregiver's careTypesOffered.
export function subscribeToAvailableRequests(
  onChange: (requests: CareRequest[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, "requests"), where("status", "==", "pending"));
  return onSnapshot(
    q,
    (snapshot) => {
      onChange(snapshot.docs.map(toCareRequest));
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
// each other, only one of them actually gets it — the second transaction
// re-reads inside the lock, sees status is no longer "pending", and fails
// with a clear error instead of silently double-booking the customer.
export async function acceptRequest(requestId: string, caregiverId: string): Promise<void> {
  if (!caregiverId?.trim()) {
    throw new Error("Please complete your caregiver signup before accepting jobs.");
  }

  const requestRef = doc(db, "requests", requestId);
  const caregiverRef = doc(db, "caregivers", caregiverId);
  await runTransaction(db, async (transaction) => {
    // Firestore transactions require every read before any write, so the
    // caregiver's own profile is read here too -- this is what lets the
    // customer see who's coming (name + phone) the instant a job is
    // accepted, without a second round-trip or a live join later.
    const [snap, caregiverSnap] = await Promise.all([
      transaction.get(requestRef),
      transaction.get(caregiverRef),
    ]);
    if (!snap.exists()) {
      throw new Error("This job no longer exists.");
    }
    const data = snap.data();
    if (data.status !== "pending") {
      throw new Error("This job has already been taken.");
    }
    const caregiverData = caregiverSnap.exists() ? caregiverSnap.data() : null;
    if (
      CARE_TYPES_REQUIRING_VERIFICATION.includes(data.careType) &&
      (caregiverData?.verificationStatus !== "verified" || !hasAllVerificationDocuments(caregiverData))
    ) {
      throw new Error(
        `Your details need to be validated by our team before you can accept ${data.careType} jobs. Upload your photo, 1-minute video and government proof in Settings, and we'll review them with government support.`,
      );
    }
    transaction.update(requestRef, {
      status: "accepted",
      caregiverId,
      caregiverName: caregiverData?.name ?? null,
      caregiverPhone: caregiverData?.phone ?? null,
    });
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

// Creates or updates a caregiver's profile, keyed by their dummy-auth id
// (same pattern as the Customer app's local user id — no real auth yet).
// The status defaults are only written for a brand-new caregiver: a
// returning one (same name+phone -> same id) must keep their existing
// verificationStatus, or signing up again would silently revoke an
// approval the team already gave.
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

  try {
    return await new File(fileUri).bytes();
  } catch (e) {
    errors.push(`bytes: ${msg(e)}`);
  }

  try {
    const binary = atob(await new File(fileUri).base64());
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
