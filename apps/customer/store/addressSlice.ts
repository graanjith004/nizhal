import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type SavedAddress = {
  id: string;
  ownerId: string;
  label: string;
  address: string;
};

type AddressesState = {
  items: SavedAddress[];
};

const initialState: AddressesState = { items: [] };

const addressesSlice = createSlice({
  name: "addresses",
  initialState,
  reducers: {
    addAddress: (state, action: PayloadAction<SavedAddress>) => {
      state.items.push(action.payload);
    },
    deleteAddress: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((a) => a.id !== action.payload);
    },
  },
});

export const { addAddress, deleteAddress } = addressesSlice.actions;
export default addressesSlice.reducer;
