import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { setRequestsFromFirestore, setSyncStatus } from "@/store/requestSlice";
import { subscribeToRequests } from "@care-connect/shared";

// Keeps the customer's Redux requests in sync with Firestore in real time.
// This is what closes the "no Firestore read-back" gap: a caregiver/admin
// changing a request's status server-side now reaches Home/Detail the
// instant it happens, with no manual refresh.
//
// Lifecycle: subscribes whenever there's a signed-in user, unsubscribes on
// sign-out or unmount, and re-subscribes (old listener torn down first) if
// the signed-in user changes — the dev "Reset App" button exercises exactly
// that path, since it clears userId.
export function useSyncRequests() {
  const dispatch = useDispatch();
  const userId = useSelector((state: RootState) => state.user.id);
  const syncAttempt = useSelector((state: RootState) => state.requests.syncAttempt);

  useEffect(() => {
    if (!userId) {
      dispatch(setSyncStatus("idle"));
      return; // signed out — nothing to listen to
    }

    dispatch(setSyncStatus("loading"));
    const unsubscribe = subscribeToRequests(
      userId,
      (requests) => {
        dispatch(setRequestsFromFirestore({ ownerId: userId, requests }));
        dispatch(setSyncStatus("ready"));
      },
      (error) => {
        console.log("useSyncRequests: listener error", error);
        dispatch(setSyncStatus("error"));
      },
    );

    return () => unsubscribe();
  }, [userId, syncAttempt, dispatch]);
}
