import { configureStore } from "@reduxjs/toolkit";
import requestsReducer from "./requestSlice";
import userReducer from "./userSlice";
import addressesReducer from "./addressSlice";

export const store = configureStore({
  reducer: {
    requests: requestsReducer,
    user: userReducer,
    addresses: addressesReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;