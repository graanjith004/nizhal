import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { CareRequest, OpenJob } from "@care-connect/shared";

export type { CareRequest };

// Two lists, kept separate on purpose so Home can show "Available Jobs"
// (redacted openJobs summaries -- no address or customer contact) and "My
// Jobs" (full requests this caregiver has accepted) as distinct sections.
//
// Both come from onSnapshot listeners whose Firestore query is already
// scoped correctly (the openJobs board, or caregiverId == me), so a
// straight replace on every snapshot is correct here — unlike the Customer
// app's requestSlice, there's no cross-owner data mixed into either list
// that would need reconciling.
type JobsState = {
  available: OpenJob[];
  mine: CareRequest[];
};

const initialState: JobsState = { available: [], mine: [] };

const jobsSlice = createSlice({
  name: "jobs",
  initialState,
  reducers: {
    setAvailableJobs: (state, action: PayloadAction<OpenJob[]>) => {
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
