import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type CareRequest = {
  id: string;
  ownerId: string;
  careType: string;
  durationType: string;
  durationValue: string;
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
  },
});

export const { addRequest, cancelRequest, updateRequest , deleteRequest} = requestsSlice.actions;
export default requestsSlice.reducer;
