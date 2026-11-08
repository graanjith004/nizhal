import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { setAvailableJobs, setMyJobs, clearJobs } from "@/store/jobsSlice";
import { setCaregiverProfile } from "@/store/caregiverSlice";
import { subscribeToOpenJobs, subscribeToCaregiverJobs, subscribeToCaregiverProfile } from "@care-connect/shared";

// Keeps the Provider app in sync with Firestore in real time, once a
// caregiver is signed in:
//   - their own profile, so a verification approval made by the team in
//     the console shows up without signing out and back in;
//   - jobs already tied to this caregiver's id (accepted, in progress, ...);
//   - the openJobs board -- only while verified AND online, because the
//     rules reject that listener otherwise (and an offline caregiver has
//     no use for it).
//
// Listeners are torn down on sign-out or unmount, and re-subscribed when
// the caregiver id or their verified/online state changes.
export function useSyncJobs() {
  const dispatch = useDispatch();
  const caregiverId = useSelector((state: RootState) => state.caregiver.id);
  const isOnline = useSelector((state: RootState) => state.caregiver.isOnline);
  const isVerified = useSelector((state: RootState) => state.caregiver.verificationStatus === "verified");

  useEffect(() => {
    if (!caregiverId) {
      dispatch(clearJobs());
      return;
    }

    const unsubscribeProfile = subscribeToCaregiverProfile(
      caregiverId,
      (profile) => {
        if (!profile) return;
        dispatch(setCaregiverProfile({
          isOnline: profile.isOnline ?? false,
          verificationStatus: profile.verificationStatus,
          photoUrl: profile.photoUrl ?? null,
          videoUrl: profile.videoUrl ?? null,
          governmentProofUrl: profile.governmentProofUrl ?? null,
        }));
      },
      (error) => console.log("useSyncJobs: profile listener error", error),
    );

    const unsubscribeMine = subscribeToCaregiverJobs(
      caregiverId,
      (requests) => dispatch(setMyJobs(requests)),
      (error) => console.log("useSyncJobs: mine listener error", error),
    );

    return () => {
      unsubscribeProfile();
      unsubscribeMine();
    };
  }, [caregiverId, dispatch]);

  useEffect(() => {
    if (!caregiverId || !isOnline || !isVerified) {
      dispatch(setAvailableJobs([]));
      return;
    }

    const unsubscribeOpen = subscribeToOpenJobs(
      (jobs) => dispatch(setAvailableJobs(jobs)),
      (error) => console.log("useSyncJobs: open jobs listener error", error),
    );

    return () => unsubscribeOpen();
  }, [caregiverId, isOnline, isVerified, dispatch]);
}
