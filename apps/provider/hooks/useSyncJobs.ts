import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { setAvailableJobs, setMyJobs, clearJobs } from "@/store/jobsSlice";
import { subscribeToAvailableRequests, subscribeToCaregiverJobs } from "@care-connect/shared";

// Keeps both Provider job lists in sync with Firestore in real time.
//
// Runs two listeners in parallel once a caregiver is signed in: one for
// every still-pending job (so a caregiver sees new requests the instant a
// customer books), and one for jobs already tied to this caregiver's id
// (so an "Accept" from this device, or a "Complete" from a second device
// signed into the same caregiver, shows up immediately here too).
//
// Both listeners are torn down on sign-out or unmount, and re-subscribed
// if the caregiver id changes.
export function useSyncJobs() {
  const dispatch = useDispatch();
  const caregiverId = useSelector((state: RootState) => state.caregiver.id);

  useEffect(() => {
    if (!caregiverId) {
      dispatch(clearJobs());
      return;
    }

    const unsubscribeAvailable = subscribeToAvailableRequests(
      (requests) => dispatch(setAvailableJobs(requests)),
      (error) => console.log("useSyncJobs: available listener error", error),
    );

    const unsubscribeMine = subscribeToCaregiverJobs(
      caregiverId,
      (requests) => dispatch(setMyJobs(requests)),
      (error) => console.log("useSyncJobs: mine listener error", error),
    );

    return () => {
      unsubscribeAvailable();
      unsubscribeMine();
    };
  }, [caregiverId, dispatch]);
}
