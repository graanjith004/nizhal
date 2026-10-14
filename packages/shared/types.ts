export type GeoPoint = {
  latitude: number;
  longitude: number;
};

// Job lifecycle. "pending" -> "accepted" -> "on_the_way" -> "arrived" ->
// "in_progress" -> "completed", or "cancelled" from any state before
// completion. Older requests written before the richer states existed will
// only ever have been "pending"/"accepted"/"completed"/"cancelled" -- every
// screen that switches on status must keep handling exactly those 4 as
// valid terminal/near-terminal values too, not just the 3 new middle ones.
export type CareRequestStatus =
  | "pending"
  | "accepted"
  | "on_the_way"
  | "arrived"
  | "in_progress"
  | "completed"
  | "cancelled";

export type CareRequest = {
  id: string;
  ownerId: string;
  caregiverId?: string | null;
  careType: string;
  durationType: string;
  durationValue: string;
  startDate: string;
  startTime: string;
  repeatWeekly: boolean;
  address: string;
  // Optional on purpose: requests created before this field existed (or
  // where the customer's device denied location permission) won't have
  // it. Every screen that reads this must handle it being missing rather
  // than assuming a pin always exists.
  location?: GeoPoint | null;
  // Denormalized contact info, captured at write time rather than joined
  // from a separate users/caregivers collection at read time -- this app
  // has no "users" collection at all yet (dummy local auth only), so this
  // is the simplest way for the two sides of a job to actually reach each
  // other. customerName/customerPhone are set once, when the request is
  // created. caregiverName/caregiverPhone are set once, inside the same
  // transaction that accepts the job (see acceptRequest in firestore.ts) --
  // both are optional since older requests, or a job nobody has accepted
  // yet, won't have the caregiver side populated.
  customerName: string;
  customerPhone: string;
  caregiverName?: string | null;
  caregiverPhone?: string | null;
  notes: string;
  estimatedCustomerCost: number;
  status: CareRequestStatus;
  // Set only when status is "cancelled" and the caregiver was the one who
  // cancelled (as opposed to the customer cancelling from their own app,
  // which reuses the same status but never sets this).
  cancellationReason?: string | null;
};

// A caregiver's profile, created the first time they sign up in the
// Provider app. careTypesOffered lets Home screen filter "Available Jobs"
// down to jobs this caregiver is actually qualified/willing to take.
export type Caregiver = {
  id: string;
  name: string;
  phone: string;
  careTypesOffered: string[];
  verificationStatus: "unverified" | "pending" | "verified";
  createdAt: string;
  // Availability -- whether this caregiver is currently accepting new
  // jobs. Defaults to false (offline) for every new signup; the caregiver
  // has to actively go online, matching how every real partner app works.
  isOnline?: boolean;
  // Caregiver's own current position, refreshed each time they go online
  // (not continuously tracked in the background -- that needs a native
  // background-location setup this app doesn't have yet). Used to show
  // "X km away" on job cards.
  currentLocation?: GeoPoint | null;
  // KYC documents required for Companion Care verification
  idNumber?: string | null;
  photoUrl?: string | null; // Caregiver's photo (selfie)
  videoUrl?: string | null; // Caregiver's 1-minute intro video
  governmentProofUrl?: string | null; // Government ID/Aadhaar document
  emergencyContactPhone?: string | null;
};
