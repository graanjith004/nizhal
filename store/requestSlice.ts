import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type CareRequest = {
  id: string;
  ownerId: string;
  careType: string;
  durationType: string;
  durationValue: string;
  startDate: string;
  startTime: string;
  repeatWeekly: boolean;
  address: string;
  notes: string;
  estimatedCustomerCost: number;
  status: "pending" | "accepted" | "completed" | "cancelled";
};

type RequestsState = {
  items: CareRequest[];
};

const initialState: RequestsState = { items: [] };

const requestsSlice = createSlice({
  name: "requests",
  initialState,
  reducers: {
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

    // Merges live Firestore data (from the customer's onSnapshot listener) into
    // local state. This is an upsert, not a full replace: any server doc is
    // added or overwritten by id, but a doc that isn't in this snapshot is
    // left alone. That matters because a request can exist locally before its
    // Firestore write has been acknowledged (or if that write silently
    // failed, per the known gap in STATUS.md) — a blind replace would make
    // that request disappear the instant the listener fires.
    setRequestsFromFirestore: (state, action: PayloadAction<CareRequest[]>) => {
      for (const doc of action.payload) {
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

export const { addRequest, cancelRequest, updateRequest, deleteRequest, setRequestsFromFirestore } = requestsSlice.actions;
export default requestsSlice.reducer;
