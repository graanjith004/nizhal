import { db } from "./firebaseConfig";
import { doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";

export async function saveRequestToFirestore(id: string, request: {
  ownerId: string;
  careType: string;
  durationType: string;
  durationValue: string;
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