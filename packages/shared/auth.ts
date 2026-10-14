import { signInAnonymously, onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "./firebaseConfig";

// Firebase restores a persisted session asynchronously, even though
// `auth.currentUser` looks like a synchronous field -- right after app
// launch it can read `null` for a moment even when a session will shortly
// be restored. This resolves once that restoration has definitely finished
// (with the restored user, or `null` if there truly isn't one), by waiting
// for the auth SDK's own first state callback rather than guessing.
function waitForAuthReady(): Promise<User | null> {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

// Returns a real, Firebase-verified uid identifying this device/app install.
// Reuses a persisted anonymous session if one already exists (so re-opening
// the app keeps the same identity and the same data), otherwise creates a
// new one. This uid is what Firestore/Storage security rules check writes
// and reads against -- it replaces the old name+phone hash, which had no
// server-side verification behind it at all (any client could claim to be
// any id). This is intentionally still anonymous auth, not full phone/email
// verification: it closes the "anyone can impersonate anyone" hole, but
// doesn't yet let someone recover their account on a different device --
// that needs real (phone OTP) auth, a separate, bigger piece of work.
export async function ensureAuthenticatedUid(): Promise<string> {
  const existing = await waitForAuthReady();
  if (existing) return existing.uid;
  const credential = await signInAnonymously(auth);
  return credential.user.uid;
}
