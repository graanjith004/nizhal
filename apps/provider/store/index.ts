import { configureStore } from "@reduxjs/toolkit";
import caregiverReducer from "./caregiverSlice";
import jobsReducer from "./jobsSlice";

export const store = configureStore({
  reducer: {
    caregiver: caregiverReducer,
    jobs: jobsReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
