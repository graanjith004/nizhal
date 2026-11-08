import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type DocumentData,
  type QuerySnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebaseConfig";
import { sanitizeFreeText } from "./validation";

export type RatingRole = "customer" | "caregiver";

export type Rating = {
  id: string;
  requestId: string;
  fromId: string;
  toId: string;
  role: RatingRole;
  stars: number;
  comment: string;
  createdAt: string;
};

type SubmitRatingInput = Omit<Rating, "id" | "createdAt" | "comment"> & {
  comment?: string;
};

function toRating(id: string, data: DocumentData): Rating {
  const createdAt = data.createdAt;
  return {
    id,
    requestId: data.requestId,
    fromId: data.fromId,
    toId: data.toId,
    role: data.role,
    stars: data.stars,
    comment: data.comment ?? "",
    createdAt: createdAt?.toDate?.().toISOString?.() ?? "",
  };
}

export async function submitRating(input: SubmitRatingInput): Promise<void> {
  if (!Number.isInteger(input.stars) || input.stars < 1 || input.stars > 5) {
    throw new Error("Rating must be between 1 and 5 stars.");
  }
  if (!input.requestId.trim() || !input.fromId.trim() || !input.toId.trim() || input.fromId === input.toId) {
    throw new Error("A valid job and two different users are required to rate.");
  }

  const ratingRef = doc(db, "ratings", `${input.requestId}_${input.role}`);
  const requestRef = doc(db, "requests", input.requestId);
  const comment = sanitizeFreeText(input.comment ?? "", 300);

  await runTransaction(db, async (transaction) => {
    const [existing, request] = await Promise.all([
      transaction.get(ratingRef),
      transaction.get(requestRef),
    ]);
    if (existing.exists()) throw new Error("A rating has already been submitted for this job.");
    if (!request.exists() || request.data().status !== "completed") {
      throw new Error("Only completed jobs can be rated.");
    }

    const requestData = request.data();
    const isCustomerRating = input.role === "customer"
      && requestData.ownerId === input.fromId
      && requestData.caregiverId === input.toId;
    const isCaregiverRating = input.role === "caregiver"
      && requestData.caregiverId === input.fromId
      && requestData.ownerId === input.toId;
    if (!isCustomerRating && !isCaregiverRating) {
      throw new Error("The rating participants do not match this job.");
    }

    transaction.set(ratingRef, {
      requestId: input.requestId,
      fromId: input.fromId,
      toId: input.toId,
      role: input.role,
      stars: input.stars,
      comment,
      createdAt: serverTimestamp(),
    });
  });
}

export function subscribeToRatingsFor(
  userId: string,
  onChange: (ratings: Rating[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  if (!userId.trim()) return () => undefined;

  const byRecipient = new Map<string, Rating>();
  const byAuthor = new Map<string, Rating>();
  const publish = () => onChange([...new Map([...byRecipient, ...byAuthor]).values()]);
  const handleSnapshot = (target: Map<string, Rating>) => (snapshot: QuerySnapshot<DocumentData>) => {
    target.clear();
    snapshot.forEach((entry) => target.set(entry.id, toRating(entry.id, entry.data())));
    publish();
  };
  const handleError = (error: Error) => onError?.(error);

  const unsubscribeRecipient = onSnapshot(
    query(collection(db, "ratings"), where("toId", "==", userId)),
    handleSnapshot(byRecipient),
    handleError,
  );
  const unsubscribeAuthor = onSnapshot(
    query(collection(db, "ratings"), where("fromId", "==", userId)),
    handleSnapshot(byAuthor),
    handleError,
  );

  return () => {
    unsubscribeRecipient();
    unsubscribeAuthor();
  };
}

// Reviews customers wrote about one caregiver -- what a customer's app needs
// to show that caregiver's average. subscribeToRatingsFor(caregiverId) can't
// be used from the customer side: it also asks for ratings the caregiver
// gave other customers, which firestore.rules keeps private, so Firestore
// rejects the whole query. The role filter here is what lets the rules
// allow it.
export function subscribeToCaregiverReviews(
  caregiverId: string,
  onChange: (ratings: Rating[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  if (!caregiverId.trim()) return () => undefined;

  return onSnapshot(
    query(collection(db, "ratings"), where("toId", "==", caregiverId), where("role", "==", "customer")),
    (snapshot) => onChange(snapshot.docs.map((entry) => toRating(entry.id, entry.data()))),
    (error) => onError?.(error),
  );
}

export function averageRating(ratings: Rating[]): number | null {
  const total = ratings.reduce((sum, rating) => sum + rating.stars, 0);
  return ratings.length ? total / ratings.length : null;
}
