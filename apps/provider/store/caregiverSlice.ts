import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { GeoPoint } from "@care-connect/shared";

// Mirrors the Customer app's userSlice pattern: a local dummy-auth identity,
// no real auth yet. careTypesOffered drives which "Available Jobs" this
// caregiver sees on Home.
type CaregiverState = {
  id: string;
  name: string;
  phone: string;
  careTypesOffered: string[];
  isOnline: boolean;
  currentLocation: GeoPoint | null;
  verificationStatus: "unverified" | "pending" | "verified";
  idNumber: string | null;
  emergencyContactPhone: string | null;
  photoUrl: string | null;
  videoUrl: string | null;
  governmentProofUrl: string | null;
};

const initialState: CaregiverState = {
  id: "",
  name: "",
  phone: "",
  careTypesOffered: [],
  isOnline: false,
  currentLocation: null,
  verificationStatus: "unverified",
  idNumber: null,
  emergencyContactPhone: null,
  photoUrl: null,
  videoUrl: null,
  governmentProofUrl: null,
};

const caregiverSlice = createSlice({
  name: "caregiver",
  initialState,
  reducers: {
    setCaregiver: (
      state,
      action: PayloadAction<{ id: string; name: string; phone: string; careTypesOffered: string[] }>,
    ) => {
      state.id = action.payload.id;
      state.name = action.payload.name;
      state.phone = action.payload.phone;
      state.careTypesOffered = action.payload.careTypesOffered;
    },
    // Merges in whatever the caregiver's Firestore profile doc actually
    // has -- used once, right after signup/sign-in, so fields set outside
    // the signup form (isOnline, verificationStatus, etc., which all
    // default server-side) are reflected in Redux instead of staying at
    // this slice's hardcoded initial values.
    setCaregiverProfile: (
      state,
      action: PayloadAction<Partial<Omit<CaregiverState, "id">>>,
    ) => {
      Object.assign(state, action.payload);
    },
    setOnlineStatus: (state, action: PayloadAction<boolean>) => {
      state.isOnline = action.payload;
    },
    setCurrentLocation: (state, action: PayloadAction<GeoPoint | null>) => {
      state.currentLocation = action.payload;
    },
    clearCaregiver: () => initialState,
  },
});

export const { setCaregiver, setCaregiverProfile, setOnlineStatus, setCurrentLocation, clearCaregiver } = caregiverSlice.actions;
export default caregiverSlice.reducer;
