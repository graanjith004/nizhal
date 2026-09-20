import { db } from "./firebaseConfig";
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  collection,
  query,
  where,
  onSnapshot,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import type { CareRequest } from "@/store/requestSlice";

export async function saveRequestToFirestore(id: string, request: {
  ownerId: string;
  careType: string;
  durationType: string;
  durationValue: string;
  startDate: string;
  startTime: string;
  repeatWeekly: boolean;
  address: string;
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
    careType: data.careType ?? "",
    durationType: data.durationType ?? "",
    durationValue: data.durationValue ?? "",
    startDate: data.startDate ?? "",
    startTime: data.startTime ?? "",
    repeatWeekly: data.repeatWeekly ?? false,
    address: data.address ?? "",
    notes: data.notes ?? "",
    estimatedCustomerCost: data.estimatedCustomerCost ?? 0,
    status: data.status ?? "pending",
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