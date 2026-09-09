import { createSlice, PayloadAction } from "@reduxjs/toolkit";

type UserState = {
  id: string;
  name: string;
};

const initialState: UserState = {  id: "",name: "" };

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<{id: string; name: string }>) => {
      state.id = action.payload.id;
      state.name = action.payload.name;
    },
    clearUser: (state) => {
      state.id = "";
      state.name = "";
    },
  },
});

export const { setUser,clearUser } = userSlice.actions;
export default userSlice.reducer;