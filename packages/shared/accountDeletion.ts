import { EmailAuthProvider, deleteUser, reauthenticateWithCredential, sendPasswordResetEmail } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { deleteObject, listAll, ref, type StorageReference } from "firebase/storage";
import { auth, db, storage } from "./firebaseConfig";
import { cancelRequestInFirestore, deleteRequestFromFirestore } from "./firestore";
import { customerRequestCleanupAction } from "./accountDeletionPolicy";

export { customerRequestCleanupAction } from "./accountDeletionPolicy";

export const ANONYMIZED_CUSTOMER_FIELDS = {
  customerName: "Deleted user",
  customerPhone: "",
  address: "",
  notes: "",
  location: null,
  customerDeleted: true,
} as const;

export const ANONYMIZED_CAREGIVER_FIELDS = {
  caregiverName: "Deleted caregiver",
  caregiverPhone: "",
  caregiverDeleted: true,
} as const;

const ACTIVE_JOB_STATUSES = ["accepted", "on_the_way", "arrived", "in_progress"] as const;

async function reauthenticate(password: string) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again before deleting your account.");
  if (!user.email) throw new Error("This account does not have an email address to verify.");

  try {
    const credential = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, credential);
  } catch (error) {
    if (["auth/invalid-credential", "auth/wrong-password", "auth/user-mismatch"].includes((error as { code?: string })?.code ?? "")) {
      throw new Error("The password is incorrect. Please try again.");
    }
    throw error;
  }
  return user;
}

async function refuseIfActiveJob(field: "ownerId" | "caregiverId", uid: string) {
  const activeJobs = query(
    collection(db, "requests"),
    where(field, "==", uid),
    where("status", "in", [...ACTIVE_JOB_STATUSES]),
  );
  const snapshot = await getDocs(activeJobs);
  if (!snapshot.empty) throw new Error("Finish or cancel your active job first.");
}

function isNotFound(error: unknown) {
  return (error as { code?: string })?.code === "storage/object-not-found";
}

async function deleteStorageFolder(folder: StorageReference): Promise<void> {
  const contents = await listAll(folder);
  await Promise.all(contents.items.map(async (item) => {
    try {
      await deleteObject(item);
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
  }));
  await Promise.all(contents.prefixes.map((prefix) => deleteStorageFolder(prefix)));
}

async function deleteCurrentAuthUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again before deleting your account.");
  await deleteUser(user);
}

export async function sendPasswordResetToCurrentUser(): Promise<void> {
  const user = auth.currentUser;
  if (!user?.email) throw new Error("This account does not have an email address to reset.");
  await sendPasswordResetEmail(auth, user.email);
}

/** Deletes a customer's profile and their deletable requests, then their login. */
export async function deleteCustomerAccount(password: string): Promise<void> {
  const user = await reauthenticate(password);
  const uid = user.uid;

  await refuseIfActiveJob("ownerId", uid);

  const requestsRef = collection(db, "requests");
  const ownedRequests = await getDocs(query(requestsRef, where("ownerId", "==", uid)));
  for (const requestSnapshot of ownedRequests.docs) {
    if (requestSnapshot.data().status === "pending") {
      await cancelRequestInFirestore(requestSnapshot.id);
    }
  }

  // Re-read after cancellation so a retry after a partial failure also
  // removes requests already cancelled by an earlier attempt.
  const remainingRequests = await getDocs(query(requestsRef, where("ownerId", "==", uid)));
  for (const requestSnapshot of remainingRequests.docs) {
    const request = requestSnapshot.data();
    const action = customerRequestCleanupAction(request.status, request.caregiverId);
    if (action === "delete") {
      await deleteRequestFromFirestore(requestSnapshot.id);
    } else if (action === "anonymize") {
      await updateDoc(doc(db, "requests", requestSnapshot.id), ANONYMIZED_CUSTOMER_FIELDS);
    }
  }

  const profileRef = doc(db, "users", uid);
  if ((await getDoc(profileRef)).exists()) await deleteDoc(profileRef);

  await deleteCurrentAuthUser();
}

/** Deletes a caregiver's verification files and profile, then their login. */
export async function deleteCaregiverAccount(password: string): Promise<void> {
  const user = await reauthenticate(password);
  const uid = user.uid;

  await refuseIfActiveJob("caregiverId", uid);

  const assignedRequests = await getDocs(query(collection(db, "requests"), where("caregiverId", "==", uid)));
  for (const requestSnapshot of assignedRequests.docs) {
    const status = requestSnapshot.data().status;
    if (status === "cancelled" || status === "completed") {
      await updateDoc(doc(db, "requests", requestSnapshot.id), ANONYMIZED_CAREGIVER_FIELDS);
    }
  }

  await deleteStorageFolder(ref(storage, `caregivers/${uid}`));

  const profileRef = doc(db, "caregivers", uid);
  if ((await getDoc(profileRef)).exists()) await deleteDoc(profileRef);

  await deleteCurrentAuthUser();
}
