import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { CareRequest } from "@care-connect/shared";

export type { CareRequest };

export type SyncStatus = "idle" | "loading" | "ready" | "error";

type RequestsState = {
  items: CareRequest[];
  // Live Firestore listener state, so Home can show a skeleton / error.
  syncStatus: SyncStatus;
  // Bumped by "Try again" to make useSyncRequests re-subscribe.
  syncAttempt: number;
};

const initialState: RequestsState = { items: [], syncStatus: "idle", syncAttempt: 0 };

const requestsSlice = createSlice({
  name: "requests",
  initialState,
  reducers: {
    setSyncStatus: (state, action: PayloadAction<SyncStatus>) => {
      state.syncStatus = action.payload;
    },
    retrySync: (state) => {
      state.syncAttempt += 1;
    },
    addRequest: (
      state,
      action: PayloadAction<Omit<CareRequest, "status">>,
    ) => {
      state.items.push({
        ...action.payload,
        status: "pending",
      });
    },
    cancelRequest: (state, action: PayloadAction<string>) => {
      const req = state.items.find((r) => r.id === action.payload);
      if (req) req.status = "cancelled";
    },

    updateRequest: (
      state,
      action: PayloadAction<{ id: string; changes: Partial<Omit<CareRequest, "id" | "status">> }>
    ) => {
      const req = state.items.find((r) => r.id === action.payload.id);
      if (req) Object.assign(req, action.payload.changes);
    },
    deleteRequest: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((r) => r.id !== action.payload);
    },

    // Reconciles local state with a live Firestore snapshot (from the
    // customer's onSnapshot listener), scoped to one ownerId at a time.
    //
    // This used to be upsert-only (add/overwrite by id, never remove), to
    // protect a request that exists locally before its Firestore write has
    // landed. That protection turned out to be unnecessary: Firestore's
    // onSnapshot fires immediately from the local cache the instant a write
    // is issued on this same client (marked as a pending write, ahead of
    // server ack), so a just-created request is already present in the very
    // next snapshot rather than racing this reducer. Meanwhile upsert-only
    // meant a request deleted directly in Firestore (e.g. by an admin in the
    // console) would never disappear from the app, since nothing ever
    // removed it locally.
    //
    // So this now fully reconciles: any existing item for this ownerId that
    // is NOT in the new snapshot is removed, and everything in the snapshot
    // is added or overwritten by id. Items belonging to a different ownerId
    // (shouldn't normally be present, since the listener query is already
    // scoped, but kept as a safety net) are left untouched.
    setRequestsFromFirestore: (
      state,
      action: PayloadAction<{ ownerId: string; requests: CareRequest[] }>,
    ) => {
      const { ownerId, requests } = action.payload;
      const incomingIds = new Set(requests.map((r) => r.id));
      state.items = state.items.filter(
        (r) => r.ownerId !== ownerId || incomingIds.has(r.id),
      );
      for (const doc of requests) {
        const idx = state.items.findIndex((r) => r.id === doc.id);
        if (idx >= 0) {
          state.items[idx] = doc;
        } else {
          state.items.push(doc);
        }
      }
    },
  },
});

export const { addRequest, cancelRequest, updateRequest, deleteRequest, setRequestsFromFirestore, setSyncStatus, retrySync } = requestsSlice.actions;
export default requestsSlice.reducer;
