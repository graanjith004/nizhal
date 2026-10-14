import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { CareRequest } from "@care-connect/shared";

export type { CareRequest };

// Two lists, kept separate on purpose so Home can show "Available Jobs"
// (anything still pending, for any customer) and "My Jobs" (whatever this
// caregiver has accepted/completed) as distinct sections without having to
// re-filter a combined list by status + caregiverId on every render.
//
// Both come from onSnapshot listeners whose Firestore query is already
// scoped correctly (status == "pending", or caregiverId == me), so a
// straight replace on every snapshot is correct here — unlike the Customer
// app's requestSlice, there's no cross-owner data mixed into either list
// that would need reconciling.
type JobsState = {
  available: CareRequest[];
  mine: CareRequest[];
};

const initialState: JobsState = { available: [], mine: [] };

const jobsSlice = createSlice({
  name: "jobs",
  initialState,
  reducers: {
    setAvailableJobs: (state, action: PayloadAction<CareRequest[]>) => {
      state.available = action.payload;
    },
    setMyJobs: (state, action: PayloadAction<CareRequest[]>) => {
      state.mine = action.payload;
    },
    clearJobs: (state) => {
      state.available = [];
      state.mine = [];
    },
  },
});

export const { setAvailableJobs, setMyJobs, clearJobs } = jobsSlice.actions;
export default jobsSlice.reducer;
