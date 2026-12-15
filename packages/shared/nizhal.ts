// Client side of the Nizhal care agent (docs/nizhal/README.md).
// The agent itself runs in Cloud Functions; the app only calls it and reads
// the day record and approvals, which only the server writes.

import { getApp } from "firebase/app";
import { getFunctions, httpsCallable } from "firebase/functions";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "./firebaseConfig";
import { FIELD_LIMITS, sanitizeFreeText } from "./validation";

export type NizhalStatus = "green" | "amber" | "red";

export type NizhalTurn = { from: "parent" | "nizhal"; text: string; at: string };

export type NizhalDay = {
  parentId: string;
  date: string;
  status: NizhalStatus;
  summary: string;
  turns: NizhalTurn[];
  updatedAt: string;
};

export type NizhalApproval = {
  id: string;
  parentId: string;
  circleId: string;
  tool: string;
  costInr: number | null;
  reason: string;
  status: "pending" | "approved" | "declined";
  createdAt: string;
};

// Cloud Functions for Nizhal are deployed to Mumbai, close to the families.
const NIZHAL_REGION = "asia-south1";
const functions = () => getFunctions(getApp(), NIZHAL_REGION);

// The demo family seeded by scripts/seed-nizhal-demo.mjs (test project only).
export const NIZHAL_DEMO_PARENT_ID = process.env.EXPO_PUBLIC_NIZHAL_PARENT_ID ?? "parent-demo";
export const NIZHAL_DEMO_CIRCLE_ID = process.env.EXPO_PUBLIC_NIZHAL_CIRCLE_ID ?? "circle-demo";

export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export async function runNizhalCheckIn(parentId: string, message: string) {
  const text = sanitizeFreeText(message, FIELD_LIMITS.checkInMessage);
  if (!text) throw new Error("Type what your parent said first.");
  const call = httpsCallable<{ parentId: string; message: string }, { status: NizhalStatus; summary: string; say: string; source: string }>(
    functions(),
    "nizhalCheckIn",
  );
  return (await call({ parentId, message: text })).data;
}

export async function decideNizhalApproval(approvalId: string, decision: "approved" | "declined") {
  const call = httpsCallable<{ approvalId: string; decision: string }, { status: string }>(functions(), "nizhalDecideApproval");
  return (await call({ approvalId, decision })).data;
}

export function subscribeToNizhalDay(
  parentId: string,
  date: string,
  onData: (day: NizhalDay | null) => void,
  onError: (e: Error) => void,
) {
  return onSnapshot(
    doc(db, "parents", parentId, "days", date),
    (snap) => {
      const d = snap.data();
      onData(
        d
          ? {
              parentId,
              date,
              status: d.status === "red" || d.status === "amber" ? d.status : "green",
              summary: String(d.summary ?? ""),
              turns: Array.isArray(d.turns) ? d.turns : [],
              updatedAt: String(d.updatedAt ?? ""),
            }
          : null,
      );
    },
    onError,
  );
}

export function subscribeToNizhalApprovals(
  circleId: string,
  onData: (items: NizhalApproval[]) => void,
  onError: (e: Error) => void,
) {
  const q = query(collection(db, "approvals"), where("circleId", "==", circleId), where("status", "==", "pending"));
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            parentId: String(x.parentId ?? ""),
            circleId: String(x.circleId ?? ""),
            tool: String(x.tool ?? ""),
            costInr: typeof x.costInr === "number" ? x.costInr : null,
            reason: String(x.reason ?? ""),
            status: "pending" as const,
            createdAt: String(x.createdAt ?? ""),
          };
        }),
      ),
    onError,
  );
}
