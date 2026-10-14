import { initializeApp } from "firebase/app";
import { initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { initializeAuth, getReactNativePersistence } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyDe5wjthTXIQrstS8Rz89VvdFk3gJ3FTYQ",
  authDomain: "care-app-bd8e4.firebaseapp.com",
  projectId: "care-app-bd8e4",
  storageBucket: "care-app-bd8e4.firebasestorage.app",
  messagingSenderId: "1052123011590",
  appId: "1:1052123011590:web:f8e7497467874c59110187",
};

const app = initializeApp(firebaseConfig);
// Expo Go / many mobile networks break Firestore's default streaming transport
// ("WebChannel ... transport errored"), so force long-polling.
export const db = initializeFirestore(app, { experimentalForceLongPolling: true });
export const storage = getStorage(app);
// AsyncStorage persistence means a re-opened app restores the SAME signed-in
// identity automatically (Firebase handles this, independent of Redux's own
// lack of persistence) -- without it, every app restart would silently mint
// a brand new anonymous identity and strand the previous one's data.
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
