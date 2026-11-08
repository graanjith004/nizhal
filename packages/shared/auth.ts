import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import { auth } from "./firebaseConfig";

// Firebase restores a persisted session asynchronously, even though
// `auth.currentUser` looks like a synchronous field -- right after app
// launch it can read `null` for a moment even when a session will shortly
// be restored. This resolves once that restoration has definitely finished
// (with the restored user, or `null` if there truly isn't one), by waiting
// for the auth SDK's own first state callback rather than guessing.
export function waitForAuthReady(): Promise<User | null> {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

// Email/password is the first real sign-in method: it works in Expo Go and
// lets a user recover their account on a new device (the old anonymous
// sessions could not). Phone OTP needs a native dev build and comes later.
// The returned uid is the id for users/{uid} or caregivers/{uid} -- the
// same value firestore.rules checks as request.auth.uid.
export async function signUpWithEmail(email: string, password: string): Promise<string> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return credential.user.uid;
}

export async function signInWithEmail(email: string, password: string): Promise<string> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user.uid;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

// Turns Firebase Auth error codes into something a user can act on.
export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists. Sign in instead.";
    case "auth/invalid-email":
      return "That email address doesn't look right.";
    case "auth/weak-password":
      return "Please use a password of at least 6 characters.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password is incorrect.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "No connection. Please check your internet and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}
